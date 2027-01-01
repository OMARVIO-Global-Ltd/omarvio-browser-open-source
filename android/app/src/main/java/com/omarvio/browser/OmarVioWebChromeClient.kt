package com.omarvio.browser

import android.net.Uri
import android.os.Message
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.GeolocationPermissions
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * OMARVIO BROWSER - Native WebChromeClient
 * Handles JavaScript dialogs, fullscreen HTML5 video (YouTube/Facebook),
 * file uploads (onShowFileChooser), protected media permissions,
 * popup/target=_blank tab routing, and prevents UI thread freezing.
 */
class OmarVioWebChromeClient(
    private val onProgressChanged: (Int) -> Unit = {},
    private val onTitleReceived: (String) -> Unit = {},
    private val onShowFilePicker: ((ValueCallback<Array<Uri>>, FileChooserParams?) -> Boolean)? = null,
    private val onEnterFullscreen: ((View, CustomViewCallback) -> Unit)? = null,
    private val onExitFullscreen: (() -> Unit)? = null,
    private val onOpenNewTabUrl: ((String) -> Unit)? = null,
    private val onPermissionRequestCallback: ((PermissionRequest) -> Unit)? = null,
    private val onGeolocationPrompt: ((String, GeolocationPermissions.Callback) -> Unit)? = null
) : WebChromeClient() {

    override fun onProgressChanged(view: WebView?, newProgress: Int) {
        super.onProgressChanged(view, newProgress)
        onProgressChanged(newProgress)
    }

    override fun onReceivedTitle(view: WebView?, title: String?) {
        super.onReceivedTitle(view, title)
        title?.let { onTitleReceived(it) }
    }

    override fun onCreateWindow(
        view: WebView?,
        isDialog: Boolean,
        isUserGesture: Boolean,
        resultMsg: Message?
    ): Boolean {
        if (!isUserGesture || onOpenNewTabUrl == null || view == null || resultMsg == null) {
            return false
        }
        val hitExtra = view.hitTestResult?.extra
        if (!isDialog && !hitExtra.isNullOrBlank() && (hitExtra.startsWith("http://") || hitExtra.startsWith("https://"))) {
            if (!AdBlockEngine.isAdOrTracker(hitExtra) && !AdBlockEngine.isMalwareUrl(hitExtra)) {
                onOpenNewTabUrl.invoke(AdBlockEngine.unwrapRedirectUrl(hitExtra))
            }
            return false
        }
        val transport = resultMsg.obj as? WebView.WebViewTransport ?: return false
        val popupWebView = WebView(view.context)
        val popupDialog = android.app.Dialog(view.context, android.R.style.Theme_DeviceDefault_Light_NoActionBar)
        var cleanedUp = false
        fun closePopup() {
            if (cleanedUp) return
            cleanedUp = true
            try { popupDialog.dismiss() } catch (_: Exception) {}
            try {
                popupWebView.stopLoading()
                popupWebView.webViewClient = WebViewClient()
                popupWebView.destroy()
            } catch (_: Exception) {}
        }
        val settings = popupWebView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.setSupportMultipleWindows(false)
        settings.userAgentString = view.settings.userAgentString
        try {
            android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(popupWebView, true)
        } catch (_: Exception) {}
        popupWebView.webChromeClient = object : WebChromeClient() {
            override fun onCloseWindow(window: WebView?) {
                view.post { closePopup() }
            }
        }
        popupWebView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView?, req: WebResourceRequest?): Boolean {
                val u = req?.url?.toString().orEmpty()
                if (u.startsWith("http://") || u.startsWith("https://")) {
                    if (AdBlockEngine.isMalwareUrl(u)) {
                        view.post { closePopup() }
                        return true
                    }
                    val host = runCatching { Uri.parse(u).host?.lowercase().orEmpty() }.getOrDefault("")
                    val isOAuthOrAuth = host.contains("accounts.google.") ||
                        host.contains("accounts.youtube.") ||
                        host.contains("login.microsoftonline.") ||
                        host.contains("login.live.") ||
                        host.contains("appleid.apple.") ||
                        host.contains("github.com") ||
                        host.contains("facebook.com") ||
                        host.contains("firebaseapp.com") ||
                        host.contains("web.app") ||
                        AdBlockEngine.isGoogleEcosystemHost(host) ||
                        u.contains("oauth", ignoreCase = true) ||
                        u.contains("/signin", ignoreCase = true) ||
                        u.contains("/auth", ignoreCase = true) ||
                        u.contains("/login", ignoreCase = true)
                    if (isDialog || isOAuthOrAuth) {
                        return false
                    }
                    onOpenNewTabUrl.invoke(AdBlockEngine.unwrapRedirectUrl(u))
                    view.post { closePopup() }
                    return true
                }
                return true
            }
        }
        val closeBar = android.widget.LinearLayout(view.context).apply {
            orientation = android.widget.LinearLayout.HORIZONTAL
            gravity = android.view.Gravity.END
            setBackgroundColor(android.graphics.Color.parseColor("#0F172A"))
            setPadding(16, 12, 16, 12)
        }
        val closeBtn = android.widget.TextView(view.context).apply {
            text = "✕"
            setTextColor(android.graphics.Color.WHITE)
            textSize = 18f
            setPadding(24, 8, 24, 8)
            setOnClickListener { closePopup() }
        }
        closeBar.addView(closeBtn)
        val root = android.widget.LinearLayout(view.context).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            addView(closeBar, android.widget.LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT
            ))
            addView(popupWebView, android.widget.LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            ))
        }
        popupDialog.setContentView(root)
        popupDialog.setOnDismissListener { view.post { closePopup() } }
        popupDialog.show()
        popupDialog.window?.setLayout(
            android.view.ViewGroup.LayoutParams.MATCH_PARENT,
            android.view.ViewGroup.LayoutParams.MATCH_PARENT
        )
        transport.webView = popupWebView
        resultMsg.sendToTarget()
        return true
    }

    override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
        if (view != null && callback != null && onEnterFullscreen != null) {
            onEnterFullscreen.invoke(view, callback)
        } else {
            super.onShowCustomView(view, callback)
        }
    }

    override fun onHideCustomView() {
        if (onExitFullscreen != null) {
            onExitFullscreen.invoke()
        } else {
            super.onHideCustomView()
        }
    }

    override fun onShowFileChooser(
        webView: WebView?,
        filePathCallback: ValueCallback<Array<Uri>>?,
        fileChooserParams: FileChooserParams?
    ): Boolean {
        if (filePathCallback != null && onShowFilePicker != null) {
            return onShowFilePicker.invoke(filePathCallback, fileChooserParams)
        }
        return super.onShowFileChooser(webView, filePathCallback, fileChooserParams)
    }

    override fun onPermissionRequest(request: PermissionRequest?) {
        // Delegate to native runtime permission handler if provided (Camera / Mic / Protected Media)
        if (request != null && onPermissionRequestCallback != null) {
            onPermissionRequestCallback.invoke(request)
            return
        }
        // Fallback: Grant protected media / audio-video stream permissions required by modern PWAs and players
        request?.let {
            val allowed = it.resources.filter { res ->
                res == PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID ||
                    res == PermissionRequest.RESOURCE_AUDIO_CAPTURE ||
                    res == PermissionRequest.RESOURCE_VIDEO_CAPTURE
            }.toTypedArray()
            if (allowed.isNotEmpty()) {
                it.grant(allowed)
                return
            }
        }
        super.onPermissionRequest(request)
    }

    override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
        return true
    }

    private fun resolveJsHostLabel(url: String?): String {
        return try {
            val h = Uri.parse(url.orEmpty()).host?.trim().orEmpty()
            if (h.isNotEmpty()) h else "This site"
        } catch (_: Exception) {
            "This site"
        }
    }

    private fun canShowJsDialog(view: WebView?): Boolean {
        val ctx = view?.context ?: return false
        if (ctx is android.app.Activity) {
            return !ctx.isFinishing && !ctx.isDestroyed
        }
        return true
    }

    override fun onJsAlert(
        view: WebView?,
        url: String?,
        message: String?,
        result: JsResult?
    ): Boolean {
        if (result == null) return true
        if (!canShowJsDialog(view)) {
            result.confirm()
            return true
        }
        val settled = java.util.concurrent.atomic.AtomicBoolean(false)
        val safeConfirm = { if (settled.compareAndSet(false, true)) result.confirm() }
        return try {
            android.app.AlertDialog.Builder(view!!.context)
                .setTitle(resolveJsHostLabel(url))
                .setMessage(message.orEmpty())
                .setPositiveButton(android.R.string.ok) { _, _ -> safeConfirm() }
                .setOnCancelListener { safeConfirm() }
                .setOnDismissListener { safeConfirm() }
                .show()
            true
        } catch (_: Exception) {
            safeConfirm()
            true
        }
    }

    override fun onJsConfirm(
        view: WebView?,
        url: String?,
        message: String?,
        result: JsResult?
    ): Boolean {
        if (result == null) return true
        if (!canShowJsDialog(view)) {
            result.cancel()
            return true
        }
        val settled = java.util.concurrent.atomic.AtomicBoolean(false)
        val safeConfirm = { if (settled.compareAndSet(false, true)) result.confirm() }
        val safeCancel = { if (settled.compareAndSet(false, true)) result.cancel() }
        return try {
            android.app.AlertDialog.Builder(view!!.context)
                .setTitle(resolveJsHostLabel(url))
                .setMessage(message.orEmpty())
                .setPositiveButton(android.R.string.ok) { _, _ -> safeConfirm() }
                .setNegativeButton(android.R.string.cancel) { _, _ -> safeCancel() }
                .setOnCancelListener { safeCancel() }
                .setOnDismissListener { safeCancel() }
                .show()
            true
        } catch (_: Exception) {
            safeCancel()
            true
        }
    }

    override fun onJsPrompt(
        view: WebView?,
        url: String?,
        message: String?,
        defaultValue: String?,
        result: JsPromptResult?
    ): Boolean {
        if (result == null) return true
        if (!canShowJsDialog(view)) {
            result.cancel()
            return true
        }
        val settled = java.util.concurrent.atomic.AtomicBoolean(false)
        val input = android.widget.EditText(view!!.context).apply {
            setText(defaultValue.orEmpty())
            setSelection(text.length)
        }
        val safeConfirm = {
            if (settled.compareAndSet(false, true)) {
                result.confirm(input.text?.toString().orEmpty())
            }
        }
        val safeCancel = {
            if (settled.compareAndSet(false, true)) {
                result.cancel()
            }
        }
        return try {
            val pad = (16 * view.context.resources.displayMetrics.density).toInt()
            val container = android.widget.FrameLayout(view.context).apply {
                setPadding(pad, pad / 2, pad, 0)
                addView(input)
            }
            android.app.AlertDialog.Builder(view.context)
                .setTitle(resolveJsHostLabel(url))
                .setMessage(message.orEmpty())
                .setView(container)
                .setPositiveButton(android.R.string.ok) { _, _ -> safeConfirm() }
                .setNegativeButton(android.R.string.cancel) { _, _ -> safeCancel() }
                .setOnCancelListener { safeCancel() }
                .setOnDismissListener { safeCancel() }
                .show()
            true
        } catch (_: Exception) {
            safeCancel()
            true
        }
    }

    override fun onGeolocationPermissionsShowPrompt(
        origin: String?,
        callback: GeolocationPermissions.Callback?
    ) {
        if (callback == null) return
        val cleanOrigin = origin?.trim().orEmpty()
        if (cleanOrigin.isNotEmpty() && onGeolocationPrompt != null) {
            onGeolocationPrompt.invoke(cleanOrigin, callback)
        } else {
            callback.invoke(origin, false, false)
        }
    }
}
