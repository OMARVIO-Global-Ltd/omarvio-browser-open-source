package com.omarvio.browser

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.content.ContextCompat

/**
 * OMARVIO BROWSER - Foreground Media Playback Service
 * Keeps background / screen-off audio & video (YouTube, music, social streams)
 * playing smoothly without Android Doze / WebView throttling.
 */
class MediaPlaybackService : Service() {

    companion object {
        const val CHANNEL_ID = "omarvio_media_v1"
        const val NOTIFICATION_ID = 4091
        const val ACTION_UPDATE = "com.omarvio.browser.MEDIA_UPDATE"
        const val ACTION_TOGGLE = "com.omarvio.browser.MEDIA_TOGGLE"
        const val ACTION_STOP = "com.omarvio.browser.MEDIA_STOP"
        const val ACTION_MEDIA_COMMAND = "com.omarvio.browser.MEDIA_COMMAND"
        const val EXTRA_CMD = "cmd"
        const val EXTRA_TITLE = "media_title"
        const val EXTRA_SUBTITLE = "media_subtitle"
        const val EXTRA_PLAYING = "media_playing"

        fun syncPlayback(
            context: Context,
            isPlaying: Boolean,
            title: String = "OMARVIO Media",
            subtitle: String = "Background playback active"
        ) {
            try {
                if (isPlaying) {
                    val intent = Intent(context, MediaPlaybackService::class.java).apply {
                        action = ACTION_UPDATE
                        putExtra(EXTRA_TITLE, title.ifBlank { "OMARVIO Media" })
                        putExtra(EXTRA_SUBTITLE, subtitle.ifBlank { "Background playback active" })
                        putExtra(EXTRA_PLAYING, true)
                    }
                    ContextCompat.startForegroundService(context, intent)
                } else {
                    val stopIntent = Intent(context, MediaPlaybackService::class.java).apply {
                        action = ACTION_STOP
                    }
                    context.startService(stopIntent)
                }
            } catch (_: Exception) {
            }
        }
    }

    private var wakeLock: PowerManager.WakeLock? = null
    private var mediaSession: MediaSession? = null
    private var currentTitle: String = "OMARVIO Media"
    private var currentSubtitle: String = "Background playback active"
    private var isPlaying: Boolean = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ensureChannel()
        ensureMediaSession()
    }

    private fun ensureMediaSession() {
        if (mediaSession != null) return
        try {
            mediaSession = MediaSession(this, "OmarvioMediaSession").apply {
                setCallback(object : MediaSession.Callback() {
                    override fun onPlay() {
                        isPlaying = true
                        acquireWakeLock()
                        broadcastCommand("play")
                        updateMediaSessionState()
                        showOrUpdateNotification()
                    }

                    override fun onPause() {
                        isPlaying = false
                        releaseWakeLock()
                        broadcastCommand("pause")
                        updateMediaSessionState()
                        showOrUpdateNotification()
                    }

                    override fun onStop() {
                        isPlaying = false
                        releaseWakeLock()
                        broadcastCommand("stop")
                        stopSelfSafe()
                    }
                })
                isActive = true
            }
        } catch (_: Exception) {
        }
    }

    private fun updateMediaSessionState() {
        val session = mediaSession ?: return
        try {
            session.setMetadata(
                MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle.take(80))
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, currentSubtitle.take(80))
                    .build()
            )
            val state = if (isPlaying) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED
            session.setPlaybackState(
                PlaybackState.Builder()
                    .setActions(
                        PlaybackState.ACTION_PLAY or
                            PlaybackState.ACTION_PAUSE or
                            PlaybackState.ACTION_PLAY_PAUSE or
                            PlaybackState.ACTION_STOP
                    )
                    .setState(state, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1.0f)
                    .build()
            )
            session.isActive = isPlaying
        } catch (_: Exception) {
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureMediaSession()
        when (intent?.action) {
            ACTION_STOP -> {
                isPlaying = false
                releaseWakeLock()
                updateMediaSessionState()
                broadcastCommand("stop")
                stopSelfSafe()
                return START_NOT_STICKY
            }
            ACTION_TOGGLE -> {
                isPlaying = !isPlaying
                broadcastCommand(if (isPlaying) "play" else "pause")
                if (!isPlaying) {
                    releaseWakeLock()
                } else {
                    acquireWakeLock()
                }
                updateMediaSessionState()
                showOrUpdateNotification()
                return START_STICKY
            }
            else -> {
                currentTitle = intent?.getStringExtra(EXTRA_TITLE)?.takeIf { it.isNotBlank() } ?: currentTitle
                currentSubtitle = intent?.getStringExtra(EXTRA_SUBTITLE)?.takeIf { it.isNotBlank() } ?: currentSubtitle
                isPlaying = intent?.getBooleanExtra(EXTRA_PLAYING, true) ?: true
                if (isPlaying) {
                    acquireWakeLock()
                } else {
                    releaseWakeLock()
                }
                updateMediaSessionState()
                showOrUpdateNotification()
                return START_STICKY
            }
        }
    }

    override fun onDestroy() {
        releaseWakeLock()
        try {
            mediaSession?.isActive = false
            mediaSession?.release()
        } catch (_: Exception) {}
        mediaSession = null
        super.onDestroy()
    }

    private fun stopSelfSafe() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE)
            } else {
                @Suppress("DEPRECATION")
                stopForeground(true)
            }
        } catch (_: Exception) {
        }
        stopSelf()
    }

    private fun acquireWakeLock() {
        try {
            if (wakeLock == null) {
                val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
                wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "omarvio:media_playback")?.apply {
                    setReferenceCounted(false)
                }
            }
            if (wakeLock?.isHeld == false) {
                wakeLock?.acquire(4L * 60L * 60L * 1000L)
            }
        } catch (_: Exception) {
        }
    }

    private fun releaseWakeLock() {
        try {
            if (wakeLock?.isHeld == true) {
                wakeLock?.release()
            }
        } catch (_: Exception) {
        }
    }

    private fun broadcastCommand(cmd: String) {
        try {
            sendBroadcast(
                Intent(ACTION_MEDIA_COMMAND).apply {
                    setPackage(packageName)
                    putExtra(EXTRA_CMD, cmd)
                }
            )
        } catch (_: Exception) {
        }
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            val existing = nm.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val ch = NotificationChannel(
                    CHANNEL_ID,
                    "Background Media Playback",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Keeps YouTube, music & video streams playing with screen off"
                    setShowBadge(false)
                }
                nm.createNotificationChannel(ch)
            }
        }
    }

    private fun showOrUpdateNotification() {
        ensureChannel()
        val openAppIntent = PendingIntent.getActivity(
            this,
            10,
            Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val toggleIntent = PendingIntent.getService(
            this,
            11,
            Intent(this, MediaPlaybackService::class.java).apply { action = ACTION_TOGGLE },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = PendingIntent.getService(
            this,
            12,
            Intent(this, MediaPlaybackService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val toggleLabel = if (isPlaying) "Pause" else "Play"
        val toggleAction = Notification.Action.Builder(
            if (isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,
            toggleLabel,
            toggleIntent
        ).build()

        val stopAction = Notification.Action.Builder(
            android.R.drawable.ic_menu_close_clear_cancel,
            "Stop",
            stopIntent
        ).build()

        val notifBuilder = Notification.Builder(this, CHANNEL_ID)
            .setContentTitle(currentTitle.take(64))
            .setContentText(currentSubtitle.take(80))
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(openAppIntent)
            .setOngoing(isPlaying)
            .setOnlyAlertOnce(true)
            .addAction(toggleAction)
            .addAction(stopAction)
        mediaSession?.sessionToken?.let { token ->
            notifBuilder.setStyle(
                Notification.MediaStyle()
                    .setMediaSession(token)
                    .setShowActionsInCompactView(0, 1)
            )
        }
        val notif = notifBuilder.build()

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIFICATION_ID,
                    notif,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                )
            } else {
                startForeground(NOTIFICATION_ID, notif)
            }
        } catch (_: Exception) {
        }
    }
}
