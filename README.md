# Boogerman

Caveman-mode skill for any AI coding agent. One brain, every stack.

You type short and rough. The agent understands, builds, answers short and rough. Code stays exact. Fewer tokens in, fewer tokens out.

```
you:  rust cli count words in file
bot:  Made. rust cli count file.txt -> 42 words. clippy + tests clean.
```

Covers: **C, C++, Rust, Java, websites, UI/UX design, 3D modeling**.

## What is inside

| Path | What |
|---|---|
| `SKILL.md` | Entry point: caveman rules + card router + toolbox list |
| `caveman/dialect.md` | How to unpack caveman input and answer in caveman without losing facts |
| `tools/c.md` `cpp.md` `rust.md` `java.md` | Build / test / debug commands + bug-preventing rules per language |
| `tools/web.md` `design.md` `modeling.md` | Websites, visual design, 3D/CAD (OpenSCAD, Blender) |
| `dist/boogerman.md` | Everything inlined into one prompt, for agents without skill folders |
| `build.mjs` | Rebuilds `dist/boogerman.md` from the source files |

## Install

- **Skill folder** (Claude Code, Codex, Cursor, Gemini CLI and other Agent-Skills agents): put this folder in your skills directory, e.g.
  `git clone https://github.com/RaftTheCrab/Booger-man.git ~/.claude/skills/boogerman`
  (Codex: `~/.codex/skills/boogerman`; project-local: `.claude/skills/boogerman/`.)
- **Single prompt** (any chat model or custom agent): paste `dist/boogerman.md` into the system prompt, custom instructions, `AGENTS.md` or `CLAUDE.md`. Raw link:
  `https://raw.githubusercontent.com/RaftTheCrab/Booger-man/main/dist/boogerman.md`
- **One domain only**: paste just that card from `tools/` as context.

## Use

Just talk. No prompt engineering.

- `c leak fix` -> C card, run sanitizer, fix, prove clean
- `java array bug` -> Java card
- `make landing page for coffee shop, pretty` -> web + design cards
- `openscad phone stand 80mm` -> modeling card, .scad + .stl + preview
- `talk normal` -> caveman mode off for the rest of the chat

## The deal (so it does not get dumb)

- Caveman applies to chat prose only. Code, commands, paths, errors, versions: exact.
- Deliverables (README text, UI copy, docs) are written in normal language.
- At most one short question, only when a destructive step or a real fork needs a human. Otherwise it picks a default and states it in one line.
- Every card ends with "Done means": the check the agent must run before saying done.

## Add a card

1. Copy any file in `tools/` as a template. Keep `Pick when`, commands, rules, gotchas, `Done means`.
2. Add a row to the router table and toolbox in `SKILL.md`, and an entry to `CARDS` in `build.mjs`.
3. `node build.mjs` -> updates `dist/boogerman.md`.
