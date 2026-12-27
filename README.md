# Boogerman

Caveman-mode skill for any AI coding agent. One brain, every stack.

You type short and rough. The agent understands, builds, answers short and rough. Code stays exact. Fewer tokens in, fewer tokens out.

Works as a skill folder for agents that can read files (Claude Code and friends) or as one pasted prompt (`dist/boogerman.md`) for models that only take a system prompt.

## How it works

1. Your message goes in raw: typos, slang, another language, half a sentence. "c leak fix". "site looks mid, make it pop". "expo login dead after update".
2. `SKILL.md` routes it to one or more cards in `tools/` and fingerprints the repo (first table in `SKILL.md`) to find the stack already in use.
3. The agent reads only the matching card(s), does the work, runs the card's "Done means" check.
4. It replies in caveman: fewer words, same facts.

Modes:

| Mode | You say | Agent does |
|---|---|---|
| Cave (default) | nothing | clipped caveman prose, facts kept, no filler |
| Grunt | "grunt", "max caveman", "less yap" | fragments only; every number, name and warning kept |
| Normal | "talk normal", "normal mode" | plain full sentences until told otherwise |

Caveman applies to chat prose only. Code, commands, paths, errors, versions and warnings stay exact in every mode.

## Cards (32)

Every card has the same shape: a `**Pick when:**` line of trigger words, build/test/debug commands, rules that prevent the usual bugs, gotchas, and a `## Done means` check.

### Languages (18)

| Card | Covers |
|---|---|
| `c` | `.c`/`.h`, gcc/clang, Makefile, CMake, segfaults, malloc, leaks, embedded |
| `cpp` | C++, RAII, templates, g++/clang++, CMake, "undefined reference" |
| `rust` | Cargo, crates, borrow checker, clippy, rustfmt |
| `java` | javac/java, Maven, Gradle, Spring, JUnit |
| `python` | pip/uv/poetry, venv, pytest, pandas/numpy, Django/Flask/FastAPI, notebooks |
| `javascript` | Node, npm/pnpm/yarn/bun, TypeScript, Express/Fastify/Nest, jest/vitest |
| `go` | go.mod, gofmt, goroutines, channels, gin/echo/fiber/chi, `go test` |
| `csharp` | .NET, csproj/sln, ASP.NET, Blazor, Unity scripts, NuGet, xUnit/NUnit |
| `kotlin` | JVM Kotlin outside Android, coroutines, Ktor, kotlinc |
| `swift` | Swift packages and Swift CLI on macOS, SwiftPM |
| `php` | Composer, Laravel, Symfony, WordPress, PHPUnit/Pest |
| `ruby` | Bundler, Rails, RSpec, Minitest, RuboCop, Sinatra |
| `shell` | sh/bash/zsh scripts, awk/sed/grep, cron, shebang, one-liners |
| `sql` | Postgres, MySQL/MariaDB, SQLite, schema, migrations, joins, indexes, slow queries |
| `lua` | Lua, LuaJIT, LOVE, Neovim config and plugins, Roblox Luau |
| `dart` | Dart and Flutter apps (mobile, web, desktop), widgets, pubspec |
| `zig` | `zig build`, build.zig, comptime, zig fmt |
| `polyglot` | Long tail: Scala, Elixir/Erlang, Haskell, Clojure, OCaml, F#, R, Julia, Perl, Nim, Odin, Crystal, V, Ada, Fortran, COBOL, Solidity, asm, Verilog/VHDL, MATLAB, Objective-C, Groovy, VBA |

### Mobile (3)

| Card | Covers |
|---|---|
| `android` | Android apps: Jetpack Compose, activities, viewmodels, adb, logcat, emulators, APK/AAB, Play Store rules |
| `ios` | Xcode projects, SwiftUI/UIKit, simctl, TestFlight, App Store, Info.plist |
| `crossmobile` | Expo / React Native, Expo Router, EAS builds, OTA updates, Metro, offline cache |

### Web and product (3)

| Card | Covers |
|---|---|
| `web` | Landing pages and web apps: HTML/CSS/JS/TS, React, Next.js, Vite, Tailwind |
| `api` | REST and GraphQL endpoints, auth, JWT, webhooks, OpenAPI, rate limits |
| `design` | Visual direction, layout, palette, typography, logo, SVG, contrast and accessibility |

### Systems and terminal (4)

| Card | Covers |
|---|---|
| `linux` | apt/dnf/pacman/zypper/apk, systemd, journalctl, permissions, processes, ports, WSL shell side |
| `macos` | Homebrew, launchd, Apple silicon, quarantine/xattr, zsh on macOS |
| `windows` | PowerShell/pwsh, cmd/batch, winget/scoop/choco, registry, WSL |
| `terminal` | CLI output that is right on Linux, macOS and Windows: TTY/NO_COLOR/FORCE_COLOR, width wrap, ANSI color levels, Unicode and ASCII fallback |

### 3D and modeling (1)

| Card | Covers |
|---|---|
| `modeling` | OpenSCAD, Blender headless, STL/STEP/GLB, printable parts |

### Ops and delivery (3)

| Card | Covers |
|---|---|
| `git` | commit, branch, merge, rebase, conflicts, squash, revert/reset, stash, PRs, cherry-pick |
| `docker` | Dockerfiles, multi-stage builds, compose, images, volumes, podman |
| `devops` | GitHub Actions, CI/CD pipelines, Vercel/Netlify/Cloudflare, AWS/GCP/Azure, Terraform, Kubernetes/kubectl/helm, nginx, secrets, monitoring, incidents |

Many asks need more than one card ("android login screen calling my api" -> android + api). `SKILL.md` has the pairing rules and the disambiguation list ("go fix it" is not Go; "flutter" goes to the Dart card).

## Slang decoder

`caveman/slang.md` is a lookup table the agent reads on slang-heavy or mixed-language messages. 404 entries in 11 sections:

- mode switches ("talk normal", "grunt")
- texting and chat shorthand (brb, ngl, tbh, idk, ...)
- Gen-Z and internet slang (cooked, rizz, mid, aura, bussin, ...)
- coding and dev slang (ytd, lgtm, bikeshed, yak shave, breakpoint, ...)
- ops, SRE and cloud slang (pager duty, sev1, blast radius, ...)
- gamer slang, hacker and security slang
- roles and numeronyms (FE, BE, QA, a11y, i18n, k8s, ...)
- global slang in Latin script: Hinglish (jugaad, thoda, mast), Spanish, Japanese romaji, French, German, Arabic, Portuguese, Russian, Chinese pinyin
- frustration and status phrases (what the user means and what to do)
- optional caveman output vocabulary

`caveman/dialect.md` defines the three voices, how to unpack a rough message, what never gets compressed, and when to drop caveman for one plain sentence.

## Terminal viewer

`bin/boogerman.mjs` is a zero-dependency Node 18+ viewer that renders the skill for the terminal: styled headings, wrapped prose, aligned code, borders with an ASCII fallback. Same code on Linux, macOS and Windows (PowerShell, cmd, Windows Terminal, Git Bash).

```sh
node bin/boogerman.mjs                      # dashboard: categories + quick start
node bin/boogerman.mjs list                 # all 32 cards by category
node bin/boogerman.mjs list mobile          # one category: languages, mobile, web, systems, 3d, ops
node bin/boogerman.mjs show android         # read a card (also: node bin/boogerman.mjs android)
node bin/boogerman.mjs route "c leak fix"   # which card(s) fit an ask
node bin/boogerman.mjs slang cooked         # decode slang; no term lists the sections
node bin/boogerman.mjs search sqlite        # search SKILL.md, dialect, slang and all cards
node bin/boogerman.mjs doctor               # what this terminal supports
node bin/boogerman.mjs bundle               # validate + rebuild dist/boogerman.md
```

Aliases: `ls` (list), `cat` (show), `find` (route), `grep` (search), `build` (bundle). `show` also accepts aliases like `js`, `py`, `golang`, `c#`, `flutter`, `k8s`, `pwsh`.

Run `npm link` once to put `boogerman` on PATH globally, then `boogerman show rust` works from any folder.

Flags:

| Flag | Effect |
|---|---|
| `--no-color` | plain text (alias: env `NO_COLOR=1`) |
| `--color` | force ANSI color (alias: env `FORCE_COLOR=1`); wins over `NO_COLOR` and non-TTY pipes |
| `--ascii` | ASCII only: no box-drawing glyphs, accents transliterated (alias: env `BOOGERMAN_ASCII=1`) |
| `--width N` | wrap width; default is the terminal width, capped 40..120 (env `COLUMNS` also read) |
| `--raw` | with `show`: print the raw markdown, good for piping |
| `-h`, `--help` | help |
| `-V`, `--version` | version |

Color turns on only for a real terminal unless forced; ASCII art turns on automatically when Windows output is not a TTY. Precedence for color: explicit flag, then `NO_COLOR`, then `FORCE_COLOR`, then TTY detection.

## Use it with an agent

As a skill folder (recommended: the agent loads `SKILL.md` only and opens the one card it needs):

```sh
git clone https://github.com/RaftTheCrab/Booger-man.git ~/.claude/skills/boogerman
```

Any skills directory your agent scans for `SKILL.md` works the same way.

As a single prompt (agents that cannot read files or load skills): paste `dist/boogerman.md` into the system prompt or custom instructions. It inlines SKILL.md, the dialect, the slang decoder and all 32 cards: 3445 lines, 211.2 KB, roughly 54k tokens at 4 chars per token. Same rules, already loaded.

Then just talk. "c leak fix". "site looks mid". "android build dead after gradle bump". "git messed up, fix". Say "talk normal" to leave caveman mode.

## Add a card

1. Create `tools/<id>.md` with `# Title`, a `**Pick when:**` line (3+ trigger words) and a `## Done means` section; at least 1000 characters.
2. Add `{ id: "<id>", cat: "<category>" }` to `CARDS` in `lib/catalog.mjs`, and any short names to `ALIASES`.
3. Add a router row for `tools/<id>.md` in `SKILL.md` under `## Card router`. No single-letter keywords except `c`.
4. Run `node build.mjs` to validate and rebuild `dist/boogerman.md`.

## Check the repo

```sh
node build.mjs          # validate, then rebuild dist/boogerman.md
node build.mjs --check  # validate only, no write (this is what npm test runs)
npm test
```

`build.mjs` fails on: bad `SKILL.md` frontmatter, a card file missing or not listed in the catalog, a card without `# Title` / `**Pick when:**` / `## Done means` or under 1000 chars or with fewer than 3 pick keywords, a router row pointing at a missing card, a card with no router row, a single-letter router keyword (except `c`), slang with fewer than 10 table sections or 250 entries.

## Repo layout

```
SKILL.md            entry point: run order, modes, repo fingerprint, card router, guardrails
caveman/dialect.md  how Boogerman reads you and answers back (Cave / Grunt / Normal)
caveman/slang.md    slang decoder, 404 entries across 11 sections
tools/*.md          32 tool cards
dist/boogerman.md   everything inlined into one prompt (generated, do not edit by hand)
lib/catalog.mjs     card catalog and router/slang parsers shared by the build and the CLI
build.mjs           validator + bundle builder
bin/boogerman.mjs   terminal viewer CLI
package.json        npm scripts and bin entry
```

Requirements: Node 18+ for the viewer and the build. The skill itself needs only an agent that can read the files.
