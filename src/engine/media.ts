/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Visibility API Spoofing Script
// Injected into iframe so YouTube/Facebook never pauses when the user locks their phone screen
export const VISIBILITY_SPOOF_SCRIPT = `
  (function() {
    try {
      Object.defineProperty(document, 'hidden', {
        get: function() { return false; },
        configurable: true
      });
      Object.defineProperty(document, 'webkitHidden', {
        get: function() { return false; },
        configurable: true
      });
      Object.defineProperty(document, 'visibilityState', {
        get: function() { return 'visible'; },
        configurable: true
      });
      Object.defineProperty(document, 'webkitVisibilityState', {
        get: function() { return 'visible'; },
        configurable: true
      });
      try { document.hasFocus = function() { return true; }; } catch(e) {}
      var stopVis = function(e) {
        try { e.stopImmediatePropagation(); } catch(err) {}
      };
      document.addEventListener('visibilitychange', stopVis, true);
      document.addEventListener('webkitvisibilitychange', stopVis, true);
      window.addEventListener('pagehide', stopVis, true);
    } catch(err) {}
  })();
`;

// AudioContext keep-alive engine
let sharedAudioContext: AudioContext | null = null;

export const initBackgroundAudioContext = () => {
  if (!sharedAudioContext && typeof window !== 'undefined') {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      sharedAudioContext = new AudioCtx();
    }
  }

  if (sharedAudioContext && sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {});
  }
};

// Setup W3C Media Session API on Android & iOS lock screen
export const updateLockScreenMediaSession = (meta: {
  title: string;
  artist?: string;
  album?: string;
  artworkUrl?: string;
  playbackState?: 'none' | 'paused' | 'playing';
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
  onSeekTo?: (details: MediaSessionActionDetails) => void;
}) => {
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    initBackgroundAudioContext();

    const fallbackArtwork =
      typeof window !== 'undefined'
        ? new URL('./assets/omarvio-icon-192.png', window.location.href).href
        : './assets/omarvio-icon-192.png';

    navigator.mediaSession.metadata = new MediaMetadata({
      title: meta.title || 'Omarvio Ad-Free Audio',
      artist: meta.artist || 'OMARVIO BROWSER',
      album: meta.album || 'My Phone, My Data',
      artwork: [
        {
          src: meta.artworkUrl || fallbackArtwork,
          sizes: '192x192',
          type: 'image/png',
        },
      ],
    });

    if (meta.playbackState) {
      try {
        navigator.mediaSession.playbackState = meta.playbackState;
      } catch {}
    }

    const trySetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {}
    };

    if (meta.onPlay) trySetHandler('play', meta.onPlay);
    if (meta.onPause) trySetHandler('pause', meta.onPause);
    if (meta.onStop) trySetHandler('stop', meta.onStop);
    if (meta.onSeekTo) trySetHandler('seekto', meta.onSeekTo);
  }
};

export const clearLockScreenMediaSession = () => {
  if (sharedAudioContext && sharedAudioContext.state === 'running') {
    sharedAudioContext.suspend().catch(() => {});
  }
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = 'none';
      navigator.mediaSession.metadata = null;
    } catch {}
    (['play', 'pause', 'stop', 'seekto'] as MediaSessionAction[]).forEach((action) => {
      try {
        navigator.mediaSession.setActionHandler(action, null);
      } catch {}
    });
  }
};
