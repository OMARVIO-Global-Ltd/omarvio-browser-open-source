package com.omarvio.browser

import android.content.Context
import android.view.View
import android.webkit.WebView

/**
 * OMARVIO Background-Resilient WebView
 * Prevents Chromium from suspending HTML5 media decoders and JS timers when
 * the Activity moves to background or the device screen locks while media is playing.
 */
class OmarvioWebView(context: Context) : WebView(context) {
    @Volatile
    var keepAliveInBackground: Boolean = false

    private var lastReportedVisibility: Int = View.VISIBLE

    override fun onWindowVisibilityChanged(visibility: Int) {
        lastReportedVisibility = visibility
        if (keepAliveInBackground && visibility != View.VISIBLE) {
            super.onWindowVisibilityChanged(View.VISIBLE)
        } else {
            super.onWindowVisibilityChanged(visibility)
        }
    }

    fun syncKeepAliveVisibility() {
        if (!keepAliveInBackground && lastReportedVisibility != View.VISIBLE) {
            try {
                super.onWindowVisibilityChanged(lastReportedVisibility)
            } catch (_: Exception) {
            }
        } else if (keepAliveInBackground) {
            try {
                super.onWindowVisibilityChanged(View.VISIBLE)
                onResume()
                resumeTimers()
            } catch (_: Exception) {
            }
        }
    }
}
