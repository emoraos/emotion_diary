# Emotion Diary · 心晴

**English** · [简体中文](README.zh-CN.md)

Write a few lines, take a photo, record a voice note or save a video. Mark how you feel, add a reflection and revisit your entries through search, the mood calendar and periodic reviews.

**[Android personal edition · GitHub Releases](https://github.com/emoraos/emotion_diary/releases)**

![Full edition with sample entries, the editor, mood calendar and profile](assets/emotion-diary-preview.jpg)

**Sample emotion analysis**

![An entry summary, emotion timeline, evidence for a selected segment, and emotion intensity scores](assets/emotion-analysis-preview.jpg)

[How to use](#how-to-use) · [Android personal edition](#android-personal-edition) · [Project layout](#project-layout) · [Quick start](#quick-start) · [Docker deployment](#docker-deployment) · [License](#license)

## How to use

1. Create a diary entry, add text or media and choose a mood. Save unfinished entries as drafts.
2. For photos, audio or video, check **Analyze after saving** (保存后分析情绪) to send the attachment for analysis on this save. The box is off by default. You can also start an analysis from the entry later.
3. Add your own reflections, bookmark entries and use the calendar or reviews to explore changes over time.
4. In the full edition, invite friends, share with groups and react to entries. Entries are private by default. You control sharing of your current mood separately from individual entries.

Both editions support **Automatic emotion analysis** (自动情绪分析) in **Profile → Settings → Recording and privacy** (我的 → 设置 → 记录与隐私). When enabled, saving a new or edited media entry sends its attachment to Finnox. This also applies when you publish a draft as an entry. Text-only entries support manual mood labels. Cloud analysis is available for media only.

| | Android personal edition | Full edition |
| --- | --- | --- |
| Getting started | Install the APK | Run the mobile app and the API server |
| Storage | On the phone, including offline entries | JSON files and media on your own server |
| Finnox credentials | Enter your key in the app | Configure your token on the server |
| Invitations, friends and group sharing | Unavailable | Included |

### Android personal edition

Download `emotion_diary-v1.0.0.zip` from [GitHub Releases](https://github.com/emoraos/emotion_diary/releases). Extract the archive and install `emotion_diary-v1.0.0.apk` on your Android device to start writing without an account.

To analyze media, get an API key from the Finnox Open Platform and enter it under **Profile → Settings**. You can keep a diary without a key. Removing the key stops the current connection and future analyses. Previously saved results remain available on your device. Tasks already received by Finnox may still finish.

Entries and analysis results are stored on your phone. Uninstalling the app or clearing its data removes them. Deleting an entry removes its contents, attachment and results from the phone or self-hosted server. The app does not send a deletion request to Finnox. The provider's service terms govern the handling of submitted media.

## Project layout

```text
emotion_diary/
├── README.md                  # English guide
├── README.zh-CN.md            # Simplified Chinese guide
├── LICENSE                    # MIT license
├── THIRD_PARTY_NOTICES        # Third-party licenses
├── .env.example               # Server and storage settings
├── package.json               # Server dependencies and npm commands
├── package-lock.json          # Server dependency lockfile
├── assets/                    # README screenshots
├── mobile/                    # Expo client
│   ├── app.json               # App name, version and platforms
│   ├── app.config.ts          # Full and personal editions
│   ├── assets/                # Icons and images
│   └── src/                   # Entries, calendar, reviews and local storage
├── server/                    # Sessions, entries, attachments and analysis
├── shared/                    # Moods, reviews, sharing and analysis results
├── compose.yaml               # Docker service and volumes
├── scripts/
│   ├── Dockerfile             # Build the API image
│   ├── docker.sh              # Docker on Linux and macOS
│   ├── docker.cmd             # Docker on Windows
│   ├── setup.sh               # Linux and macOS setup
│   ├── setup.cmd              # Windows setup
│   ├── setup.mjs              # Dependency installation and build tool checks
│   ├── start.sh               # Start the API or app on Linux and macOS
│   ├── start.cmd              # Start the API or app on Windows
│   ├── mobile.mjs             # Mobile development launcher
│   └── build-personal.mjs     # Personal APK build
└── data/                      # Created at runtime by the full edition
```

## Quick start

### 1. Set up the environment

Run one command from the project root. You don't need to install Node.js or npm first.

| Platform | Setup command |
| --- | --- |
| Linux or macOS | `bash scripts/setup.sh` |
| Windows | `.\scripts\setup.cmd` |

Setup reuses a compatible Node.js installation with npm. If either tool is missing or incompatible, the script downloads Node.js 24 with npm from the [official Node.js website](https://nodejs.org/en/download), verifies the archive and installs it in the project's `.node/` directory. Your system PATH stays unchanged.

Setup installs server and mobile dependencies from their lockfiles, creates `.env` from [.env.example](.env.example) on first use and checks for Android build tools. Rerunning setup preserves your settings. The mobile app uses Expo SDK 58.

**Android on Linux, macOS or Windows.** Install [JDK 21](https://adoptium.net/temurin/releases/?version=21) and [Android Studio](https://developer.android.com/studio/install). Use SDK Manager to install Android SDK Platform 37, Build Tools 36.0.0, Platform-Tools, Command-line Tools and NDK 27.1.12297006. Create an emulator in Device Manager.

<details>
<summary>Android environment variables by platform</summary>

Use the SDK location shown in SDK Manager if it differs from the default paths below.

**Linux** — With JDK 21 selected on your path, run these commands in the terminal you will use to start the app.

```bash
export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")"
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

**macOS** — If you installed JDK 21 with [Homebrew](https://brew.sh/), use the following paths.

```bash
export JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

**Windows** — Enable `JAVA_HOME` and `Path` in the JDK installer. Reopen PowerShell and run these commands.

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:Path"
```

</details>

**iOS on macOS.** Install [Xcode](https://developer.apple.com/xcode/) and an iOS simulator. Select the installed Xcode version under **Settings → Locations → Command Line Tools**. Android tools are optional for iOS. See the [Expo environment guide](https://docs.expo.dev/get-started/set-up-your-environment/) for platform setup.

### 2. Configure media analysis

For the full edition, get a token from the Finnox Open Platform and enter it in the server's `.env` file.

```dotenv
FINNOX_API_TOKEN=your_finnox_token
```

### 3. Run the full edition

Run one command from the project root. To launch the app, start your emulator or simulator first. The mobile commands also start the API.

| Target | Command |
| --- | --- |
| API only on Linux or macOS | `bash scripts/start.sh` |
| API only on Windows | `.\scripts\start.cmd` |
| Android on Linux or macOS | `bash scripts/start.sh android` |
| Android on Windows | `.\scripts\start.cmd android` |
| iOS on macOS | `bash scripts/start.sh ios` |

The API listens on `http://127.0.0.1:5173` by default. Press `Ctrl+C` to stop it. The first mobile launch builds and installs the app. Entries and attachments are stored under `data/`.

<details>
<summary>Build the personal Android APK</summary>

On Linux or macOS, configure the Android tools above and install OpenSSL and `unzip`. For the first build, generate a signing key under `~/.config/emotion_diary/` and build the APK.

```bash
(
  set -eu
  umask 077
  keys="$HOME/.config/emotion_diary"
  mkdir -p "$HOME/.config"
  mkdir "$keys"
  openssl rand -hex 32 > "$keys/personal.password"
  export DIARY_PASS="$(cat "$keys/personal.password")"
  keytool -genkeypair -alias personal -storetype PKCS12 \
    -keystore "$keys/personal.p12" -storepass:env DIARY_PASS \
    -keypass:env DIARY_PASS -keyalg RSA -keysize 3072 \
    -validity 10000 -dname "CN=Emotion Diary Personal"
)
bash scripts/setup.sh build:personal
```

The APK is written to `release/emotion_diary-v1.0.0.apk`. For later builds, reuse the signing files and run `bash scripts/setup.sh build:personal`. See [Android app signing](https://developer.android.com/studio/publish/app-signing).

</details>

## Docker deployment

Docker runs the API for the full edition. Run the Android or iOS client locally as described above. The personal Android APK runs independently. Install and start Docker with [Docker Compose](https://docs.docker.com/compose/install/), then run these commands from the project root.

| Platform | Initialize | Build and start | Stop |
| --- | --- | --- | --- |
| Linux or macOS | `bash scripts/docker.sh init` | `bash scripts/docker.sh` | `bash scripts/docker.sh down` |
| Windows | `.\scripts\docker.cmd init` | `.\scripts\docker.cmd` | `.\scripts\docker.cmd down` |

On first use, run the initialization command to create `.env` from `.env.example`. Set `FINNOX_API_TOKEN` before starting the service. Run the start command again after changing the configuration.

Check the [API status](http://127.0.0.1:5173/api/health). Set `EXPO_PUBLIC_API_URL` in the root `.env` file before running the mobile launch command above. The client will use the API in Docker.

- Android emulator — `http://10.0.2.2:5173`
- iOS simulator — `http://127.0.0.1:5173`

Entries and attachments persist in Docker volumes after shutdown. These volumes are separate from local development data.

## License

Distributed under the [MIT License](LICENSE). Third-party code, icons and dependencies retain their own licenses, listed in [third-party notices](THIRD_PARTY_NOTICES). Finnox manages API access, pricing and service terms.
