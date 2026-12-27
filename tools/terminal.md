# Terminal output (any OS: Linux, macOS, Windows)

**Pick when:** terminal, tui, ansi, color output, pretty print, progress bar, spinner, cli output, "terminal look", "terminal viewing", "too wide", "line wrap", "garbled", "weird characters", "no color", "cli display", "print table", "help text".

This card is about what a program prints to a terminal so it looks right on Linux, macOS and Windows (Windows Terminal, PowerShell, cmd, Git Bash, WSL), narrow panes, piped output and dumb terminals.

## Detect capabilities, never assume
| Signal | How | What to do |
|---|---|---|
| TTY | `process.stdout.isTTY` / `[ -t 1 ]` | no color, no spinner, no cursor tricks when piped |
| `NO_COLOR` | set and non-empty | plain text only (user choice, always wins) |
| `FORCE_COLOR` / `CLICOLOR_FORCE` | set, not `0` | color even when piped (still no cursor animations) |
| `TERM=dumb` | env | plain text, no escape codes |
| Truecolor | `COLORTERM=truecolor` or `24bit` | RGB `\x1b[38;2;r;g;bm` allowed, else 256 (`TERM` has `256color`), else 16 colors |
| Width | `process.stdout.columns` / `tput cols` / `stty size`; 0/undefined when piped -> 80 | wrap prose at `min(width, 100)`, never hardcode 80 |
| Unicode | UTF-8 locale; Windows TTY is fine via WriteConsole, but piped legacy cmd is not | box drawing `│ ─ ▌` only when safe, ASCII `| - #` fallback (`--ascii`) |
| Rows | `process.stdout.rows` | pager / progress fit; 0 when piped |
| CI | `CI=true` | no spinner animation, no interactive prompts |

## Color rules
- 16 basic ANSI colors first (`31`, `32`, `33`, `34`, `36`, `1` bold, `2` dim): every terminal on every OS supports them. Add 256/truecolor only when advertised.
- Body text stays default foreground so it works on light AND dark themes. Color only accents: headings, paths, errors. Never light-yellow/light-gray as the only text color (invisible on white).
- Contrast 4.5:1 against both black and white backgrounds for anything you color. Test by piping through `NO_COLOR=1` too.
- Never encode meaning in color alone: `error:`, `ok`, `warn:`, symbols + words.
- Always reset: `\x1b[0m` after every styled span; never leave a terminal colored red after exit/crash.

## Layout rules
- Prose: wrap at `min(cols, 100)`; body lines 60-100 chars. Reserve `cols - 1` to avoid the auto-wrap double newline.
- Code blocks, diffs, paths: do not re-wrap (breaks copy/paste); if a line is longer than the terminal, let the terminal wrap or elide the middle (`C:\Users\...\file.txt`, `abcdef12...90ef`) — never truncate the end of a path/hash silently.
- Tables: compute widths from content. If the table exceeds terminal width -> shrink the flexible column with wrapping, then fall back to stacked `key: value` rows at narrow widths (< 60 cols). Right-align numbers, tabular digits.
- Boxes/bars: draw to exact width; Unicode box drawing when safe (`┌─┐│└┘`), ASCII (`+ - |`) otherwise. No box borders at all when width < 40.
- Headers: one focal element per screen. A single styled title line + rule beats decoration everywhere.
- Line endings: emit `\n` only (Windows consoles handle it; `\r\n` in generated files breaks Unix tools).

## Streams, status and exit codes
- stdout = the data/result (pipeable, `--json` switches to machine output); stderr = progress, warnings, errors. Never print the spinner to stdout.
- Exit codes: `0` ok, `1` runtime failure, `2` usage error (bad flags). Scripts and CI read these — keep them honest.
- Spinners/progress only when `isTTY` and not CI; clear the line before exiting (`\r\x1b[K`) including on error and Ctrl-C. Non-TTY: print one summary line instead.
- Pager: never auto-page when piped; in a TTY only when output is taller than the screen and the user hasn't passed `--no-pager` / set `PAGER=cat`. Respect `$PAGER` if set. Simpler and cross-platform: print directly and let scrollback work; mention `| less -R` in help.
- Flags every CLI should have: `--no-color`, `--ascii`, `--width N` (for tests and odd terminals), `--json` for data, `--quiet`.
- Ctrl-C: restore cursor (`\x1b[?25h`), show cursor again, exit 130.

## Node quick recipe (no dependencies)
```js
const noColor = "NO_COLOR" in process.env && process.env.NO_COLOR !== "";
const force = process.env.FORCE_COLOR && process.env.FORCE_COLOR !== "0";
const tty = Boolean(process.stdout.isTTY);
const color = force || (!noColor && tty && process.env.TERM !== "dumb");
const cols = Number(process.env.COLUMNS) || process.stdout.columns || 80;
const width = Math.max(40, Math.min(cols, 100));

const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const bold = (s) => paint("1", s);
const dim = (s) => paint("2", s);
const err = (s) => (color ? `\x1b[31m${s}\x1b[0m` : s);
```
Windows note: Node 18+ enables ANSI on Windows TTYs automatically; when piped on legacy cmd, escape codes become garbage — the `tty` check and `--no-color`/`--ascii` flags prevent that.

## Reference implementation in this repo
`node bin/boogerman.mjs show rust` renders a card with the rules above (TTY/`NO_COLOR`/`FORCE_COLOR` detection, width wrap, code blocks unwrapped, Unicode header plaque + ASCII fallback, `--no-color --ascii --width N`). `node bin/boogerman.mjs doctor` prints what the current terminal supports.

## Check before shipping
- Run at width 40, 80, 120 (`--width` or resize): no overflow, no clipped columns, no awkward wrap of paths/hashes.
- `NO_COLOR=1`, `TERM=dumb`, piped (`| cat`), and on Windows PowerShell + cmd + Windows Terminal if available.
- Read the output on a light theme and a dark theme (or check colors are default-fg + accents only).

## Done means
- output checked at narrow and wide widths with color on and off
- piped output has no escape codes; exit codes verified (`echo $?` / `$LASTEXITCODE`)
- the command that ran and its real output are reported
