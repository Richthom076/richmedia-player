# Rich Media Player

A video and audio player for Android, built with web technology (Capacitor).
Open the **INSTRUCTIONS** folder and start with `01-START-HERE.md`.

## Features
- Plays video and audio from your phone (mp4, mkv, webm, mov, mp3, m4a, flac, wav, ogg, opus and more, depending on what your phone supports)
- Plays online links (direct file URLs and streams)
- Playlist with All / Video / Audio tabs and search
- Play, pause, previous, next, back 10 s, forward 10 s, seek bar
- Shuffle and repeat (off, all, one)
- Playback speed 0.5x to 2x
- Volume and mute
- Subtitles: load .srt or .vtt files
- Equalizer (bass, mid, treble) with presets, for files on your phone
- Music visualizer and spinning disc for audio
- Full screen with auto-hiding controls; double-tap left or right to skip 10 s
- Picture-in-picture where the phone supports it
- Sleep timer (15, 30, 60, 90 minutes)
- Resumes each file where you stopped
- Notification and lock-screen controls (Media Session)
- Keeps the screen awake while playing

## Project layout
```
www/                       the app (index.html, style.css, app.js)
capacitor.config.json      app name and ID
package.json               dependencies
.github/workflows/         builds the APK automatically on GitHub
INSTRUCTIONS/              step-by-step guides
```
