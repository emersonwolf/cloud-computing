#!/usr/bin/env bash
set -euo pipefail

echo ">>> Checking OS..."
if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This script is for macOS only."; exit 1
fi

# Helper: add a line to shell RC if not present
add_to_shell_rc () {
  local LINE="$1"
  local RCFILE="$HOME/.zshrc"
  [[ -n "${SHELL:-}" && "${SHELL##*/}" == "bash" ]] && RCFILE="$HOME/.bashrc"
  grep -qsF "$LINE" "$RCFILE" || echo "$LINE" >> "$RCFILE"
}

echo ">>> Ensure Xcode Command Line Tools..."
if ! xcode-select -p >/dev/null 2>&1; then
  echo "Installing Command Line Tools (a GUI prompt will appear)..."
  xcode-select --install || true
  echo "If CLT was just installed, re-run this script after it finishes."
fi

echo ">>> Installing Homebrew if missing..."
if ! command -v brew >/dev/null 2>&1; then
  NONINTERACTIVE=1 /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  # Add brew to PATH for current and future shells
  if [[ -d "/opt/homebrew/bin" ]]; then
    eval "$(/opt/homebrew/bin/brew shellenv)"
    add_to_shell_rc 'eval "$(/opt/homebrew/bin/brew shellenv)"'
  elif [[ -d "/usr/local/bin" ]]; then
    eval "$(/usr/local/bin/brew shellenv)"
    add_to_shell_rc 'eval "$(/usr/local/bin/brew shellenv)"'
  fi
else
  # Load brew env in non-login shells
  if [[ -d "/opt/homebrew/bin" ]]; then
    eval "$(/opt/homebrew/bin/brew shellenv)"
  elif [[ -d "/usr/local/bin" ]]; then
    eval "$(/usr/local/bin/brew shellenv)"
  fi
fi

echo ">>> Brew update..."
brew update

echo ">>> Installing system packages (Python, MySQL, Redis)..."
brew install python mysql redis

echo ">>> Starting background services..."
brew services start mysql
brew services start redis

# NodeJS: respect your existing nvm setup
if command -v node >/dev/null 2>&1; then
  echo ">>> NodeJS detected (version: $(node -v)). Skipping Node installation."
else
  if [[ -f "$HOME/.nvm/nvm.sh" ]]; then
    echo ">>> Installing Node 24 via your existing nvm..."
    # shellcheck source=/dev/null
    . "$HOME/.nvm/nvm.sh"
    nvm install 24
    nvm alias default 24
  else
    echo ">>> nvm not detected; installing Node via Homebrew (you can switch later to nvm if desired)..."
    brew install node
  fi
fi

echo ">>> Upgrading pip and installing Python packages system-wide..."
PYTHON_BIN="$(command -v python3)"
PIP_BIN="$PYTHON_BIN -m pip"

# Upgrade pip itself
$PIP_BIN install --upgrade pip

# Allow system-wide site-packages for Python 3.12+ (pip’s safety gate)
PY_VER=$($PYTHON_BIN - <<'PY'
import sys
print(f"{sys.version_info.major}.{sys.version_info.minor}")
PY
)

# Decide whether to pass --break-system-packages
PIP_FLAGS=""
MAJOR=${PY_VER%%.*}
MINOR=${PY_VER#*.}
if [[ "$MAJOR" -ge 3 && "$MINOR" -ge 12 ]]; then
  PIP_FLAGS="--break-system-packages"
fi

# mysqlclient needs MySQL headers; brew mysql provides mysql_config
# python3-redis -> pip package 'redis'
echo ">>> Installing: numpy pandas redis mysqlclient"
$PIP_BIN install $PIP_FLAGS numpy pandas redis mysqlclient

echo ">>> Verification:"
echo "Node:   $(command -v node || true)  $(node -v || true)"
echo "Python: $($PYTHON_BIN -V)"
echo "Pip:    $($PIP_BIN -V)"
echo "MySQL:  $(mysql --version)"
echo "Redis:  $(redis-server --version | awk '{print $3}')"

cat <<'EOF'

>>> Next steps / tips:
• MySQL is running under launchd. Secure it (optional):  mysql_secure_installation
• Connect to MySQL:  mysql -u root
• Test Redis:        redis-cli PING   (expect: PONG)
• Stop services:     brew services stop mysql && brew services stop redis
• Start services:    brew services start mysql && brew services start redis

All set ✅
EOF
