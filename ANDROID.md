# Character Vault for Android

The [Capacitor Android project](mobile/android) uses the same character builder, rules, catalogs and EJS views as the browser and desktop apps. The [Capacitor Node.js plugin](https://capawesome.io/docs/plugins/nodejs/) runs Express on the device. No laptop, hosted service or web account is needed to play.

Profiles open in the Player character hall. Use the arrow beside your name to switch between Player and DM or log out to the picker. For LAN play, open the host’s address in your phone’s browser and use a profile registered on that host. The standalone app keeps its own saves.

## Prepare the project

Use Node 24 or newer and npm. Run from the repository root.

```sh
npm run android:install
npm run android:sync
npm run android:test
```

These steps install the locked mobile dependencies, bundle the shared files, sync the Android project and test the staged backend. They do not install an Android SDK. The test runs on the development machine and needs permission to listen on a temporary loopback port. It exercises the catalog, spellbook, sidekicks, character preview, saving, Markdown, two profiles and draft recovery.

Run `npm run android:sync` again after editing the UI, data, controllers, rules or mobile startup code. The folders `mobile/www/` and `mobile/android/app/src/main/assets/public/` are regenerated. Edit the source files instead.

## Build later with Android Studio

The [Capacitor Android guide](https://capacitorjs.com/docs/android) covers Android Studio setup. This project targets Android API 37, with a minimum of API 26. Use a current Android System WebView. The UI uses modern web features including CSS container queries and native dialogs.

1. With Android Studio and the Android SDK installed, open `mobile/android/` or run `npm run android:open`.
2. Select JDK 21 for Gradle. The project uses the checked-in Gradle wrapper. Install the API 37 platform, matching build tools, side-by-side NDK and CMake 3.22.1 or later for the embedded runtime. The first Gradle build downloads dependencies and the plugin's pinned Node binaries.
3. Select a physical device with USB debugging enabled or an Android emulator. Use **Run** to install the debug build.
4. Run the included `VaultStartupTest` with the device offline. It checks that the native bridge opens the player screen and reconnects after activity recreation.

Alternatively, after SDK setup on Linux or macOS, run the following from the repository root.

```sh
npm run android:sync
cd mobile/android
./gradlew assembleDebug
./gradlew connectedDebugAndroidTest
```

On Windows use `gradlew.bat`. The debug APK is written to `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. The connected test requires a device or emulator. To produce a release package, use Android Studio’s **Generate Signed App Bundle or APK**. Keep signing keys outside the repository and review rights to distribute the bundled data and artwork before publishing.

## Profiles and data

- Create or select a player at launch. **Profiles** in the Hall returns to the picker. Each player has a separate roster. The phone uses one active player at a time.
- Profiles are local and passwordless. Anyone with access to the app can select them. Desktop and browser accounts are separate. There is no automatic synchronization.
- The app stores `profiles.json` and `characters/` in Android's private files directory, outside the runtime files replaced by updates. Uninstalling or clearing app data removes them. Automatic Android backup is disabled.
- **Download Markdown** on the sheet uses the Android document picker. Markdown is a readable export and cannot restore an editable character.

## Native integration checks

The bundled startup page requests the runtime's loopback port and temporary credential through Capacitor. The Android plugin installs an HTTP-only cookie before opening the local page. The native bridge stays on the bundled origin. The rules server accepts requests only on loopback with the per-process credential. Only the loopback address is allowed cleartext HTTP.

Before distributing a build, test first launch in airplane mode, switching players, Android Back with an unsaved creator, portrait selection, spellbook search, Markdown export, and reopening a draft after force-stopping the app. The host-side test cannot validate the WebView, Android storage permissions, native libraries or device lifecycle.
