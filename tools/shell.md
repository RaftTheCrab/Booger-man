# Shell (sh / bash / zsh)

**Pick when:** sh, bash, zsh, shell script, `.sh`, `.bash`, shebang, awk, sed, grep, cron, "bash script", "shell script", "fix my script", "one-liner".

## Check tools
`bash --version` · `shellcheck --version` · `shfmt --version` (optional)
Target shell matters: `#!/bin/sh` = POSIX (dash on Debian/Ubuntu, no arrays, no `[[ ]]`); `#!/usr/bin/env bash` = Bash. Match the repo's existing shebangs.

## Shape
- Small script: one `.sh` file, `chmod +x`. Repo has `scripts/` or `bin/` -> put it there.
- 3+ files -> `scripts/` dir with a shared `lib.sh` sourced via `. "$(dirname "$0")/lib.sh"`.
- Over ~50 lines with JSON, dates, HTTP parsing or tests -> write it in Python/Node instead and say why.
- Always start with:

```bash
#!/usr/bin/env bash
set -euo pipefail
```

  POSIX `sh`: use `set -eu` (no `pipefail`) and no bashisms.

## Commands
Check: `bash -n script.sh` · `shellcheck script.sh` (fix every warning or explain it)
Format: `shfmt -i 2 -ci -w script.sh` (if installed)
Trace: `bash -x script.sh` or `set -x` around the suspect part
Run: `./script.sh arg1 arg2` · `bash script.sh`
Docker-isolated test (when host differs): `docker run --rm -v "$PWD":/w -w /w bash:5 ./script.sh`

## Rules that prevent bugs
- Quote every expansion: `"$var"`, `"$@"`, `"${arr[@]}"`. Unquoted = word splitting + globbing.
- `[[ ... ]]` in bash (no word splitting, `=~`, `&&`); `[ ... ]` only in POSIX sh.
- Command substitution: `out=$(cmd)`, not backticks. Arithmetic: `sum=$((a + b))`.
- `local` for every variable inside functions. Variables are global otherwise.
- Use `printf '%s\n' "$x"` instead of `echo` (echo eats `-n`, `-e`, backslashes).
- Read lines: `while IFS= read -r line; do ...; done < "$file"`.
- Arguments: `"$@"` to forward all, `"$1"` with `${1:?missing input file}` for required args; `shift` after reading.
- Check tools: `command -v jq >/dev/null || { echo "need jq" >&2; exit 1; }` (not `which`).
- Temp files: `tmp=$(mktemp -d)` + `trap 'rm -rf "$tmp"' EXIT`. Never a fixed `/tmp/out` name.
- Resolve paths: `script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)`.
- Pipeline failures: `set -o pipefail`; remember `set -e` is ignored inside `if`/`||`/`&&` conditionals and functions called in them. Check critical commands explicitly: `cmd || { echo "cmd failed" >&2; exit 1; }`.
- Never `eval` user input; never build a command string then `bash -c "$str"` with variables. Arrays: `files=(); files+=("$f")`.
- `find` with `-print0 | xargs -0` for paths with spaces; prefer `while ... read -r` loops over `for f in $(ls)`.
- Cleanup on error: `trap` set right after creating the temp dir.

## Patterns
```bash
#!/usr/bin/env bash
set -euo pipefail

usage() { printf 'usage: %s <dir>\n' "${0##*/}" >&2; exit 2; }

main() {
  [[ $# -ge 1 ]] || usage
  local dir=$1
  [[ -d "$dir" ]] || { printf 'not a dir: %s\n' "$dir" >&2; exit 1; }

  local n=0
  while IFS= read -r -d '' f; do
    printf '%s\n' "$f"
    n=$((n + 1))
  done < <(find "$dir" -type f -name '*.log' -print0)
  printf 'found %d\n' "$n"
}

main "$@"
```
```bash
# timed command with a default
timeout="${TIMEOUT:-10}"
if ! curl -fsS --max-time "$timeout" "$url" -o "$tmp/body"; then
  printf 'request failed: %s\n' "$url" >&2
  exit 1
fi
```

## Gotchas
- `set -e` does not fire for a failing command on the left of a pipe (without `pipefail`), inside `&&`/`||`, or inside `$(...)` assigned in some contexts; check exit status explicitly where it matters.
- `((i++))` returns status 1 when `i` was 0 and aborts the script under `set -e`; use `i=$((i + 1))`.
- Word splitting and globbing on unquoted vars; `rm -rf "$dir/"` with an empty dir becomes `rm -rf /` — guard: `[[ -n "$dir" && "$dir" != "/" ]] || exit 1`. Never `rm -rf "$var"` unguarded.
- `cd` failing is ignored without `set -e`; use `cd ... || exit 1`.
- GNU vs BSD flags differ on macOS: `sed -i` needs an arg on macOS (`sed -i ''`), `readlink -f` missing, `date -d` missing, `xargs -r` missing. Portable fixes: `sed -i.bak` then delete backup, `perl -pi -e`, `find ... -exec`, or check `uname`.
- CRLF line endings break the shebang (`/usr/bin/env: 'bash\r': No such file or directory`). Fix: `sed -i 's/\r$//' script.sh` (or `dos2unix`), and set `.gitattributes` `*.sh text eol=lf`.
- On Windows use Git Bash or WSL; paths inside WSL are `/mnt/c/...`. Don't mix `C:\` paths into bash.
- `trap ... EXIT` runs a command string in the current shell; use a function name to keep quoting sane.
- Functions share stdout with data — log to stderr (`>&2`) so callers can capture output.

## Tests
- `shellcheck` warns, `bash -n` parses. Run the script against a temp fixture dir (`mktemp -d`) — both the happy path and one failure path.
- If the repo has `bats` tests, add/extend them; otherwise a short smoke script is fine.

## Done means
- `bash -n script.sh` clean
- `shellcheck script.sh` clean (or every remaining warning explained)
- script ran with real args and produced the expected output + exit code; report command + output
