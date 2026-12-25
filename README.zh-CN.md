# 心晴 · Emotion Diary

[English](README.md) · **简体中文**

心晴是一款用来记录日常、回看心情变化的手机日记。可以写几句话，也可以留下一张照片、一段录音或视频。每篇日记都可以标记心情、补充自己的感受，之后通过搜索、心情日历和阶段回顾找回这些记录。

**[Android 个人体验版 · GitHub Releases](https://github.com/emoraos/emotion_diary/releases)**

![完整版界面预览：日记、写作、心情日历和个人页（示例记录）](assets/emotion-diary-preview.jpg)

**情绪分析结果示例**

![《一段下班后的倾诉》的分析概览、情绪变化、片段依据和情绪细节](assets/emotion-analysis-preview.jpg)

[使用说明](#使用说明) · [目录结构](#目录结构) · [快速开始](#快速开始) · [Docker 部署](#docker-部署) · [许可证](#许可证)

## 使用说明

1. 新建日记，写下文字，或添加照片、录音和视频，选择当下的心情并保存。未完成的内容可以先存为草稿。
2. 添加照片、音频或视频后，可勾选「保存后分析情绪」。默认不勾选，保存后也可在日记详情中手动发起「情绪云分析」、补充感受或收藏记录。
3. 通过搜索、心情日历和阶段回顾，查看以往的日记与心情变化。
4. 完整版支持邀请好友、分组分享和互动，日记默认仅自己可见。当前心情共享与单篇日记分享分别设置。
5. 当前版本仅支持对含视频/音频/图片的日记进行分析，暂不支持纯文本内容分析。

| | Android 个人体验版 | 完整源码 |
| --- | --- | --- |
| 使用方式 | 安装 APK | 运行移动端和自建 API |
| 数据保存 | 保存在手机本机，可离线记录 | 保存在自建服务的 JSON 文件和媒体目录 |
| Finnox 媒体分析 | 在应用内填写密钥 | 在服务端配置密钥 |
| 邀请、好友、分组分享和互动 | 不包含 | 支持 |


### Android 个人体验版

从 [GitHub Releases](https://github.com/emoraos/emotion_diary/releases) 下载 `emotion_diary-v1.0.0.zip`，解压后在安卓设备上安装 `emotion_diary-v1.0.0.apk`。打开「心晴·个人版」即可写日记，无需注册。

从 Finnox 开放平台获取 API Key，在「我的 → 设置」中填写后即可启用「情绪云分析」。个人版将日记和分析结果保存在本机。卸载应用或清除数据会删除这些记录。

两个版本都可以在「我的 → 设置 → 记录与隐私」开启「自动情绪分析」。开启后，每次新建、修改并保存媒体日记或将草稿保存为日记时，都会自动发送附件，无需逐篇勾选。关闭后，单篇勾选只对本次保存生效。

个人版移除密钥后停止当前连接和后续分析，已有记录保留。已送达的云端任务不会因此撤销。

删除日记会删除当前手机或自建服务中的日记、分析结果与附件，不会向 Finnox 发送云端删除请求。云端数据处理以Finnox开放平台API服务说明为准。

## 目录结构

```text
emotion_diary/
├── README.md                  # 英文说明
├── README.zh-CN.md            # 简体中文说明
├── LICENSE                    # MIT 许可证
├── THIRD_PARTY_NOTICES         # 第三方声明
├── .env.example               # API 与本地存储配置模板
├── package.json               # 服务端依赖与运行命令
├── package-lock.json          # 服务端依赖锁定
├── assets/                    # README 界面展示图
├── mobile/                    # Expo 手机客户端
│   ├── app.json               # 应用名称、版本和平台配置
│   ├── app.config.ts          # 完整版与个人版配置
│   ├── assets/                # 图标与图片
│   └── src/                   # 日记、日历、回顾与本机存储
├── server/                    # 会话、日记、附件、好友与分析服务
├── shared/                    # 心情、回顾、分享范围与分析结果处理
├── compose.yaml               # Docker 服务与数据卷
├── scripts/
│   ├── Dockerfile             # 构建 API 镜像
│   ├── docker.sh              # Linux 和 macOS 容器部署
│   ├── docker.cmd             # Windows 容器部署
│   ├── setup.sh               # Linux 和 macOS 一键配置
│   ├── setup.cmd              # Windows 一键配置
│   ├── setup.mjs              # 依赖安装与构建环境检查
│   ├── start.sh               # Linux 和 macOS 启动服务
│   ├── start.cmd              # Windows 启动服务
│   ├── mobile.mjs             # 移动端启动工具
│   └── build-personal.mjs     # 个人版 APK 打包工具
└── data/                      # 完整版运行时数据，自动创建
```

## 快速开始

### 1. 一键配置环境

在项目根目录执行对应系统的命令，无需预装 Node.js 或 npm。

| 系统 | 配置命令 |
| --- | --- |
| Linux、macOS | `bash scripts/setup.sh` |
| Windows | `.\scripts\setup.cmd` |

脚本会优先复用兼容的 Node.js 和 npm。缺少工具或版本不符时，脚本会从 [Node.js 官网](https://nodejs.org/zh-cn/download) 下载含 npm 的 Node.js 24，校验后安装到项目的 `.node/` 目录，不修改系统环境变量。

脚本会按锁文件安装服务端和移动端依赖，首次运行时将 [.env.example](.env.example) 复制为 `.env`，并检查 Android 构建工具。重复运行会保留已有配置。移动端使用 Expo SDK 58。

**Android（Linux、macOS、Windows）**　安装 [JDK 21](https://adoptium.net/temurin/releases/?version=21) 和 [Android Studio](https://developer.android.com/studio/install)。在 SDK Manager 中安装 Android SDK Platform 37、Build Tools 36.0.0、Platform-Tools、Command-line Tools 和 NDK 27.1.12297006，在 Device Manager 中创建 Android 模拟器。

<details>
<summary>按系统设置 Android 环境变量</summary>

以下示例使用 Android Studio 默认的 SDK 路径。自定义安装时请填写 SDK Manager 显示的路径。

**Linux**　在已配置 JDK 21 的终端中执行。

```bash
export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")"
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

**macOS**　使用 [Homebrew](https://brew.sh/zh-cn/) 安装 JDK 21 时，可用以下路径。

```bash
export JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

**Windows**　安装 JDK 时启用添加到 `Path` 和设置 `JAVA_HOME`，重新打开 PowerShell 后执行。

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:Path"
```

</details>

**iOS（macOS）**　安装 [Xcode](https://developer.apple.com/xcode/) 和 iOS 模拟器，并在「Settings → Locations → Command Line Tools」中选择当前 Xcode。仅开发 iOS 时无需安装 Android 工具。各系统的原生环境配置可参考 [Expo 开发环境指南](https://docs.expo.dev/get-started/set-up-your-environment/)。

### 2. 配置 API

在 Finnox 开放平台开通账号并获取 Token，将令牌填入完整版服务端的 `.env`。

```dotenv
FINNOX_API_TOKEN=你的_Finnox_Token
```

配置密钥后即可按篇分析或开启「自动情绪分析」。

### 3. 启动

在项目根目录选择一条命令。启动客户端时，请先打开模拟器，脚本会同时启动 API。

| 目标平台 | 启动命令 |
| --- | --- |
| 仅启动 API（Linux、macOS） | `bash scripts/start.sh` |
| 仅启动 API（Windows） | `.\scripts\start.cmd` |
| Android（Linux、macOS） | `bash scripts/start.sh android` |
| Android（Windows） | `.\scripts\start.cmd android` |
| iOS（macOS） | `bash scripts/start.sh ios` |

本机 API 默认监听 `http://127.0.0.1:5173`。按 `Ctrl+C` 停止服务。首次启动客户端会编译并安装应用。完整版的日记和附件保存在项目下的 `data/` 目录。

<details>
<summary>导出 Android 个人体验版</summary>

在 macOS 或 Linux 上完成上述环境配置并安装 OpenSSL 和 `unzip` 后，首次打包在项目目录执行以下命令，生成签名密钥并导出 APK。签名文件保存在用户目录的 `.config/emotion_diary/`。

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

构建完成后，在 `release/` 中取得 `emotion_diary-v1.0.0.apk`。后续构建沿用原签名文件，直接执行 `bash scripts/setup.sh build:personal`。签名机制见 [Android 应用签名说明](https://developer.android.com/studio/publish/app-signing)。

</details>

## Docker 部署

Docker 运行完整版的 API。Android 和 iOS 客户端仍按上面的步骤在本机运行，个人体验版 APK 可独立使用。安装并启动带有 [Docker Compose](https://docs.docker.com/compose/install/) 的 Docker，在项目根目录执行以下命令。

| 系统 | 初始化配置 | 构建并启动 | 停止 |
| --- | --- | --- | --- |
| Linux、macOS | `bash scripts/docker.sh init` | `bash scripts/docker.sh` | `bash scripts/docker.sh down` |
| Windows | `.\scripts\docker.cmd init` | `.\scripts\docker.cmd` | `.\scripts\docker.cmd down` |

首次部署时，先执行初始化命令，从 `.env.example` 创建 `.env`，填入 `FINNOX_API_TOKEN` 后再启动。修改配置后，再次执行启动命令即可。

启动后可查看 [API 运行状态](http://127.0.0.1:5173/api/health)。在项目根目录的 `.env` 中设置 `EXPO_PUBLIC_API_URL` 后，再运行上面的客户端启动命令，客户端会直接连接容器中的 API。

- Android 模拟器使用 `http://10.0.2.2:5173`。
- iOS 模拟器使用 `http://127.0.0.1:5173`。

日记和附件保存在独立的 Docker 数据卷中，与本机直接运行时的数据分开。停止服务后数据会保留。

## 许可证

本项目采用 [MIT License](LICENSE)。第三方代码、图标和依赖保留各自的许可，见 [第三方声明](THIRD_PARTY_NOTICES)。Finnox API 的账号权限、计费与服务条款由服务提供方管理。
