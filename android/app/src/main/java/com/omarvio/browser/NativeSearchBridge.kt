package com.omarvio.browser

import android.net.Uri
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorCompletionService
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit

/**
 * Direct On-Device 7-Source Parallel Search Bridge for Android APK.
 * Executes upstream search queries directly from the user's phone network
 * so Android searches trigger 0 Cloudflare Worker invocations.
 */
internal class OmarvioNativeSearchBridge(
    private val webViewProvider: () -> WebView?
) {
    private val executor = Executors.newCachedThreadPool()
    private val searchCache = ConcurrentHashMap<String, Pair<Long, String>>()
    private val cacheTtlMs = 10L * 60L * 1000L

    private data class NativeHit(
        val title: String,
        val url: String,
        val displayUrl: String,
        val snippet: String,
        val category: String,
        val source: String,
        val thumbnail: String? = null
    )

    @JavascriptInterface
    fun parallelSearchAsync(requestId: String, query: String, engine: String, lang: String) {
        val cleanReqId = requestId.trim()
        val cleanQuery = query.trim()
        if (cleanReqId.isEmpty() || cleanQuery.isEmpty()) return

        executor.execute {
            val started = System.currentTimeMillis()
            val payload = runCatching {
                runParallelSearch(cleanQuery, engine.ifBlank { "omarvio" }, lang.ifBlank { "en" }, started)
            }.getOrElse {
                JSONObject().apply {
                    put("engine", engine)
                    put("query", cleanQuery)
                    put("results", JSONArray())
                }
            }

            val wv = webViewProvider() ?: return@execute
            wv.post {
                val activeUrl = wv.url ?: ""
                val activeHost = runCatching { Uri.parse(activeUrl).host?.lowercase() }.getOrNull() ?: ""
                val isTrusted = activeHost == "appassets.androidplatform.net" ||
                    activeHost == "omarvio-browser.pages.dev" ||
                    activeHost.endsWith(".omarvio-browser.pages.dev") ||
                    activeHost == "localhost" ||
                    activeHost == "127.0.0.1"
                if (!isTrusted) return@post

                val script =
                    "if(typeof window.__omarvioNativeSearchResolve==='function'){window.__omarvioNativeSearchResolve(${JSONObject.quote(cleanReqId)}, ${payload});}"
                wv.evaluateJavascript(script, null)
            }
        }
    }

    private fun runParallelSearch(
        query: String,
        engine: String,
        lang: String,
        startedAt: Long
    ): JSONObject {
        val cacheKey = "${query.lowercase()}|$lang"
        val now = System.currentTimeMillis()
        searchCache[cacheKey]?.takeIf { now - it.first < cacheTtlMs }?.let { cached ->
            runCatching {
                val obj = JSONObject(cached.second)
                obj.optJSONObject("meta")?.apply {
                    put("cached", true)
                    put("tookMs", System.currentTimeMillis() - startedAt)
                }
                return obj
            }
        }

        val tasks = listOf(
            Callable { fetchWikipedia(query, lang) },
            Callable { fetchDuckDuckGoIa(query) },
            Callable { fetchDuckDuckGoHtml(query) },
            Callable { fetchBingHtml(query, lang) },
            Callable { fetchQwantJson(query) },
            Callable { fetchMojeekHtml(query) },
            Callable { fetchGoogleNewsRss(query, lang) },
            Callable { fetchWikidata(query, lang) },
            Callable { fetchHackerNews(query) },
            Callable { fetchGitHubRepos(query) },
            Callable { fetchStackOverflow(query) }
        )

        val ecs = ExecutorCompletionService<SourceBatch>(executor)
        val futures = ArrayList<Future<SourceBatch>>(tasks.size)
        for (task in tasks) {
            futures.add(ecs.submit(task))
        }

        val deduped = LinkedHashMap<String, Pair<NativeHit, MutableSet<String>>>()
        var knowledgeObj: JSONObject? = null
        val respondedSources = LinkedHashSet<String>()
        var totalRaw = 0

        val maxDeadline = startedAt + 5200L
        var completedCount = 0
        while (completedCount < tasks.size) {
            val elapsed = System.currentTimeMillis() - startedAt
            val hasGeneralWeb = respondedSources.any { it == "Bing" || it == "DuckDuckGo" || it == "Qwant" || it == "Mojeek" }
            // Wait for rich general web + multi-source consensus instead of returning early with only Wiki/GitHub
            if (elapsed >= 2400L && hasGeneralWeb && respondedSources.size >= 3 && deduped.size >= 12) break
            if (elapsed >= 3400L && respondedSources.size >= 3 && deduped.size >= 10) break
            val remainingMs = (maxDeadline - System.currentTimeMillis()).coerceAtLeast(1L)
            if (remainingMs <= 1L) break

            val finished = runCatching { ecs.poll(remainingMs, TimeUnit.MILLISECONDS) }.getOrNull() ?: break
            completedCount++
            val batch = runCatching { finished.get() }.getOrNull() ?: continue
            val (hits, kObj, srcName) = batch
            if (kObj != null && knowledgeObj == null) {
                knowledgeObj = kObj
            }
            if (hits.isNotEmpty()) {
                respondedSources.add(srcName)
            }
            for (h in hits) {
                totalRaw++
                val key = canonicalUrlKey(h.url)
                val existing = deduped[key]
                if (existing == null) {
                    deduped[key] = h to linkedSetOf(h.source)
                } else {
                    existing.second.add(h.source)
                    val prev = existing.first
                    val betterSnippet = if (h.snippet.length > prev.snippet.length + 12) h.snippet else prev.snippet
                    val betterThumb = prev.thumbnail ?: h.thumbnail
                    deduped[key] = prev.copy(snippet = betterSnippet, thumbnail = betterThumb) to existing.second
                }
            }
        }
        futures.forEach { if (!it.isDone) it.cancel(true) }

        var fallbackUsed = false
        if (deduped.size < 6) {
            fallbackUsed = true
            val searxBatch = runCatching { fetchSearxFallback(query, lang) }.getOrNull()
            if (searxBatch != null && searxBatch.hits.isNotEmpty()) {
                respondedSources.add(searxBatch.sourceName)
                for (h in searxBatch.hits) {
                    totalRaw++
                    val key = canonicalUrlKey(h.url)
                    val existing = deduped[key]
                    if (existing == null) {
                        deduped[key] = h to linkedSetOf(h.source)
                    } else {
                        existing.second.add(h.source)
                    }
                }
            }
        }

        val lowerQ = query.lowercase().trim()
        val tokens = lowerQ.split(Regex("\\s+")).filter { it.length >= 2 }
        val ranked = deduped.values.mapIndexed { idx, (hit, srcs) ->
            var score = (srcs.size - 1) * 40.0 + Math.max(0.0, 14.0 - (idx % 12)) * 1.4
            if (hit.category == "all") score += 12.0
            else if (hit.category == "wiki" || hit.category == "news") score += 6.0
            val lt = hit.title.lowercase()
            val ls = hit.snippet.lowercase()
            val hay = "$lt $ls ${hit.displayUrl.lowercase()}"
            if (lowerQ.isNotEmpty() && lt.contains(lowerQ)) score += 28.0
            else if (lowerQ.isNotEmpty() && ls.contains(lowerQ)) score += 14.0
            if (tokens.isNotEmpty()) {
                var tm = 0
                var bm = 0
                for (tok in tokens) {
                    if (lt.contains(tok)) tm++
                    else if (hay.contains(tok)) bm++
                }
                score += (tm.toDouble() / tokens.size) * 26.0 + (bm.toDouble() / tokens.size) * 10.0
                if (tm == 0 && bm == 0 && srcs.size == 1) score -= 18.0
            }
            Triple(hit, srcs.toList(), score)
        }.sortedByDescending { it.third }.take(38)

        val resultsArr = JSONArray()
        for ((hit, srcs, score) in ranked) {
            val itemObj = JSONObject().apply {
                put("title", hit.title)
                put("url", hit.url)
                put("displayUrl", hit.displayUrl)
                put("snippet", hit.snippet)
                put("category", hit.category)
                put("source", srcs.firstOrNull() ?: hit.source)
                put("sources", JSONArray(srcs))
                put("score", Math.round(score * 10.0) / 10.0)
                if (!hit.thumbnail.isNullOrBlank()) put("thumbnail", hit.thumbnail)
            }
            resultsArr.put(itemObj)
        }

        val queriedList = mutableListOf("Wikipedia", "Wikidata", "DuckDuckGo", "Bing", "Qwant", "Mojeek", "Google News", "Hacker News", "GitHub", "StackOverflow")
        if (fallbackUsed) queriedList.add("SearXNG")

        val metaObj = JSONObject().apply {
            put("page", 1)
            put("tookMs", System.currentTimeMillis() - startedAt)
            put("cached", false)
            put("fallbackUsed", fallbackUsed)
            put("sourcesQueried", JSONArray(queriedList))
            put("sourcesResponded", JSONArray(respondedSources.toList()))
            put("totalBeforeDedup", totalRaw)
        }

        val finalObj = JSONObject().apply {
            put("engine", engine)
            put("query", query)
            put("results", resultsArr)
            if (knowledgeObj != null) put("knowledge", knowledgeObj)
            put("meta", metaObj)
        }
        if (resultsArr.length() > 0) {
            if (searchCache.size > 40) searchCache.clear()
            searchCache[cacheKey] = System.currentTimeMillis() to finalObj.toString()
        }
        return finalObj
    }

    private data class SourceBatch(
        val hits: List<NativeHit>,
        val knowledge: JSONObject?,
        val sourceName: String
    )

    private fun httpGet(urlStr: String, connectTimeoutMs: Int = 3200, readTimeoutMs: Int = 4000): String? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                instanceFollowRedirects = true
                setRequestProperty(
                    "User-Agent",
                    "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36"
                )
                setRequestProperty("Accept", "application/json,text/html,*/*")
            }
            if (conn.responseCode in 200..299) {
                conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    private fun fetchWikipedia(query: String, lang: String): SourceBatch {
        val hosts = if (lang == "bn") listOf("bn.wikipedia.org", "en.wikipedia.org") else listOf("en.wikipedia.org")
        val enc = URLEncoder.encode(query, "UTF-8")
        val hits = ArrayList<NativeHit>()
        var knowledge: JSONObject? = null
        for (host in hosts) {
            val raw = httpGet(
                "https://$host/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=$enc&gsrlimit=5&prop=pageimages|extracts|info&inprop=url&exintro=1&explaintext=1&exchars=320&pithumbsize=480"
            ) ?: continue
            val pages = runCatching { JSONObject(raw).optJSONObject("query")?.optJSONObject("pages") }.getOrNull() ?: continue
            val keys = pages.keys()
            while (keys.hasNext()) {
                val p = pages.optJSONObject(keys.next()) ?: continue
                val title = p.optString("title").trim()
                val fullUrl = p.optString("fullurl").ifBlank { "https://$host/?curid=${p.optInt("pageid")}" }
                val extract = p.optString("extract").trim()
                val thumb = p.optJSONObject("thumbnail")?.optString("source")?.takeIf { it.isNotBlank() }
                if (title.isBlank()) continue
                hits.add(
                    NativeHit(
                        title = title,
                        url = fullUrl,
                        displayUrl = host,
                        snippet = extract.ifBlank { "Wikipedia reference entry" },
                        category = "wiki",
                        source = "Wikipedia",
                        thumbnail = thumb
                    )
                )
                if (knowledge == null && extract.isNotBlank()) {
                    knowledge = JSONObject().apply {
                        put("title", title)
                        put("summary", extract)
                        put("url", fullUrl)
                        put("source", if (host == "bn.wikipedia.org") "বাংলা উইকিপিডিয়া" else "Wikipedia")
                        if (!thumb.isNullOrBlank()) put("thumbnail", thumb)
                    }
                }
            }
        }
        return SourceBatch(hits, knowledge, "Wikipedia")
    }

    private fun fetchDuckDuckGoIa(query: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val raw = httpGet("https://api.duckduckgo.com/?q=$enc&format=json&no_html=1&skip_disambig=1")
            ?: return SourceBatch(emptyList(), null, "DuckDuckGo")
        val json = runCatching { JSONObject(raw) }.getOrNull()
            ?: return SourceBatch(emptyList(), null, "DuckDuckGo")

        val hits = ArrayList<NativeHit>()
        var knowledge: JSONObject? = null
        val absUrl = json.optString("AbstractURL").trim()
        val absText = json.optString("AbstractText").trim()
        val heading = json.optString("Heading").trim()
        if (absUrl.startsWith("http") && absText.isNotBlank()) {
            val display = runCatching { Uri.parse(absUrl).host?.removePrefix("www.") ?: "duckduckgo.com" }.getOrDefault("duckduckgo.com")
            hits.add(NativeHit(heading.ifBlank { query }, absUrl, display, absText, "wiki", "DuckDuckGo"))
            knowledge = JSONObject().apply {
                put("title", heading.ifBlank { query })
                put("summary", absText)
                put("url", absUrl)
                put("source", json.optString("AbstractSource").ifBlank { "DuckDuckGo" })
            }
        }
        val related = json.optJSONArray("RelatedTopics")
        if (related != null) {
            for (i in 0 until minOf(related.length(), 6)) {
                val obj = related.optJSONObject(i) ?: continue
                val firstUrl = obj.optString("FirstURL").trim()
                val text = obj.optString("Text").trim()
                if (firstUrl.startsWith("http") && text.isNotBlank()) {
                    val splitIdx = text.indexOf(" - ")
                    val title = if (splitIdx > 0) text.substring(0, splitIdx) else text.take(70)
                    val display = runCatching { Uri.parse(firstUrl).host?.removePrefix("www.") ?: "duckduckgo.com" }.getOrDefault("duckduckgo.com")
                    hits.add(NativeHit(title, firstUrl, display, text, categorizeUrl(firstUrl), "DuckDuckGo"))
                }
            }
        }
        return SourceBatch(hits, knowledge, "DuckDuckGo")
    }

    private fun fetchDuckDuckGoHtml(query: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val html = httpGet("https://html.duckduckgo.com/html/?q=$enc") ?: ""
        val anchorRegex = Regex(
            """<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>(.*?)</a>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val snippetRegex = Regex(
            """<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>(.*?)</a>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val hits = ArrayList<NativeHit>()
        if (html.isNotEmpty()) {
            val snippets = snippetRegex.findAll(html).map { stripHtml(it.groupValues[1]) }.toList()
            anchorRegex.findAll(html).take(10).forEachIndexed { idx, match ->
                val rawHref = unwrapUrl(stripHtmlEntities(match.groupValues[1]))
                val title = stripHtml(match.groupValues[2])
                if (rawHref.startsWith("http") && title.isNotBlank()) {
                    val cleanHref = stripTrackingParams(rawHref)
                    val host = runCatching { Uri.parse(cleanHref).host?.removePrefix("www.") ?: cleanHref }.getOrDefault(cleanHref)
                    val snip = snippets.getOrNull(idx).orEmpty().ifBlank { cleanHref }
                    hits.add(NativeHit(title, cleanHref, host, snip, categorizeUrl(cleanHref), "DuckDuckGo"))
                }
            }
        }
        if (hits.isEmpty()) {
            val liteHtml = httpGet("https://lite.duckduckgo.com/lite/?q=$enc").orEmpty()
            if (liteHtml.isNotEmpty()) {
                val liteLinkRe = Regex(
                    """<a[^>]*class=['"]result-link['"][^>]*href=['"]([^'"]+)['"][^>]*>(.*?)</a>""",
                    setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
                )
                val liteSnipRe = Regex(
                    """<td[^>]*class=['"]result-snippet['"][^>]*>(.*?)</td>""",
                    setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
                )
                val snips = liteSnipRe.findAll(liteHtml).map { stripHtml(it.groupValues[1]) }.toList()
                liteLinkRe.findAll(liteHtml).take(8).forEachIndexed { idx, match ->
                    val rawHref = unwrapUrl(stripHtmlEntities(match.groupValues[1]))
                    val title = stripHtml(match.groupValues[2])
                    if (rawHref.startsWith("http") && title.isNotBlank()) {
                        val cleanHref = stripTrackingParams(rawHref)
                        val host = runCatching { Uri.parse(cleanHref).host?.removePrefix("www.") ?: cleanHref }.getOrDefault(cleanHref)
                        hits.add(NativeHit(title, cleanHref, host, snips.getOrNull(idx).orEmpty().ifBlank { cleanHref }, categorizeUrl(cleanHref), "DuckDuckGo"))
                    }
                }
            }
        }
        return SourceBatch(hits, null, "DuckDuckGo")
    }

    private fun fetchBingHtml(query: String, lang: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val html = httpGet("https://www.bing.com/search?q=$enc&setlang=${if (lang == "bn") "bn" else "en"}")
            ?: return SourceBatch(emptyList(), null, "Bing")
        val blockRegex = Regex(
            """<li[^>]*class="[^"]*\bb_algo\b[^"]*"[^>]*>(.*?)</li>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val h2LinkRegex = Regex(
            """<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val pRegex = Regex(
            """<p[^>]*>(.*?)</p>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val hits = ArrayList<NativeHit>()
        for (block in blockRegex.findAll(html).take(10)) {
            val body = block.groupValues[1]
            val link = h2LinkRegex.find(body) ?: continue
            val rawHref = unwrapUrl(stripHtmlEntities(link.groupValues[1]))
            val title = stripHtml(link.groupValues[2])
            if (!rawHref.startsWith("http") || title.isBlank()) continue
            val cleanHref = stripTrackingParams(rawHref)
            val host = runCatching { Uri.parse(cleanHref).host?.removePrefix("www.") ?: cleanHref }.getOrDefault(cleanHref)
            val snip = pRegex.find(body)?.let { stripHtml(it.groupValues[1]) }.orEmpty().ifBlank { cleanHref }
            hits.add(NativeHit(title, cleanHref, host, snip, categorizeUrl(cleanHref), "Bing"))
        }
        return SourceBatch(hits, null, "Bing")
    }

    private fun fetchGitHubRepos(query: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val raw = httpGet("https://api.github.com/search/repositories?q=$enc&per_page=4")
            ?: return SourceBatch(emptyList(), null, "GitHub")
        val items = runCatching { JSONObject(raw).optJSONArray("items") }.getOrNull()
            ?: return SourceBatch(emptyList(), null, "GitHub")
        val hits = ArrayList<NativeHit>()
        for (i in 0 until items.length()) {
            val repo = items.optJSONObject(i) ?: continue
            val url = repo.optString("html_url").trim()
            val name = repo.optString("full_name").trim()
            val desc = repo.optString("description").trim()
            if (url.startsWith("http") && name.isNotBlank()) {
                hits.add(
                    NativeHit(
                        title = name,
                        url = url,
                        displayUrl = "github.com",
                        snippet = desc.ifBlank { "GitHub open-source repository" },
                        category = "tech",
                        source = "GitHub"
                    )
                )
            }
        }
        return SourceBatch(hits, null, "GitHub")
    }

    private fun fetchGoogleNewsRss(query: String, lang: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val gn = if (lang == "bn") "hl=bn&gl=BD&ceid=BD:bn" else "hl=en-US&gl=US&ceid=US:en"
        val xml = httpGet("https://news.google.com/rss/search?q=$enc&$gn", 2600, 3200)
            ?: return SourceBatch(emptyList(), null, "Google News")
        val itemRe = Regex("<item>(.*?)</item>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
        val titleRe = Regex("<title>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?</title>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
        val linkRe = Regex("<link>(.*?)</link>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
        val pubRe = Regex("<pubDate>(.*?)</pubDate>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
        val hits = ArrayList<NativeHit>()
        for (m in itemRe.findAll(xml).take(6)) {
            val body = m.groupValues[1]
            val title = stripHtml(titleRe.find(body)?.groupValues?.get(1).orEmpty())
            val url = stripHtmlEntities(linkRe.find(body)?.groupValues?.get(1).orEmpty()).trim()
            val pub = stripHtml(pubRe.find(body)?.groupValues?.get(1).orEmpty())
            if (url.startsWith("http") && title.isNotBlank()) {
                hits.add(NativeHit(title, url, "news.google.com", pub.ifBlank { "Google News" }, "news", "Google News"))
            }
        }
        return SourceBatch(hits, null, "Google News")
    }

    private fun fetchWikidata(query: String, lang: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val lCode = if (lang == "bn") "bn" else "en"
        val raw = httpGet("https://www.wikidata.org/w/api.php?action=wbsearchentities&search=$enc&language=$lCode&uselang=$lCode&format=json&origin=*&limit=4", 2400, 2800)
            ?: return SourceBatch(emptyList(), null, "Wikidata")
        val arr = runCatching { JSONObject(raw).optJSONArray("search") }.getOrNull()
            ?: return SourceBatch(emptyList(), null, "Wikidata")
        val hits = ArrayList<NativeHit>()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val url = obj.optString("concepturi").ifBlank { obj.optString("url") }.trim().let { if (it.startsWith("//")) "https:$it" else it }
            val label = obj.optString("label").trim()
            val desc = obj.optString("description").trim()
            if (url.startsWith("http") && label.isNotBlank()) {
                hits.add(NativeHit(label, url, "wikidata.org", desc.ifBlank { "Wikidata knowledge entity" }, "wiki", "Wikidata"))
            }
        }
        return SourceBatch(hits, null, "Wikidata")
    }

    private fun fetchHackerNews(query: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val raw = httpGet("https://hn.algolia.com/api/v1/search?query=$enc&hitsPerPage=5", 2400, 2800)
            ?: return SourceBatch(emptyList(), null, "Hacker News")
        val arr = runCatching { JSONObject(raw).optJSONArray("hits") }.getOrNull()
            ?: return SourceBatch(emptyList(), null, "Hacker News")
        val hits = ArrayList<NativeHit>()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val title = obj.optString("title").trim()
            val id = obj.optString("objectID").trim()
            val url = obj.optString("url").trim().ifBlank { if (id.isNotBlank()) "https://news.ycombinator.com/item?id=$id" else "" }
            if (url.startsWith("http") && title.isNotBlank()) {
                val host = runCatching { Uri.parse(url).host?.removePrefix("www.") ?: "news.ycombinator.com" }.getOrDefault("news.ycombinator.com")
                val pts = obj.optInt("points", 0)
                val cmts = obj.optInt("num_comments", 0)
                hits.add(NativeHit(title, url, host, "Hacker News · $pts points · $cmts comments", "tech", "Hacker News"))
            }
        }
        return SourceBatch(hits, null, "Hacker News")
    }

    private fun fetchStackOverflow(query: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val raw = httpGet("https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&site=stackoverflow&q=$enc&pagesize=4", 2400, 2800)
            ?: return SourceBatch(emptyList(), null, "StackOverflow")
        val arr = runCatching { JSONObject(raw).optJSONArray("items") }.getOrNull()
            ?: return SourceBatch(emptyList(), null, "StackOverflow")
        val hits = ArrayList<NativeHit>()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val url = obj.optString("link").trim()
            val title = stripHtmlEntities(obj.optString("title").trim())
            if (url.startsWith("http") && title.isNotBlank()) {
                hits.add(NativeHit(title, url, "stackoverflow.com", "StackOverflow · ${obj.optInt("answer_count", 0)} answers · Score ${obj.optInt("score", 0)}", "tech", "StackOverflow"))
            }
        }
        return SourceBatch(hits, null, "StackOverflow")
    }

    private fun fetchQwantJson(query: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val raw = httpGet("https://api.qwant.com/v3/search/web?q=$enc&count=8&locale=en_US&offset=0&safesearch=1")
            ?: return SourceBatch(emptyList(), null, "Qwant")
        val hits = ArrayList<NativeHit>()
        runCatching {
            val resultObj = JSONObject(raw).optJSONObject("data")?.optJSONObject("result")
            val itemsObj = resultObj?.optJSONObject("items")
            val mainline = itemsObj?.optJSONArray("mainline")
            if (mainline != null) {
                for (i in 0 until mainline.length()) {
                    val subItems = mainline.optJSONObject(i)?.optJSONArray("items") ?: continue
                    for (j in 0 until subItems.length()) {
                        val it = subItems.optJSONObject(j) ?: continue
                        val url = stripTrackingParams(it.optString("url").trim())
                        val title = stripHtml(it.optString("title"))
                        val desc = stripHtml(it.optString("desc").ifBlank { it.optString("snippet") })
                        if (url.startsWith("http") && title.isNotBlank()) {
                            val host = runCatching { Uri.parse(url).host?.removePrefix("www.") ?: url }.getOrDefault(url)
                            hits.add(NativeHit(title, url, host, desc.ifBlank { url }, categorizeUrl(url), "Qwant"))
                        }
                    }
                }
            }
        }
        return SourceBatch(hits.take(8), null, "Qwant")
    }

    private fun fetchMojeekHtml(query: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val html = httpGet("https://www.mojeek.com/search?q=$enc")
            ?: return SourceBatch(emptyList(), null, "Mojeek")
        val blockRe = Regex(
            """<li[^>]*class="[^"]*\bresults-standard\b[^"]*"[^>]*>(.*?)</li>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val linkRe = Regex(
            """<a[^>]*class="title"[^>]*href="([^"]+)"[^>]*>(.*?)</a>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val snipRe = Regex(
            """<p[^>]*class="s"[^>]*>(.*?)</p>""",
            setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
        )
        val hits = ArrayList<NativeHit>()
        for (block in blockRe.findAll(html).take(8)) {
            val body = block.groupValues[1]
            val link = linkRe.find(body) ?: continue
            val url = stripTrackingParams(unwrapUrl(stripHtmlEntities(link.groupValues[1])))
            val title = stripHtml(link.groupValues[2])
            if (!url.startsWith("http") || title.isBlank()) continue
            val host = runCatching { Uri.parse(url).host?.removePrefix("www.") ?: url }.getOrDefault(url)
            val snip = snipRe.find(body)?.let { stripHtml(it.groupValues[1]) }.orEmpty().ifBlank { url }
            hits.add(NativeHit(title, url, host, snip, categorizeUrl(url), "Mojeek"))
        }
        return SourceBatch(hits, null, "Mojeek")
    }

    private fun fetchSearxFallback(query: String, lang: String): SourceBatch {
        val enc = URLEncoder.encode(query, "UTF-8")
        val lCode = if (lang == "bn") "bn" else "en"
        val mirrors = listOf(
            "https://searx.be/search?q=$enc&format=json&language=$lCode",
            "https://searx.tiekoetter.com/search?q=$enc&format=json&language=$lCode"
        )
        val hits = ArrayList<NativeHit>()
        for (mirror in mirrors) {
            val raw = httpGet(mirror, 2200, 2600) ?: continue
            val results = runCatching { JSONObject(raw).optJSONArray("results") }.getOrNull() ?: continue
            for (i in 0 until minOf(results.length(), 10)) {
                val obj = results.optJSONObject(i) ?: continue
                val url = stripTrackingParams(obj.optString("url").trim())
                val title = stripHtml(obj.optString("title"))
                val desc = stripHtml(obj.optString("content"))
                if (url.startsWith("http") && title.isNotBlank()) {
                    val host = runCatching { Uri.parse(url).host?.removePrefix("www.") ?: url }.getOrDefault(url)
                    hits.add(NativeHit(title, url, host, desc.ifBlank { url }, categorizeUrl(url), "SearXNG"))
                }
            }
            if (hits.size >= 4) break
        }
        return SourceBatch(hits, null, "SearXNG")
    }

    private fun stripHtml(raw: String): String =
        stripHtmlEntities(raw.replace(Regex("<[^>]+>"), " ")).replace(Regex("\\s+"), " ").trim()

    private fun stripHtmlEntities(raw: String): String =
        raw.replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&#39;", "'")
            .replace("&apos;", "'")
            .replace("&nbsp;", " ")

    private fun unwrapUrl(raw: String): String {
        var cur = raw.trim()
        if (cur.startsWith("//")) cur = "https:$cur"
        if (cur.contains("duckduckgo.com/l/") || cur.contains("uddg=")) {
            val uddg = runCatching { Uri.parse(cur).getQueryParameter("uddg") }.getOrNull()
            if (!uddg.isNullOrBlank() && uddg.startsWith("http")) cur = uddg
        }
        if (cur.contains("bing.com/ck/a")) {
            val uParam = runCatching { Uri.parse(cur).getQueryParameter("u") }.getOrNull()
            if (!uParam.isNullOrBlank()) {
                val b64 = if (uParam.startsWith("a1")) uParam.substring(2) else uParam
                val decoded = runCatching {
                    String(Base64.decode(b64, Base64.URL_SAFE or Base64.NO_WRAP), Charsets.UTF_8)
                }.getOrNull()
                if (!decoded.isNullOrBlank() && decoded.startsWith("http")) cur = decoded
            }
        }
        return cur
    }

    private fun stripTrackingParams(raw: String): String {
        val tracking = setOf("utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "msclkid", "si", "igshid")
        return try {
            val uri = Uri.parse(raw)
            val builder = uri.buildUpon().clearQuery()
            for (key in uri.queryParameterNames) {
                if (key.lowercase() !in tracking) {
                    uri.getQueryParameters(key).forEach { v -> builder.appendQueryParameter(key, v) }
                }
            }
            builder.build().toString()
        } catch (_: Exception) {
            raw
        }
    }

    private fun canonicalUrlKey(raw: String): String {
        return try {
            val u = Uri.parse(raw)
            val host = (u.host ?: "").lowercase().removePrefix("www.").removePrefix("m.")
            val path = (u.path ?: "/").trimEnd('/').ifEmpty { "/" }
            "$host$path"
        } catch (_: Exception) {
            raw.lowercase()
        }
    }

    private fun categorizeUrl(url: String): String {
        val lu = url.lowercase()
        return when {
            lu.endsWith(".pdf") || lu.endsWith(".docx") -> "doc"
            lu.contains("youtube.com") || lu.contains("youtu.be") -> "video"
            lu.contains("wikipedia.org") -> "wiki"
            lu.contains("github.com") || lu.contains("stackoverflow.com") -> "tech"
            else -> "all"
        }
    }
}
