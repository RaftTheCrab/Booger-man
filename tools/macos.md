# macOS

**Pick when:** mac, macos, osx, darwin, homebrew, brew, zsh on mac, launchd, launchctl, `defaults write`, apple silicon, m1/m2/m3/m4, "my mac", Finder, quarantine, xattr, codesign (non-iOS).

## Identify the box first
`sw_vers` (macOS version) · `uname -m` (`arm64` Apple Silicon vs `x86_64` Intel) · `echo "$SHELL"` (zsh default) · `xcode-select -p` (Command Line Tools installed?) · `brew --version`
Terminal shells: zsh is default; `/bin/bash` is **bash 3.2** (ancient — no associative arrays, no `mapfile`). Scripts with `#!/bin/bash` run 3.2; install bash 5 with `brew install bash` if needed.

## Homebrew
- Path: `/opt/homebrew` on Apple Silicon, `/usr/local` on Intel. If `brew` is "not found": `eval "$(/opt/homebrew/bin/brew shellenv)"` and add that line to `~/.zprofile`.
- `brew install <pkg>` · `brew search` · `brew info` · `brew upgrade <pkg>` (ask before mass upgrades) · `brew services start <svc>` (background services, e.g. postgresql@16) · `brew services list`.
- GNU tools when a script expects Linux flags: `brew install coreutils gnu-sed grep findutils` -> `gsed`, `gdate`, `gfind`, `gxargs` (or add `gnubin` to PATH).
- Never `sudo brew` and never `sudo npm install -g` (writes into Homebrew dirs / permission mess); use nvm/fnm, uv, project-local installs.
- Xcode Command Line Tools (clang, make, git, python3 shim): `xcode-select --install` — needed before most native builds. Full Xcode is separate (for Swift/iOS).

## BSD vs GNU command differences (top bugs)
- `sed -i` needs a backup suffix: `sed -i '' 's/a/b/' file` (or `gsed -i 's/a/b/' file`).
- `date -d` does not exist: `date -v+1d '+%F'` on macOS, `gdate -d 'tomorrow' +%F` with coreutils.
- `readlink -f` missing: `cd "$(dirname "$0")" && pwd`; `realpath` exists on newer macOS.
- `xargs -r` missing (macOS xargs always runs); `find -printf` missing; `stat -f '%z' file` instead of `stat -c %s`.
- `tar` is bsdtar: `--exclude` works, some GNU flags don't; `brew install gnu-tar` for `gtar`.
- `sort -V`, `grep -P` (no PCRE) missing -> `ggrep -P` or `rg`.

## Files, processes, services
- `chmod +x`, `chown user:group` (staff group: `user:staff`), `chflags` unusual; `ls -la@` shows extended attributes.
- Quarantine ("app is damaged" / cannot be opened): `xattr -dr com.apple.quarantine /path/App.app` (only for software the user trusts); check `xattr -l file`.
- Gatekeeper: `spctl --status`; signing check `codesign -dv --verbose=4 App.app`, verify `codesign --verify --deep --strict App.app`. Never disable SIP (`csrutil disable`) — requires recovery mode and weakens the machine; refuse as a fix.
- Processes: `ps aux | grep name`, `pgrep -fl`, `kill <pid>`, `lsof -i :3000` (port in use), `top -o mem -n 10`.
- Services: launchd plists in `~/Library/LaunchAgents/` (user) and `/Library/LaunchDaemons/` (system, root). `launchctl list | grep name`, `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/x.plist`, `launchctl bootout gui/$(id -u)/label`, `launchctl kickstart -k gui/$(id -u)/label`. Check `StandardErrorPath` log when it fails. Linux `systemd` commands do not exist here.
- Logs: `log show --last 5m --predicate 'process == "app"'` · `log stream --level debug --predicate ...`.
- Clipboard/files: `pbcopy < file`, `pbpaste > file`, `open .` (Finder), `open -a "Visual Studio Code" .`, `open https://url`.
- Network: `ifconfig` (not `ip a`), `networksetup -getinfo Wi-Fi`, `scutil --dns | head`, `nc -zv host 443`, `curl -sv`.

## Terminal viewing on macOS
- Terminal.app: 256 colors, no truecolor; iTerm2, WezTerm, Kitty, Ghostty, Alacritty, VS Code terminal: truecolor (`COLORTERM=truecolor`).
- Check env: `echo "$TERM $COLORTERM"`, `tput cols`, `locale` (expect UTF-8).
- Pagers: `cmd | less -R`; `PAGER` env respected. `NO_COLOR=1` drops color.
- Keep output narrow: Terminal.app default is 80 cols — wrapping matters (see `tools/terminal.md`).

## Rules that prevent bugs
- APFS is case-insensitive by default: two files differing only by case collide; git case-only renames need `git mv -f old.txt tmp && git mv -f tmp new.txt` (two steps) or `git mv -f Old.txt old.txt` fails on some setups — verify with `git status`.
- `.DS_Store` and `._*` resource forks pollute git: add to `.gitignore`.
- Scripts: target bash 3.2 or use `#!/usr/bin/env bash` with `brew install bash`; avoid GNU-only flags (see above) or install coreutils and use `g*` names.
- `brew install` inside a project should be asked first if it changes the machine; project-local deps stay in the repo.
- Docker: Docker Desktop or `colima start` (lightweight). Check `docker info` before assuming the daemon runs.
- Long builds in a case-insensitive dir: clear `derivedData`/`.next`/`node_modules` caches when a rename seems ignored.
- `sudo` on macOS can create root-owned files in caches; fix ownership with `chown -R $(whoami) dir` instead of running everything as root.

## Gotchas
- Apple Silicon: tools and Docker images default to arm64. `--platform linux/amd64` for amd64-only images; native modules need arm64 builds (`arch -arm64` prefix when a shell is running under Rosetta).
- "xcrun: error: invalid active developer path" after an OS update -> `xcode-select --install` again.
- Homebrew "not found" after installing on Apple Silicon -> PATH (`/opt/homebrew/bin`) not set in the current shell.
- `Operation not permitted` touching `~/Documents`, `~/Desktop`, `~/Downloads` from a terminal/app -> macOS TCC privacy; grant Full Disk Access in System Settings if the user wants, otherwise work in a project dir.
- `dyld: Library not loaded` / wrong arch -> rebuild the binary on this machine; `file` shows the arch.
- Environment variables set in `~/.bashrc` are never read by zsh — use `~/.zshrc` / `~/.zprofile`.

## Done means
- command ran, real exit status and output read
- for services: launchd/brew service running + endpoint checked
- scripts tested with the actual `/bin/bash` (3.2) if they claim macOS compatibility
