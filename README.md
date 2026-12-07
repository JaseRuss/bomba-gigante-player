# Bomba Gigante

A personal video player for [Giant Bomb](https://www.giantbomb.com). It runs in a desktop browser (served by a small
local Python server) and as an Android app (a WebView wrapper around the same web app).

Not affiliated with Giant Bomb. You supply your own API key at runtime; it is stored only on your device.

## Features

- Browse, search and filter by show. The show picker is colour-coded by how recently each show posted.
- Plays free videos (YouTube or JW Player streams) and premium videos when you enter your API key.
- Remembers where you stopped in each video, with a button to jump back to your furthest point.
- Playlists built from title rules, plus **suggested playlists**: numbered series are detected automatically
  (including renamed series) and auto-update as new episodes appear.
- Infinite scroll on the home page, search results and show listings.
- In the Android app, a once-a-day update check against this repo's GitHub releases: a banner appears when a
  newer build is out (Later hides it until next launch, Ignore skips that build), and the APK downloads through
  the phone's browser. Settings → App updates checks on demand.
- A cached index of the whole library, downloaded once and then refreshed with small delta updates.
- Settings: include/exclude audio-only content (hidden by default), choose which shows appear in the picker,
  and which shows' videos appear on the home page.

## Run in a browser

```
pip install -r requirements.txt
python server.py
```

Then open http://localhost:8765 and add your API key with the button in the header.

`curl_cffi` is used because Cloudflare blocks plain HTTP clients. The server also adds the CORS handling the API
lacks, and stores `playlists.json` and `progress.json` next to the script (both ignored by git).

## Android app

The Android project in `android/` bundles the contents of `public/` and makes API calls from a hidden WebView on
giantbomb.com, which is a real Chromium and so passes Cloudflare. Playlists, progress and the library cache live in
the app's own storage.

`build-apk.ps1` builds a debug APK using a JDK 17, Gradle 8.7 and the Android SDK (platform 34, build-tools 34.0.0)
placed under `android-tools/` (`jdk/`, `gradle-8.7/`, `sdk/`). Each build gets an incrementing build number, shown
under the logo in the app. To also copy the APK somewhere (for example a synced folder), put that folder's path in
a file named `apk-output-dir.txt`.

### Builds on GitHub

`.github/workflows/build-apk.yml` builds the APK on every push to `main` that touches `public/` or `android/`
(or when run by hand from the Actions tab) and publishes it as a release, which the in-app updater picks up.
Pull requests are built but not released. The build number continues from the highest one already released.

Android only accepts an update signed with the same key as the installed app, so the workflow needs your PC's
debug keystore in a repository secret named `DEBUG_KEYSTORE_B64`. From PowerShell, with the GitHub CLI:

```
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.android\debug.keystore")) | gh secret set DEBUG_KEYSTORE_B64 -R JaseRuss/bomba-gigante-player
```

Releases fail without it rather than publish an APK that won't install over the existing app.

### Local releases

`build-apk.ps1 -Release` also publishes the APK as a GitHub release tagged `v1.0.<build>` (needs `gh` signed in).
The in-app updater takes the build number from the APK's file name, so releases must carry the
`BombaGigante-build<N>.apk` file the script produces.

## Layout

| Path | What it is |
|---|---|
| `public/app.js` | Browsing, playback, playlists, progress, settings plumbing |
| `public/library.js` | Library index and delta sync, suggestions screen, settings, show picker |
| `public/series.js` | Series detection from titles |
| `public/updater.js` | Android update check against GitHub releases |
| `server.py` | Local server and API proxy for the browser version |
| `android/` | Android wrapper (WebView, API bridge) |
