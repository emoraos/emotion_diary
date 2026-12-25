#!/usr/bin/env bash
set -euo pipefail
CDPATH= cd -- "$(dirname "${BASH_SOURCE[0]}")/.."

fail() { echo "$*" >&2; exit 1; }

node_ready() {
    node scripts/setup.mjs --check-node >/dev/null 2>&1 &&
        npm --version >/dev/null 2>&1
}

# Keep the download and extraction on the same filesystem as the final runtime.
install_node() (
    local package=$1 expected=$2 work url archive actual attempt
    mkdir -p .node
    work=$(mktemp -d "$PWD/.node/install.XXXXXXXX")
    trap 'rm -rf -- "$work"' EXIT
    archive="$work/node.tar.gz"
    url="https://nodejs.org/dist/$version/$package.tar.gz"
    echo "Downloading Node.js $version with npm ..."
    if command -v curl >/dev/null; then
        for attempt in 1 2 3; do
            curl -fL -C - --connect-timeout 15 --speed-limit 1024 --speed-time 45 \
                -o "$archive" "$url" && break
            [[ $attempt != 3 ]] || fail "Download failed. Run setup again."
        done
    elif command -v wget >/dev/null; then
        wget -c -O "$archive" "$url"
    else
        fail "Install curl or wget and run setup again."
    fi
    if command -v sha256sum >/dev/null; then
        actual=$(sha256sum "$archive")
    else
        actual=$(shasum -a 256 "$archive")
    fi
    [[ ${actual%% *} == "$expected" ]] || fail "Node.js checksum mismatch. Download discarded."
    tar -xzf "$archive" -C "$work"
    [[ -x "$work/$package/bin/node" && -x "$work/$package/bin/npm" ]] || fail "Incomplete Node.js archive."
    mv "$work/$package" .node/
)

if ! node_ready; then
    version=v24.24.0
    case "$(uname -s)-$(uname -m)" in
        Linux-x86_64) platform=linux-x64
            digest=dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937 ;;
        Linux-aarch64|Linux-arm64) platform=linux-arm64
            digest=b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8 ;;
        Darwin-x86_64) platform=darwin-x64
            digest=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272 ;;
        Darwin-arm64) platform=darwin-arm64
            digest=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14 ;;
        *) fail "No bundled Node.js for this platform. Install Node.js 24 with npm and rerun setup." ;;
    esac
    package="node-$version-$platform"
    runtime="$PWD/.node/$package"
    if [[ ! -e "$runtime" && ! -L "$runtime" ]]; then
        install_node "$package" "$digest"
    fi
    export PATH="$runtime/bin:$PATH"
    [[ -x "$runtime/bin/node" && -x "$runtime/bin/npm" ]] && node_ready ||
        fail "Cannot run $runtime. Check the local Node.js installation."
fi

# An explicit npm task uses the same runtime without reinstalling dependencies.
if [[ $# -eq 0 ]]; then set -- setup; fi
exec npm run "$@"
