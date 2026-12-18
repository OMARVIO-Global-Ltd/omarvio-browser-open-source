package com.omarvio.browser

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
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
 * playing smoothly without Android Doze / WebView throttling, while letting
 * Chromium WebView own system AudioFocus natively and providing lockscreen,
 * notification-shade, and Bluetooth MediaSession controls with full STOP sync.
 */
class MediaPlaybackService : Service() {

    companion object {
        const val CHANNEL_ID = "omarvio_media_v1"
        const val NOTIFICATION_ID = 4091
        const val ACTION_UPDATE = "com.omarvio.browser.MEDIA_UPDATE"
        const val ACTION_TOGGLE = "com.omarvio.browser.MEDIA_TOGGLE"
        const val ACTION_NEXT = "com.omarvio.browser.MEDIA_NEXT"
        const val ACTION_PREV = "com.omarvio.browser.MEDIA_PREV"
        const val ACTION_STOP = "com.omarvio.browser.MEDIA_STOP"
        const val ACTION_SYNC_PAUSED = "com.omarvio.browser.MEDIA_SYNC_PAUSED"
        const val ACTION_MEDIA_COMMAND = "com.omarvio.browser.MEDIA_COMMAND"
        const val EXTRA_CMD = "cmd"
        const val EXTRA_SEEK_MS = "seek_ms"
        const val EXTRA_TITLE = "media_title"
        const val EXTRA_SUBTITLE = "media_subtitle"
        const val EXTRA_PLAYING = "media_playing"
        const val EXTRA_POSITION_MS = "media_position_ms"
        const val EXTRA_DURATION_MS = "media_duration_ms"
        const val ACTION_PROGRESS = "com.omarvio.browser.MEDIA_PROGRESS"

        @Volatile
        var isServiceRunning: Boolean = false
            private set

        fun syncPlayback(
            context: Context,
            isPlaying: Boolean,
            title: String = "OMARVIO Media",
            subtitle: String = "Background playback active",
            positionMs: Long = PlaybackState.PLAYBACK_POSITION_UNKNOWN,
            durationMs: Long = -1L
        ) {
            try {
                if (isPlaying) {
                    val intent = Intent(context, MediaPlaybackService::class.java).apply {
                        action = ACTION_UPDATE
                        putExtra(EXTRA_TITLE, title.ifBlank { "OMARVIO Media" })
                        putExtra(EXTRA_SUBTITLE, subtitle.ifBlank { "Background playback active" })
                        putExtra(EXTRA_PLAYING, true)
                        if (positionMs >= 0L) putExtra(EXTRA_POSITION_MS, positionMs)
                        if (durationMs > 0L) putExtra(EXTRA_DURATION_MS, durationMs)
                    }
                    ContextCompat.startForegroundService(context, intent)
                } else {
                    if (isServiceRunning) {
                        val stopIntent = Intent(context, MediaPlaybackService::class.java).apply {
                            action = ACTION_STOP
                        }
                        context.startService(stopIntent)
                    } else {
                        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                        nm?.cancel(NOTIFICATION_ID)
                    }
                }
            } catch (_: Exception) {
                try {
                    if (!isPlaying) {
                        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                        nm?.cancel(NOTIFICATION_ID)
                    }
                } catch (_: Exception) {}
            }
        }

        fun syncPausedState(context: Context, paused: Boolean) {
            if (!isServiceRunning) return
            try {
                val intent = Intent(context, MediaPlaybackService::class.java).apply {
                    action = ACTION_SYNC_PAUSED
                    putExtra(EXTRA_PLAYING, !paused)
                }
                context.startService(intent)
            } catch (_: Exception) {
            }
        }

        fun syncProgress(
            context: Context,
            positionMs: Long,
            durationMs: Long
        ) {
            if (!isServiceRunning || (positionMs < 0L && durationMs <= 0L)) return
            try {
                val intent = Intent(context, MediaPlaybackService::class.java).apply {
                    action = ACTION_PROGRESS
                    putExtra(EXTRA_POSITION_MS, positionMs)
                    putExtra(EXTRA_DURATION_MS, durationMs)
                }
                context.startService(intent)
            } catch (_: Exception) {
            }
        }

        fun abandonSystemAudioFocus(context: Context) {
            try {
                val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
                val listener = AudioManager.OnAudioFocusChangeListener {}
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(
                            AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_MEDIA)
                                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                .build()
                        )
                        .setOnAudioFocusChangeListener(listener)
                        .build()
                    am.requestAudioFocus(req)
                    am.abandonAudioFocusRequest(req)
                } else {
                    @Suppress("DEPRECATION")
                    am.requestAudioFocus(listener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                    @Suppress("DEPRECATION")
                    am.abandonAudioFocus(listener)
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
    private var currentPositionMs: Long = PlaybackState.PLAYBACK_POSITION_UNKNOWN
    private var currentDurationMs: Long = -1L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isServiceRunning = true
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
                        updateMediaSessionState(isStopped = false)
                        showOrUpdateNotification()
                    }

                    override fun onPause() {
                        isPlaying = false
                        releaseWakeLock()
                        broadcastCommand("pause")
                        updateMediaSessionState(isStopped = false)
                        showOrUpdateNotification()
                    }

                    override fun onSkipToNext() {
                        broadcastCommand("next")
                    }

                    override fun onSkipToPrevious() {
                        broadcastCommand("prev")
                    }

                    override fun onSeekTo(pos: Long) {
                        if (pos >= 0L) {
                            currentPositionMs = pos
                        }
                        broadcastCommand("seek", pos)
                        updateMediaSessionState(isStopped = false)
                    }

                    override fun onStop() {
                        performFullStop()
                    }
                })
                isActive = true
            }
        } catch (_: Exception) {
        }
    }

    private fun performFullStop() {
        isPlaying = false
        isServiceRunning = false
        currentPositionMs = PlaybackState.PLAYBACK_POSITION_UNKNOWN
        currentDurationMs = -1L
        releaseWakeLock()
        updateMediaSessionState(isStopped = true)
        broadcastCommand("stop")
        abandonSystemAudioFocus(this)
        stopSelfSafe()
    }

    private fun updateMediaSessionState(isStopped: Boolean = false) {
        val session = mediaSession ?: return
        try {
            if (isStopped) {
                session.setPlaybackState(
                    PlaybackState.Builder()
                        .setActions(0L)
                        .setState(PlaybackState.STATE_STOPPED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 0f)
                        .build()
                )
                session.isActive = false
                return
            }

            val metaBuilder = MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle.take(80))
                .putString(MediaMetadata.METADATA_KEY_ARTIST, currentSubtitle.take(80))
            if (currentDurationMs > 0L) {
                metaBuilder.putLong(MediaMetadata.METADATA_KEY_DURATION, currentDurationMs)
            }
            session.setMetadata(metaBuilder.build())
            val state = if (isPlaying) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED
            val reportedPos = if (currentPositionMs >= 0L) currentPositionMs else PlaybackState.PLAYBACK_POSITION_UNKNOWN
            session.setPlaybackState(
                PlaybackState.Builder()
                    .setActions(
                        PlaybackState.ACTION_PLAY or
                            PlaybackState.ACTION_PAUSE or
                            PlaybackState.ACTION_PLAY_PAUSE or
                            PlaybackState.ACTION_SKIP_TO_NEXT or
                            PlaybackState.ACTION_SKIP_TO_PREVIOUS or
                            PlaybackState.ACTION_SEEK_TO or
                            PlaybackState.ACTION_STOP
                    )
                    .setState(state, reportedPos, if (isPlaying) 1.0f else 0f)
                    .build()
            )
            session.isActive = true
        } catch (_: Exception) {
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureMediaSession()
        when (intent?.action) {
            ACTION_STOP -> {
                performFullStop()
                return START_NOT_STICKY
            }
            ACTION_SYNC_PAUSED -> {
                if (!isServiceRunning) {
                    stopSelfSafe()
                    return START_NOT_STICKY
                }
                val playingNow = intent.getBooleanExtra(EXTRA_PLAYING, false)
                isPlaying = playingNow
                if (playingNow) acquireWakeLock() else releaseWakeLock()
                updateMediaSessionState(isStopped = false)
                showOrUpdateNotification()
                return START_STICKY
            }
            ACTION_TOGGLE -> {
                isServiceRunning = true
                isPlaying = !isPlaying
                broadcastCommand(if (isPlaying) "play" else "pause")
                if (!isPlaying) {
                    releaseWakeLock()
                } else {
                    acquireWakeLock()
                }
                updateMediaSessionState(isStopped = false)
                showOrUpdateNotification()
                return START_STICKY
            }
            ACTION_NEXT -> {
                broadcastCommand("next")
                return START_STICKY
            }
            ACTION_PREV -> {
                broadcastCommand("prev")
                return START_STICKY
            }
            ACTION_PROGRESS -> {
                val pos = intent.getLongExtra(EXTRA_POSITION_MS, -1L)
                val dur = intent.getLongExtra(EXTRA_DURATION_MS, -1L)
                if (pos >= 0L) currentPositionMs = pos
                if (dur > 0L) currentDurationMs = dur
                if (isPlaying && isServiceRunning) {
                    updateMediaSessionState(isStopped = false)
                }
                return START_STICKY
            }
            else -> {
                isServiceRunning = true
                currentTitle = intent?.getStringExtra(EXTRA_TITLE)?.takeIf { it.isNotBlank() } ?: currentTitle
                currentSubtitle = intent?.getStringExtra(EXTRA_SUBTITLE)?.takeIf { it.isNotBlank() } ?: currentSubtitle
                isPlaying = intent?.getBooleanExtra(EXTRA_PLAYING, true) ?: true
                val pos = intent?.getLongExtra(EXTRA_POSITION_MS, -1L) ?: -1L
                val dur = intent?.getLongExtra(EXTRA_DURATION_MS, -1L) ?: -1L
                if (pos >= 0L) currentPositionMs = pos
                if (dur > 0L) currentDurationMs = dur
                if (isPlaying) {
                    acquireWakeLock()
                } else {
                    releaseWakeLock()
                }
                updateMediaSessionState(isStopped = false)
                showOrUpdateNotification()
                return START_STICKY
            }
        }
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        performFullStop()
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        isServiceRunning = false
        releaseWakeLock()
        try {
            updateMediaSessionState(isStopped = true)
            mediaSession?.release()
        } catch (_: Exception) {}
        mediaSession = null
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.cancel(NOTIFICATION_ID)
        } catch (_: Exception) {}
        super.onDestroy()
    }

    private fun stopSelfSafe() {
        isServiceRunning = false
        releaseWakeLock()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE)
            } else {
                @Suppress("DEPRECATION")
                stopForeground(true)
            }
        } catch (_: Exception) {
        }
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.cancel(NOTIFICATION_ID)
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

    private fun broadcastCommand(cmd: String, seekMs: Long = -1L) {
        try {
            sendBroadcast(
                Intent(ACTION_MEDIA_COMMAND).apply {
                    setPackage(packageName)
                    putExtra(EXTRA_CMD, cmd)
                    if (seekMs >= 0L) putExtra(EXTRA_SEEK_MS, seekMs)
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

        val prevIntent = PendingIntent.getService(
            this,
            13,
            Intent(this, MediaPlaybackService::class.java).apply { action = ACTION_PREV },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val toggleIntent = PendingIntent.getService(
            this,
            11,
            Intent(this, MediaPlaybackService::class.java).apply { action = ACTION_TOGGLE },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val nextIntent = PendingIntent.getService(
            this,
            14,
            Intent(this, MediaPlaybackService::class.java).apply { action = ACTION_NEXT },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = PendingIntent.getService(
            this,
            12,
            Intent(this, MediaPlaybackService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val prevAction = Notification.Action.Builder(
            android.R.drawable.ic_media_previous,
            "Prev",
            prevIntent
        ).build()

        val toggleLabel = if (isPlaying) "Pause" else "Play"
        val toggleAction = Notification.Action.Builder(
            if (isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,
            toggleLabel,
            toggleIntent
        ).build()

        val nextAction = Notification.Action.Builder(
            android.R.drawable.ic_media_next,
            "Next",
            nextIntent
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
            .setDeleteIntent(stopIntent)
            .setOngoing(isPlaying)
            .setOnlyAlertOnce(true)
            .addAction(prevAction)
            .addAction(toggleAction)
            .addAction(nextAction)
            .addAction(stopAction)
        mediaSession?.sessionToken?.let { token ->
            notifBuilder.setStyle(
                Notification.MediaStyle()
                    .setMediaSession(token)
                    .setShowActionsInCompactView(0, 1, 3)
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
