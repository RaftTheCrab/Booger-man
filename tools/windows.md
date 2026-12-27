# Windows

**Pick when:** windows, win32, powershell, pwsh, cmd, batch, `.bat`, `.cmd`, winget, choco, scoop, registry, wsl, `$env:`, "my pc", "windows terminal".
The agent's own shell may be Git Bash (POSIX syntax, `/c/Users/...` paths). This card is for writing and running things the user will run on Windows: PowerShell, cmd, batch, installers.

## Which shell is this?
- PowerShell 7 (`pwsh`) vs Windows PowerShell 5.1 (`powershell`): `$PSVersionTable.PSVersion`. 5.1 lacks `&&`/`||`, ternary, `??`; `curl` and `wget` are aliases for `Invoke-WebRequest` -> use `curl.exe` or `Invoke-RestMethod`.
- cmd (`cmd.exe`): `dir`, `type`, `copy`, `set`, `%VAR%`.
- Git Bash (`bash`), WSL (`wsl -l -v`). Never mix syntax: `$env:X` is PowerShell, `%X%` is cmd, `$X` is bash.

## PowerShell rules
- Env vars: `$env:NAME = "value"` (current process), read `$env:NAME`; persistent user var `[Environment]::SetEnvironmentVariable("NAME","value","User")` (new terminals only).
- Paths with spaces: call operator `& "C:\Program Files\app\app.exe" --flag`; `Start-Process -FilePath ... -ArgumentList @(...)` for detached launches.
- Check native exit code: `$LASTEXITCODE` (not `$?`); `if ($LASTEXITCODE -ne 0) { throw "tool failed ($LASTEXITCODE)" }`. `try/catch` only catches PowerShell errors — add `-ErrorAction Stop` to cmdlets.
- Chain steps: `;` always runs next, `&&` / `||` only in PowerShell 7+; for 5.1 use `if ($LASTEXITCODE -eq 0) { ... }`.
- Output encoding: 5.1 `>` writes UTF-16LE (breaks JSON/config files read elsewhere) -> `Set-Content -Encoding utf8` or `[IO.File]::WriteAllText($path, $text, [Text.UTF8Encoding]::new($false))` (no BOM). PowerShell 7 defaults to UTF-8 no BOM.
- Literal `$`: single-quoted strings `'cost $5'`; double quotes interpolate `$var` and `$(expr)`.
- Native args with special characters: stop-parsing `--%` token, or pass an array to `Start-Process`.
- Scripts blocked by execution policy: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` (user scope, no admin), then `pwsh -File .\script.ps1`.
- Handy: `Get-ChildItem` (`gci`/`ls`), `Get-Content file -Tail 50 -Wait` (tail -f), `Select-String -Pattern 'err' -Path *.log` (grep), `Get-Command name` (where), `Get-Process`, `Stop-Process -Id <pid>`, `Get-NetTCPConnection -LocalPort 3000 -State Listen` (port owner), `Get-ChildItem -Recurse -Filter *.tmp | Remove-Item` (careful: destructive, check first).

## cmd / batch rules
- `cd /d "D:\proj"` to change drive + dir; `set "NAME=value"` (no spaces around `=`); `%VAR%` expands at parse time — use `setlocal EnableDelayedExpansion` + `!VAR!` inside blocks.
- `if errorlevel 1 goto :fail` or `if not "%ERRORLEVEL%"=="0" exit /b 1`; `exit /b %ERRORLEVEL%` from a batch function; `call other.bat` (without `call` control never returns).
- `dir`, `type`, `findstr`, `where`, `robocopy src dst /E` (long paths, mirrors), `xcopy`, `pushd`/`popd`.
- Destructive: `del`, `rd /s /q dir` deletes recursively without recycle bin — never run on a variable path until it's printed and checked.

## Terminals and viewing
- Recommend Windows Terminal (truecolor, Unicode, tabs, sane resizing). Windows 10 1903+ conhost supports VT/ANSI; very old consoles show garbage for escape codes — strip color/use `--no-color`.
- Legacy cmd UTF-8: `chcp 65001` before running UTF-8 tools; in PowerShell set `[Console]::OutputEncoding = [Text.UTF8Encoding]::new()` when output looks garbled.
- When stdout is redirected/piped, color and Unicode box characters can break downstream tools: pass `--no-color`, `--ascii` or let tools auto-detect (Node 18+ handles ANSI only on TTYs).
- Width: Windows Terminal and conhost report `process.stdout.columns`; resize to 80 and 40 cols when testing CLI output.
- Line endings: default CRLF; git `core.autocrlf=true` is common. Prefer `.gitattributes` `* text=auto` plus `*.sh text eol=lf`. CRLF breaks bash shebangs (`bash\r`) and some Linux tools.
- Long paths (> 260 chars): keep project paths short; `LongPathsEnabled` registry or `\\?\C:\...` prefix.

## Dev environment
- Packages: `winget install --id <Id> -e` (prefer per-user), `scoop install <pkg>` (no admin, user dir), `choco install` (admin). System-wide installs need the user's OK.
- Compilers: MSVC via Visual Studio Build Tools (C++ workload) — `cl` only inside a Developer Command Prompt / `vcvars64.bat`; `gcc`/`clang` only if MSYS2/MinGW is installed; `rustup`, `py` launcher / `uv`, `nvm-windows`/`fnm`, `git` (Git for Windows gives Git Bash).
- WSL: `wsl --install -d Ubuntu`, `wsl -l -v` (state + version), `wsl --shutdown` (when a distro hangs); keep Linux projects inside WSL home (`\\wsl$\Ubuntu\home\...`), not `/mnt/c`, and run Linux tools from `wsl -e bash -lc '...'`.
- Docker Desktop needs WSL2 backend; check `docker info` before assuming.
- Git Bash inside Windows: paths like `/c/Users/me/proj`, `winpty` for some interactive tools, no `/usr/bin/env` shebang problems if files are LF.
- Antivirus (Defender) slows big builds in `node_modules`/`target`: mention it, don't add exclusions (needs admin).

## Rules that prevent bugs
- Paths with spaces or `&` break unquoted commands: quote everything, use `--%` / arrays for native tools.
- `%VAR%` in cmd inside `( ... )` blocks is expanded before the block runs — delayed expansion or avoid mutating inside blocks.
- PowerShell `>` corrupts JSON via UTF-16 in 5.1 — always explicit encoding for generated files.
- Registry edits: only with explicit user ask; back up with `reg export`.
- Never run `Remove-Item -Recurse -Force` / `rd /s /q` on a variable path until the resolved path is printed and confirmed inside the project.
- Don't assume Windows has `bash`, `make`, `jq`, `curl`-with-real-curl, `sed`, `grep` — check `Get-Command` / `where` first.

## Gotchas
- "Running scripts is disabled on this system" -> execution policy (user scope `RemoteSigned`), not a code bug.
- `curl` in Windows PowerShell 5.1 is `Invoke-WebRequest` (no `-s`, `-o` means something else) -> `curl.exe`.
- `python` may be the Microsoft Store stub that opens the Store -> `py --version` or install from python.org / `uv`.
- File locked (`Access denied`, `EBUSY`): a running process holds it — stop that process, don't delete around it.
- `git` says "filename too long" -> `git config --system core.longpaths true` (needs admin) or short paths.
- Case-insensitive filesystem: same collision rules as macOS; `.gitignore` entries case-insensitive.
- Store/MSIX-installed tools have sandboxed file access and aliases in `%LOCALAPPDATA%\Microsoft\WindowsApps`.

## Done means
- command ran in the target shell (PowerShell / cmd / Git Bash — name which one), exit code checked, output read
- generated files are UTF-8 without BOM and LF where the project expects it
- report exact commands + results
