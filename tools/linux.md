# Linux

**Pick when:** linux, ubuntu, debian, fedora, rhel, rocky, arch, alpine, apt, dnf, pacman, systemd, systemctl, journalctl, "my server", "linux box", wsl (shell side).

## Identify the box first
`uname -a` · `cat /etc/os-release` (ID, VERSION_ID) · `echo "$SHELL"` · `id` (user, groups) · `df -h` (disk full is a classic "everything broke")
Package manager by distro: Debian/Ubuntu `apt`, Fedora/RHEL/Rocky `dnf`, Arch `pacman`, openSUSE `zypper`, Alpine `apk`. Never paste a command from another distro.

## Packages and tools
- Debian/Ubuntu: `sudo apt update && sudo apt install -y <pkg>` · search `apt search` · `apt-cache policy <pkg>`
- Fedora/RHEL: `sudo dnf install -y <pkg>` · `dnf search` · `dnf provides '*/bin/tool'`
- Arch: `sudo pacman -S --needed <pkg>` · search `pacman -Ss`
- Missing build tools on Debian/Ubuntu: `sudo apt install -y build-essential pkg-config` (plus `python3-dev`, `libssl-dev` when a native module asks).
- `sudo` is for system packages/services only and needs the user's OK for system-wide installs. Prefer user-level installs: `~/.local/bin` on PATH, `uv tool install`, `cargo install`, `npm` project-local, `pipx`.
- `sudo` resets env by default (`env_reset`): pass vars inline `sudo VAR=value cmd` or edit config with `sudoedit`.

## Files, permissions, processes
- Permissions: `chmod +x script.sh`, `chmod 755` (dirs/scripts), `644` (files), `600` (private keys/tokens). `chown user:group`. `umask` default 022.
- Find: `find . -name '*.log' -mtime +7` · `rg pattern` · `du -sh * | sort -h` (what is eating disk) · `df -i` (inodes).
- Processes: `ps aux --sort=-%mem | head` · `pgrep -af name` · `kill <pid>` (TERM), `kill -9` only if TERM ignored · `pkill -f 'pattern'` kills anything matching — make the pattern exact so it cannot match your own shell · `nice`/`renice`, `nohup cmd &`, `timeout 30 cmd`.
- Ports: `ss -tulpn` (needs sudo to see other users' processes) · `ss -tlnp | grep :3000` · `lsof -i :3000`.
- Network: `ip a` · `ip r` · `dig +short host` · `nc -zv host 443` · `curl -sv https://host/`.
- Archives: `tar -czf out.tar.gz dir/` · `tar -xzf out.tar.gz` · `unzip file.zip -d dir/`.

## systemd (services on servers)
`systemctl status <svc>` · `sudo systemctl restart <svc>` · `sudo systemctl daemon-reload` (after editing a unit) · `systemctl --user status <svc>` (user units, no sudo)
Logs: `journalctl -u <svc> -n 200 --no-pager` · follow `journalctl -u <svc> -f` · since boot `-b` · errors `-p err -b`
Units live in `/etc/systemd/system/<svc>.service`; after editing: daemon-reload then restart, then check status (not just "started").
Cron: `crontab -l`, `crontab -e`; logs in `journalctl -u cron` or `/var/log/syslog`.

## Terminal viewing on Linux
- Check terminal: `echo "$TERM $COLORTERM"` (`xterm-256color`, `COLORTERM=truecolor`), size `tput cols` / `stty size`.
- Piped or dumb terminal (`TERM=dumb`, `NO_COLOR=1`): tools must drop color and spinners; pipe to `cat` to test.
- UTF-8 locale: `locale` should show `UTF-8`; if not, `export LANG=C.UTF-8` (Debian/Ubuntu) or `en_US.UTF-8`.
- Long output: `cmd | less -R` (`-R` keeps color, `q` quits, `/` searches), `cmd | head -n 40`, `cmd 2>&1 | tee log.txt`.
- Headless server (SSH/container): no browser, no clipboard, no GUI — verify with curl, tests and logs; say so instead of trying to open an app.
- `--help` / `man <cmd>` first; commands differ between coreutils versions.

## Rules that prevent bugs
- Guard destructive path vars: `[[ -n "$dir" && "$dir" != "/" ]] || exit 1` before `rm -rf "$dir"`. Never `sudo rm -rf` a variable path.
- Quote paths; spaces and newlines are legal in Linux filenames; use `--` before operands starting with `-`.
- `&&` between dependent steps; `set -euo pipefail` in scripts.
- Temp files: `mktemp -d`, never a fixed `/tmp/name` (symlink attacks and collisions).
- `/tmp` may be wiped; persistent app data goes in `~/.local/share/<app>` (XDG), config in `~/.config/<app>`, cache in `~/.cache/<app>`.
- Don't edit `/etc` or systemd units without the user's ask; don't disable firewalls or SELinux.
- Line endings LF; files from Windows with CRLF break shebangs (`sed -i 's/\r$//' f` or `dos2unix`).
- WSL: distro files live under `/mnt/c/...` (slow, permission quirks); keep Linux projects in the distro's home `~/`.

## Gotchas
- `sudo npm install -g` / `sudo pip install` breaks user environments: use a project venv, `uv`, `nvm`/`fnm`, or `~/.local/bin`.
- "command not found" right after install -> `~/.local/bin` or `~/.cargo/bin` not on PATH (`export PATH="$HOME/.local/bin:$PATH"` in `~/.profile`/`~/.bashrc`).
- Permission denied on a port < 1024: use a high port + reverse proxy, don't run the dev server as root.
- `Exec format error` when running a binary built for another arch (arm64 vs x86_64): `uname -m` vs `file binary`.
- glibc vs musl: binaries built on Alpine often fail on Ubuntu and vice versa — rebuild in the target environment.
- `EADDRINUSE`: `ss -tlnp | grep :3000` -> stop the process you started, or use another port.
- Snap-installed tools run confined and cannot read hidden dirs (`/home/user/.config` may work, `/tmp` private) — prefer apt/official installs for dev tools.

## Done means
- the command ran and its real exit status + output were read (not assumed)
- for services: `systemctl status` active and the endpoint/log checked after restart
- system-wide changes were limited to what was asked; report exact commands
