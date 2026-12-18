package com.omarvio.browser

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.DownloadManager
import android.app.PendingIntent
import android.app.PictureInPictureParams
import android.content.BroadcastReceiver
import android.content.ComponentCallbacks2
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color as AndroidColor
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.Icon as AndroidIcon
import android.media.AudioAttributes
import android.media.ExifInterface
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Debug
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.Process
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Base64
import android.util.Rational
import android.view.ActionMode
import android.view.Gravity
import android.view.MenuItem
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.Keep
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import com.omarvio.browser.OmarvioIcons as Icons
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.zip.ZipInputStream
import kotlin.random.Random

internal fun clearCleanUploadCache(context: Context) {
    try {
        val dir = File(context.cacheDir, "clean_uploads")
        if (dir.exists()) {
            dir.listFiles()?.forEach { it.delete() }
        }
    } catch (_: Exception) {}
}

internal fun readUriBytesBounded(context: Context, uri: Uri, maxBytes: Int): ByteArray? {
    return try {
        context.contentResolver.openInputStream(uri)?.use { stream ->
            val out = ByteArrayOutputStream()
            val buf = ByteArray(16 * 1024)
            var total = 0
            while (true) {
                val read = stream.read(buf)
                if (read <= 0) break
                total += read
                if (total > maxBytes) return null
                out.write(buf, 0, read)
            }
            out.toByteArray()
        }
    } catch (_: Exception) {
        null
    }
}

internal fun isJpegBytes(data: ByteArray): Boolean {
    return data.size >= 4 &&
        (data[0].toInt() and 0xFF) == 0xFF &&
        (data[1].toInt() and 0xFF) == 0xD8
}

internal fun isPngBytes(data: ByteArray): Boolean {
    return data.size >= 8 &&
        (data[0].toInt() and 0xFF) == 0x89 &&
        (data[1].toInt() and 0xFF) == 0x50 &&
        (data[2].toInt() and 0xFF) == 0x4E &&
        (data[3].toInt() and 0xFF) == 0x47 &&
        (data[4].toInt() and 0xFF) == 0x0D &&
        (data[5].toInt() and 0xFF) == 0x0A &&
        (data[6].toInt() and 0xFF) == 0x1A &&
        (data[7].toInt() and 0xFF) == 0x0A
}

internal fun stripJpegMetadataLossless(input: ByteArray): ByteArray? {
    if (!isJpegBytes(input)) return null
    val out = ByteArrayOutputStream(input.size)
    out.write(0xFF)
    out.write(0xD8)
    var pos = 2
    var seenSos = false
    while (pos < input.size) {
        if ((input[pos].toInt() and 0xFF) != 0xFF) return null
        val markerStart = pos
        while (pos < input.size && (input[pos].toInt() and 0xFF) == 0xFF) {
            pos++
        }
        if (pos >= input.size) return null
        val marker = input[pos].toInt() and 0xFF
        pos++
        if (marker == 0xDA) {
            out.write(input, markerStart, input.size - markerStart)
            seenSos = true
            break
        }
        if (marker == 0xD9) {
            out.write(0xFF)
            out.write(0xD9)
            break
        }
        if (marker == 0x00 || marker == 0x01 || marker in 0xD0..0xD7) {
            out.write(0xFF)
            out.write(marker)
            continue
        }
        if (pos + 2 > input.size) return null
        val segLen = ((input[pos].toInt() and 0xFF) shl 8) or (input[pos + 1].toInt() and 0xFF)
        if (segLen < 2 || pos + segLen > input.size) return null
        // Strip APP1 (EXIF/XMP/GPS), APP3..APP13, APP15, and COM while keeping JFIF (APP0), ICC (APP2), and Adobe (APP14)
        val shouldStrip = marker == 0xE1 || marker in 0xE3..0xED || marker == 0xEF || marker == 0xFE
        if (!shouldStrip) {
            out.write(input, markerStart, (pos - markerStart) + segLen)
        }
        pos += segLen
    }
    return if (seenSos) out.toByteArray() else null
}

internal fun stripPngMetadataLossless(input: ByteArray): ByteArray? {
    if (!isPngBytes(input)) return null
    val out = ByteArrayOutputStream(input.size)
    out.write(input, 0, 8)
    var pos = 8
    while (pos + 12 <= input.size) {
        val len = ((input[pos].toInt() and 0xFF) shl 24) or
            ((input[pos + 1].toInt() and 0xFF) shl 16) or
            ((input[pos + 2].toInt() and 0xFF) shl 8) or
            (input[pos + 3].toInt() and 0xFF)
        if (len < 0) return null
        val totalChunkLen = 12L + len.toLong()
        if (pos.toLong() + totalChunkLen > input.size.toLong()) return null
        val chunkType = String(input, pos + 4, 4, Charsets.ISO_8859_1)
        val shouldStrip = chunkType == "eXIf" ||
            chunkType == "tEXt" ||
            chunkType == "zTXt" ||
            chunkType == "iTXt" ||
            chunkType == "tIME" ||
            chunkType == "caNv"
        if (!shouldStrip) {
            out.write(input, pos, totalChunkLen.toInt())
        }
        pos += totalChunkLen.toInt()
        if (chunkType == "IEND") {
            return out.toByteArray()
        }
    }
    return null
}

internal fun sanitizeSingleImageUri(context: Context, uri: Uri, index: Int): Uri {
    return try {
        val mime = context.contentResolver.getType(uri)?.lowercase().orEmpty()
        if (!mime.startsWith("image/") || mime.contains("gif") || mime.contains("svg")) {
            return uri
        }
        val reportedSize = try {
            var sz = -1L
            context.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val idx = c.getColumnIndex(OpenableColumns.SIZE)
                    if (idx >= 0 && !c.isNull(idx)) sz = c.getLong(idx)
                }
            }
            sz
        } catch (_: Exception) { -1L }
        if (reportedSize > 24L * 1024L * 1024L) {
            return uri
        }
        val orientation = try {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                ExifInterface(stream).getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                )
            } ?: ExifInterface.ORIENTATION_NORMAL
        } catch (_: Exception) {
            ExifInterface.ORIENTATION_NORMAL
        }

        val isNormalOrientation = orientation == ExifInterface.ORIENTATION_NORMAL ||
            orientation == ExifInterface.ORIENTATION_UNDEFINED
        val canTryLosslessBinary = isNormalOrientation &&
            (mime.contains("jpeg") || mime.contains("jpg") || mime.contains("png")) &&
            (reportedSize <= 0L || reportedSize <= 16L * 1024L * 1024L)

        if (canTryLosslessBinary) {
            val rawBytes = readUriBytesBounded(context, uri, 16 * 1024 * 1024)
            if (rawBytes != null) {
                val losslessExt: String?
                val cleanedBytes: ByteArray?
                when {
                    isPngBytes(rawBytes) -> {
                        losslessExt = "png"
                        cleanedBytes = stripPngMetadataLossless(rawBytes)
                    }
                    isJpegBytes(rawBytes) -> {
                        losslessExt = "jpg"
                        cleanedBytes = stripJpegMetadataLossless(rawBytes)
                    }
                    else -> {
                        losslessExt = null
                        cleanedBytes = null
                    }
                }
                if (losslessExt != null && cleanedBytes != null) {
                    val dir = File(context.cacheDir, "clean_uploads").apply { mkdirs() }
                    val outFile = File(dir, "omarvio_clean_${System.currentTimeMillis()}_$index.$losslessExt")
                    FileOutputStream(outFile).use { fos ->
                        fos.write(cleanedBytes)
                        fos.flush()
                    }
                    return Uri.fromFile(outFile)
                }
            }
        }

        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, bounds)
        }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return uri

        var sampleSize = 1
        val maxSide = 2560
        while ((bounds.outWidth / sampleSize) > maxSide || (bounds.outHeight / sampleSize) > maxSide) {
            sampleSize *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val decoded = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOpts)
        } ?: return uri

        val matrix = Matrix()
        var needsTransform = true
        when (orientation) {
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> {
                matrix.postRotate(90f)
                matrix.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_TRANSVERSE -> {
                matrix.postRotate(270f)
                matrix.postScale(-1f, 1f)
            }
            else -> needsTransform = false
        }

        val finalBmp = if (needsTransform) {
            try {
                Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true).also {
                    if (it !== decoded) decoded.recycle()
                }
            } catch (_: Exception) {
                decoded
            }
        } else {
            decoded
        }

        val dir = File(context.cacheDir, "clean_uploads").apply { mkdirs() }
        val usePng = mime.contains("png")
        val useWebp = mime.contains("webp")
        val ext = when {
            usePng -> "png"
            useWebp -> "webp"
            else -> "jpg"
        }
        val outFile = File(dir, "omarvio_clean_${System.currentTimeMillis()}_$index.$ext")
        FileOutputStream(outFile).use { fos ->
            val fmt = when {
                usePng -> Bitmap.CompressFormat.PNG
                useWebp -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    Bitmap.CompressFormat.WEBP_LOSSY
                } else {
                    @Suppress("DEPRECATION")
                    Bitmap.CompressFormat.WEBP
                }
                else -> Bitmap.CompressFormat.JPEG
            }
            finalBmp.compress(fmt, if (usePng) 100 else 88, fos)
            fos.flush()
        }
        finalBmp.recycle()
        Uri.fromFile(outFile)
    } catch (_: Throwable) {
        uri
    }
}

internal fun sanitizePickedUrisForUpload(context: Context, uris: Array<Uri>): Array<Uri> {
    clearCleanUploadCache(context)
    return Array(uris.size) { idx -> sanitizeSingleImageUri(context, uris[idx], idx) }
}

internal fun buildReliableUploadChooserIntent(
    context: Context,
    params: WebChromeClient.FileChooserParams?,
    onCameraUriCreated: (Uri) -> Unit
): Intent {
    val rawAccepts = params?.acceptTypes.orEmpty()
        .flatMap { it.split(',') }
        .map { it.trim().lowercase(Locale.US) }
        .filter { it.isNotEmpty() }

    val mappedMimes = LinkedHashSet<String>()
    var needsAnyFile = rawAccepts.isEmpty()
    for (entry in rawAccepts) {
        when {
            entry == "*/*" -> needsAnyFile = true
            entry.contains("/") -> {
                mappedMimes.add(entry)
                if (entry == "application/zip") {
                    mappedMimes.add("application/x-zip-compressed")
                    mappedMimes.add("application/octet-stream")
                } else if (entry == "text/plain") {
                    mappedMimes.add("text/*")
                }
            }
            entry.startsWith(".") -> {
                val ext = entry.removePrefix(".")
                val guessed = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
                if (!guessed.isNullOrBlank()) {
                    mappedMimes.add(guessed)
                }
                when (ext) {
                    "zip", "rar", "7z", "tar", "gz" -> {
                        mappedMimes.add("application/zip")
                        mappedMimes.add("application/x-zip-compressed")
                        mappedMimes.add("application/octet-stream")
                        needsAnyFile = true
                    }
                    "txt", "md", "csv", "log", "json", "xml", "yaml", "yml" -> {
                        mappedMimes.add("text/plain")
                        mappedMimes.add("text/*")
                        mappedMimes.add("application/octet-stream")
                        needsAnyFile = true
                    }
                    "doc", "docx", "pdf", "xls", "xlsx", "ppt", "pptx" -> {
                        mappedMimes.add("application/*")
                        needsAnyFile = true
                    }
                }
            }
            else -> needsAnyFile = true
        }
    }

    val allowMultiple = params?.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE
    val primaryType = when {
        needsAnyFile || mappedMimes.size > 1 -> "*/*"
        mappedMimes.size == 1 -> mappedMimes.first()
        else -> "*/*"
    }

    val contentIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = primaryType
        if (mappedMimes.isNotEmpty() && primaryType == "*/*" && !needsAnyFile) {
            putExtra(Intent.EXTRA_MIME_TYPES, mappedMimes.toTypedArray())
        }
        if (allowMultiple) {
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }

    val rawJoined = rawAccepts.joinToString(",")
    val wantsCamera = params?.isCaptureEnabled == true ||
        rawJoined.contains("image") ||
        rawJoined.contains("video")
    var camIntent: Intent? = null
    if (wantsCamera && ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
        try {
            val capFile = File(context.cacheDir, "cam_${System.currentTimeMillis()}.jpg")
            val capUri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", capFile)
            onCameraUriCreated(capUri)
            camIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, capUri)
                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        } catch (_: Exception) {}
    }

    return when {
        camIntent != null && params?.isCaptureEnabled == true -> camIntent
        camIntent != null -> Intent(Intent.ACTION_CHOOSER).apply {
            putExtra(Intent.EXTRA_INTENT, contentIntent)
            putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camIntent))
        }
        else -> Intent.createChooser(contentIntent, "ফাইল নির্বাচন করুন")
    }
}

internal fun buildChunkedBlobDownloadJs(
    bridgeToken: String,
    blobUrl: String,
    suggestedName: String,
    defaultMime: String
): String {
    val safeUrlJson = JSONObject.quote(blobUrl)
    val safeNameJson = JSONObject.quote(suggestedName)
    val safeMimeJson = JSONObject.quote(defaultMime)
    val safeTokenJson = JSONObject.quote(bridgeToken)
    return """
        (function() {
            var token = $safeTokenJson;
            var transferId = '';
            try {
                fetch($safeUrlJson)
                    .then(function(r) { return r.blob(); })
                    .then(function(blob) {
                        if (!blob || !window.OmarvioDownloader) return;
                        var mime = blob.type || $safeMimeJson || 'application/octet-stream';
                        if (typeof window.OmarvioDownloader.beginChunkedDownload !== 'function') {
                            var fr0 = new FileReader();
                            fr0.onloadend = function() {
                                if (fr0.result) window.OmarvioDownloader.saveBase64Download(token, fr0.result, $safeNameJson, mime);
                            };
                            fr0.readAsDataURL(blob);
                            return;
                        }
                        transferId = window.OmarvioDownloader.beginChunkedDownload(token, $safeNameJson, mime);
                        if (!transferId) return;
                        var chunkSize = 196608;
                        var offset = 0;
                        function pump() {
                            if (offset >= blob.size) {
                                window.OmarvioDownloader.finishChunkedDownload(token, transferId);
                                return;
                            }
                            var nextEnd = Math.min(blob.size, offset + chunkSize);
                            var slice = blob.slice(offset, nextEnd);
                            var reader = new FileReader();
                            reader.onloadend = function() {
                                try {
                                    var res = String(reader.result || '');
                                    var idx = res.indexOf(',');
                                    var b64 = idx !== -1 ? res.slice(idx + 1) : '';
                                    if (b64) {
                                        window.OmarvioDownloader.appendDownloadChunk(token, transferId, b64);
                                    }
                                    offset = nextEnd;
                                    pump();
                                } catch(err) {
                                    if (transferId) window.OmarvioDownloader.cancelChunkedDownload(token, transferId);
                                }
                            };
                            reader.onerror = function() {
                                if (transferId) window.OmarvioDownloader.cancelChunkedDownload(token, transferId);
                            };
                            reader.readAsDataURL(slice);
                        }
                        pump();
                    })
                    .catch(function() {
                        if (transferId && window.OmarvioDownloader && window.OmarvioDownloader.cancelChunkedDownload) {
                            window.OmarvioDownloader.cancelChunkedDownload(token, transferId);
                        }
                    });
            } catch(e) {}
        })();
    """.trimIndent()
}
