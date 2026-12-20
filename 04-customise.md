# Customising the app

**Change the app name or ID:** edit `capacitor.config.json`.
- `appName` is the name under the icon.
- `appId` must be unique, for example `com.yourname.player`.

**Change colours:** edit the `:root` block at the top of `www/style.css`.

**Change the icon:** the build uses a default Capacitor icon. To use your own, you would add an Android `res` icon set; the simplest route is to open the generated Android project in Android Studio after downloading the source. Ask for help if you want this added to the automatic build.

**Edit a file on GitHub directly:** open the file in your repository, click the pencil icon, change it, and click **Commit changes**. A new APK builds automatically.

**Version number:** the generated app starts at version 1. For a Play Store release you would also need a signed release build (a keystore). The APK from this project is a debug build, which is fine for installing on your own devices.

## Keyboard shortcuts (when used with a keyboard)
Space play/pause, Left/Right skip 10 s, Up/Down volume, N next, P previous, M mute, F full screen, S shuffle.
