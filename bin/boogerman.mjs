#!/usr/bin/env node
// Boogerman terminal viewer. Zero dependencies. Works on Linux, macOS and Windows.
import { readFileSync, existsSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { release as osRelease } from "node:os";
import { ROOT, CATEGORIES, ALIASES, loadAll, resolveCardName, resolveCategoryName } from "../lib/catalog.mjs";

// ---------- args ----------
const rawArgs = process.argv.slice(2);
const flags = { color: undefined, ascii: false, raw: false, width: undefined };
const pos = [];
for (let i = 0; i < rawArgs.length; i++) {
  const a = rawArgs[i];
  if (a === "--no-color") flags.color = false;
  else if (a === "--color") flags.color = true;
  else if (a === "--ascii") flags.ascii = true;
  else if (a === "--raw") flags.raw = true;
  else if (a === "--no-pager") continue;
  else if (a === "-h" || a === "--help") pos.unshift("help");
  else if (a === "-V" || a === "--version") pos.unshift("version");
  else if (a === "--width") flags.width = Number(rawArgs[++i]);
  else if (a.startsWith("--width=")) flags.width = Number(a.slice("--width=".length));
  else pos.push(a);
}

// ---------- terminal capabilities ----------
const env = process.env;
const noColorEnv = "NO_COLOR" in env && env.NO_COLOR !== "";
const forceEnv = env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== "" && env.FORCE_COLOR !== "0";
const tty = Boolean(process.stdout.isTTY);
const color =
  flags.color !== undefined ? flags.color : noColorEnv ? false : forceEnv ? true : tty && env.TERM !== "dumb";
const unicode = flags.ascii ? false : env.BOOGERMAN_ASCII === "1" ? false : !(process.platform === "win32" && !tty);
const colsRaw = Math.floor(Number(flags.width) || Number(env.COLUMNS) || process.stdout.columns || 80);
const WIDTH = Math.max(40, Math.min(colsRaw || 80, 120));

const paint = (code) => (s) => (color ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const bold = paint("1");
const dim = paint("2");
const cyan = paint("36");
const boldAmber = paint("1;33");
const boldCyan = paint("1;36");
const boldRed = paint("1;31");

const GLYPH = {
  "\u2014": "-", "\u2013": "-", "\u00b7": "-", "\u2192": "->", "\u2190": "<-",
  "\u2265": ">=", "\u2264": "<=", "\u00d7": "x", "\u2022": "*", "\u2026": "...",
  "\u201c": '"', "\u201d": '"', "\u2018": "'", "\u2019": "'", "\u258c": "#",
  "\u2500": "-", "\u2502": "|", "\u250c": "+", "\u2510": "+", "\u2514": "+", "\u2518": "+",
};
function plain(s) {
  let out = s.replace(/[\u2014\u2013\u00b7\u2192\u2190\u2265\u2264\u00d7\u2022\u2026\u201c\u201d\u2018\u2019\u258c\u2500\u2502\u250c\u2510\u2514\u2518]/g, (c) => GLYPH[c] || c);
  out = out.replace(/[^\x00-\x7f]/g, (ch) => {
    const d = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return /^[\x00-\x7f]$/.test(d) ? d : "?";
  });
  return out;
}
const fix = (s) => (unicode ? s : plain(s));
const G = {
  bar: unicode ? "\u258c" : "#",
  rule: unicode ? "\u2500" : "-",
  codeBar: unicode ? "\u2502" : "|",
  bullet: unicode ? "\u2022" : "-",
  ell: unicode ? "\u2026" : "...",
};

const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
const vlen = (s) => stripAnsi(s).length;
const rule = (w = WIDTH) => dim(G.rule.repeat(Math.max(3, w)));

// ---------- wrapping + markdown rendering ----------
function tokenize(text) {
  const out = [];
  const re = /`[^`]+`[.,;:)\]]*|\S+/g;
  let m;
  while ((m = re.exec(text))) out.push(m[0]);
  return out;
}

function chunkToken(tok, width) {
  if (tok.length <= width) return [tok];
  const pieces = [];
  let rest = tok;
  while (rest.length > width) {
    const slice = rest.slice(0, width);
    let cut = width;
    const idx = Math.max(slice.lastIndexOf("/"), slice.lastIndexOf("\\"), slice.lastIndexOf("-"), slice.lastIndexOf("_"), slice.lastIndexOf(","));
    if (idx >= Math.floor(width * 0.5)) cut = idx + 1;
    pieces.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) pieces.push(rest);
  return pieces;
}

function wrapMarkdown(text, width, indent = "") {
  const avail = Math.max(12, width - indent.length);
  const lines = [];
  let cur = "";
  const push = () => {
    if (cur) lines.push(cur);
    cur = "";
  };
  for (const tok of tokenize(text)) {
    if (tok.startsWith("`") && tok.length <= width) {
      if (cur && cur.length + 1 + tok.length <= avail) cur += " " + tok;
      else {
        push();
        cur = tok;
      }
      continue;
    }
    for (const piece of chunkToken(tok, avail)) {
      if (!cur) cur = piece;
      else if (cur.length + 1 + piece.length <= avail) cur += " " + piece;
      else {
        push();
        cur = piece;
      }
    }
  }
  push();
  return lines.map((l) => indent + l);
}

function inline(line) {
  return line
    .replace(/`([^`]+)`/g, (_, c) => cyan(c))
    .replace(/\*\*([^*]+)\*\*/g, (_, b) => bold(b));
}

function renderTableRow(line, isHeader) {
  const trimmed = line.trim();
  const cells = trimmed.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  if (cells.every((c) => /^[:\-\s]*$/.test(c))) return dim(rule(40));
  const join = dim(" " + G.codeBar + " ");
  const body = cells.map((c) => (isHeader ? bold(c) : inline(c))).join(join);
  return "  " + body;
}

function renderMarkdown(text) {
  const src = fix(text).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inCode = false;
  let para = [];
  const flushPara = () => {
    if (!para.length) return;
    const joined = para.join(" ").replace(/\s+/g, " ").trim();
    para = [];
    if (!joined) return;
    out.push(...wrapMarkdown(joined, WIDTH).map(inline));
  };
  for (let i = 0; i < src.length; i++) {
    const line = src[i];
    if (/^```/.test(line)) {
      flushPara();
      if (!inCode) {
        const lang = line.slice(3).trim();
        out.push("");
        if (lang) out.push(dim("  " + lang));
      } else {
        out.push("");
      }
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      out.push(dim(G.codeBar + " ") + line);
      continue;
    }
    if (!line.trim()) {
      flushPara();
      out.push("");
      continue;
    }
    let m;
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flushPara();
      const level = m[1].length;
      const title = m[2].trim();
      if (level === 1) {
        out.push("", boldAmber(`${G.bar} ${title}`), rule());
      } else if (level === 2) {
        out.push("", boldAmber(title));
      } else {
        out.push(boldCyan(title));
      }
      continue;
    }
    if (/^---+$/.test(line.trim())) {
      flushPara();
      out.push(rule());
      continue;
    }
    if (line.startsWith("|")) {
      flushPara();
      const next = (src[i + 1] || "").trim();
      const isHeader = /^\|[\s:\-|]+\|$/.test(next);
      out.push(renderTableRow(line, isHeader));
      continue;
    }
    if ((m = line.match(/^(\s*)[-*]\s+(.*)$/))) {
      flushPara();
      const indent = " ".repeat(Math.min(m[1].length, 8));
      const pad = " ".repeat(indent.length + 2);
      const wrapped = wrapMarkdown(m[2], WIDTH, pad);
      wrapped.forEach((l, idx) => {
        const content = inline(l.slice(pad.length));
        if (idx === 0) out.push(indent + cyan(G.bullet) + " " + content);
        else out.push(l);
      });
      continue;
    }
    if ((m = line.match(/^(\s*)(\d+)\.\s+(.*)$/))) {
      flushPara();
      const indent = " ".repeat(Math.min(m[1].length, 8));
      const num = m[2] + ". ";
      const pad = " ".repeat(num.length);
      const wrapped = wrapMarkdown(m[3], WIDTH, pad);
      wrapped.forEach((l, idx) => {
        const content = inline(l.slice(pad.length));
        if (idx === 0) out.push(indent + boldCyan(num) + content);
        else out.push(indent + l);
      });
      continue;
    }
    if (line.startsWith(">")) {
      flushPara();
      const pad = G.codeBar + " ";
      const wrapped = wrapMarkdown(line.replace(/^>\s?/, ""), WIDTH, pad);
      for (const l of wrapped) out.push(dim(l.slice(0, pad.length)) + inline(l.slice(pad.length)));
      continue;
    }
    para.push(line);
  }
  flushPara();
  return out.filter((l, i) => !(l === "" && out[i - 1] === "")).join("\n");
}

// ---------- commands ----------
function readVersion() {
  try {
    return JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version || "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function terminalName() {
  const e = process.env;
  if (e.WT_SESSION) return "Windows Terminal";
  if (e.TERM_PROGRAM) return e.TERM_PROGRAM + (e.TERM_PROGRAM_VERSION ? " " + e.TERM_PROGRAM_VERSION : "");
  if (process.platform === "win32") return e.TERM ? `win32 console (TERM=${e.TERM})` : "win32 console (cmd / powershell)";
  return e.TERM || "unknown";
}

function cmdHelp() {
  const v = readVersion();
  const usage = [
    ["boogerman", "dashboard: categories + quick start"],
    ["boogerman list [category]", "list cards (category ids under Categories)"],
    ["boogerman show <card>", "read a card, styled and wrapped (alias: boogerman <card>)"],
    ['boogerman route "<ask>"', "which card(s) fit an ask (caveman or plain)"],
    ["boogerman slang [term]", "decode slang, or list sections"],
    ["boogerman search <text>", "search skill, dialect, slang and every card"],
    ["boogerman doctor", "show what this terminal supports"],
    ["boogerman bundle", "validate + rebuild dist/boogerman.md"],
    ["boogerman version", "print version"],
  ];
  const flagRows = [
    ["--no-color", "plain text (also env NO_COLOR=1)"],
    ["--color", "force ANSI color (also env FORCE_COLOR=1)"],
    ["--ascii", "ASCII only: no box glyphs, transliterate accents (also BOOGERMAN_ASCII=1)"],
    ["--width N", "wrap width (default: terminal width, capped 40..120)"],
    ["--raw", "with show: print the raw markdown (good for piping)"],
  ];
  const uw = Math.max(...usage.map((u) => u[0].length)) + 2;
  const fw = Math.max(...flagRows.map((f) => f[0].length)) + 2;
  const lines = [
    "",
    boldAmber(`${G.bar} BOOGERMAN ${dim("v" + v)}`),
    rule(),
    "Caveman skill viewer: read Boogerman cards in the terminal, on Linux, macOS and Windows.",
    "",
    bold("Usage"),
    ...usage.map(([c, d]) => `  ${cyan(c.padEnd(uw))}${d}`),
    "",
    bold("Categories"),
    `  ${fix(CATEGORIES.map((c) => c.id).join(", "))}`,
    "",
    bold("Flags"),
    ...flagRows.map(([f, d]) => `  ${f.padEnd(fw)}${d}`),
    "",
    bold("Examples"),
    `  boogerman route "c leak fix"`,
    `  boogerman show android`,
    `  boogerman slang cooked`,
    `  boogerman show rust --width 60 --no-color | less`,
    "",
    dim("cards live in tools/<id>.md · slang in caveman/slang.md · rebuild bundle: npm run build"),
    "",
  ];
  console.log(lines.join("\n"));
  return 0;
}

function cmdHome() {
  const all = loadAll(ROOT);
  const totalSlang = all.slang.reduce((n, s) => n + s.entries.length, 0);
  const bundle = join(ROOT, "dist", "boogerman.md");
  const bundleTxt = existsSync(bundle) ? `bundle ${(statSync(bundle).size / 1024).toFixed(0)} KB` : "bundle not built (npm run build)";
  console.log("");
  console.log(boldAmber(`${G.bar} BOOGERMAN`));
  console.log(rule());
  console.log(`${dim("caveman skill viewer")} - ${all.cards.length} cards - ${totalSlang} slang entries - ${dim(bundleTxt)}`);
  for (const cat of CATEGORIES) {
    const cards = all.cards.filter((c) => c.cat === cat.id);
    console.log("");
    console.log(`${bold(cat.title)} ${dim(`(${cards.length})`)} ${dim("- " + cat.blurb)}`);
    const wrapped = wrapMarkdown(cards.map((c) => c.id).join(", "), WIDTH, "  ");
    for (const l of wrapped) console.log(cyan(l));
  }
  console.log("");
  console.log(bold("Start"));
  console.log(`  ${cyan('boogerman route "c leak fix"')}   ${dim("which card fits an ask")}`);
  console.log(`  ${cyan("boogerman show android")}          ${dim("read one card, styled")}`);
  console.log(`  ${cyan("boogerman list mobile")}           ${dim("browse a category")}`);
  console.log(`  ${cyan("boogerman slang cooked")}          ${dim("decode slang")}`);
  console.log(`  ${cyan("boogerman search sqlite")}         ${dim("search all docs")}`);
  console.log(`  ${cyan("boogerman help")}                  ${dim("all commands + flags")}`);
  console.log("");
  return 0;
}

function cmdList(args) {
  const all = loadAll(ROOT);
  let filter = null;
  if (args[0] && args[0] !== "all") {
    filter = resolveCategoryName(args[0]);
    if (!filter) {
      console.error(`boogerman: unknown category "${args[0]}". Categories: ${CATEGORIES.map((c) => c.id).join(", ")}`);
      return 2;
    }
  }
  const cats = filter ? [filter] : CATEGORIES;
  const idW = Math.max(...all.cards.map((c) => c.id.length)) + 2;
  const titleW = Math.min(28, Math.max(...all.cards.map((c) => c.title.length)) + 2);
  for (const cat of cats) {
    const cards = all.cards.filter((c) => c.cat === cat.id);
    console.log("");
    console.log(`${boldAmber(cat.title.toUpperCase())} ${dim(`(${cards.length})`)}  ${dim(cat.blurb)}`);
    for (const c of cards) {
      const pick = c.pick.replace(/[`*]/g, "");
      if (WIDTH >= 96) {
        const titleShown = c.title.length > titleW - 2 ? c.title.slice(0, titleW - 1 - G.ell.length).trimEnd() + G.ell : c.title;
        const room = WIDTH - idW - titleW - 4;
        const short = pick.length > room ? pick.slice(0, Math.max(10, room - G.ell.length)).trimEnd() + G.ell : pick;
        console.log(`  ${cyan(c.id.padEnd(idW))}${bold(titleShown.padEnd(titleW))}${dim(short)}`);
      } else {
        console.log(`  ${cyan(c.id.padEnd(idW))}${bold(c.title)}`);
        for (const l of wrapMarkdown(pick, WIDTH, "    ")) console.log(dim(l));
      }
    }
  }
  console.log("");
  console.log(dim(`show one: boogerman show <id> - ${all.cards.length} cards`));
  return 0;
}

function showCard(card) {
  if (flags.raw) {
    console.log(card.text.trimEnd());
    return;
  }
  const cat = CATEGORIES.find((c) => c.id === card.cat);
  const body = renderMarkdown(card.text.replace(/^# .*\r?\n+/, ""));
  console.log("");
  console.log(`${boldAmber(G.bar + " " + card.title)}  ${dim(`${card.file} - ${cat ? cat.title : card.cat}`)}`);
  console.log(rule());
  console.log(body);
  console.log("");
  for (const l of wrapMarkdown(`open: boogerman show ${card.id} - raw: --raw - find: boogerman route "<ask>"`, WIDTH)) console.log(dim(l));
}

function cmdShow(args) {
  const all = loadAll(ROOT);
  if (!args.length) {
    console.error("usage: boogerman show <card>   (see: boogerman list)");
    return 2;
  }
  for (const name of args) {
    const card = resolveCardName(all, name);
    if (!card) {
      const q = name.toLowerCase();
      const pool = [...all.cards.map((c) => c.id), ...Object.keys(ALIASES)];
      const near = pool.filter((p) => p.includes(q) || q.includes(p)).slice(0, 6);
      console.error(`boogerman: no card "${name}".${near.length ? " Maybe: " + near.join(", ") + "?" : ""} Try: boogerman list`);
      return 2;
    }
    showCard(card);
  }
  return 0;
}

function routeMatches(all, text) {
  const q = text.toLowerCase();
  const scores = new Map();
  for (const row of all.router) {
    let score = 0;
    const hits = [];
    for (const kw of row.keywords) {
      const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pre = /^[a-z0-9]/.test(kw) ? "(?<![a-z0-9])" : "";
      const post = /[a-z0-9]$/.test(kw) ? "(?![a-z0-9])" : "";
      if (new RegExp(pre + esc + post, "i").test(q)) {
        score += 2 + kw.length + (kw.includes(" ") ? 3 : 0);
        hits.push(kw);
      }
    }
    if (score > 0) scores.set(row.card, { score, hits });
  }
  for (const card of all.cards) {
    if (card.id.length < 3 || card.id === "polyglot") continue;
    const esc = card.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])`, "i").test(q)) {
      const cur = scores.get(card.id) || { score: 0, hits: [] };
      cur.score += 3;
      if (!cur.hits.includes(card.id)) cur.hits.push(card.id);
      scores.set(card.id, cur);
    }
  }
  const order = new Map(all.cards.map((c, i) => [c.id, i]));
  return [...scores.entries()]
    .map(([id, v]) => ({ card: all.cards.find((c) => c.id === id), ...v }))
    .sort((a, b) => b.score - a.score || order.get(a.card.id) - order.get(b.card.id));
}

function cmdRoute(args) {
  const text = args.join(" ").trim();
  if (!text) {
    console.error('usage: boogerman route "<ask>"   e.g. boogerman route "c leak fix"');
    return 2;
  }
  const all = loadAll(ROOT);
  const ranked = routeMatches(all, text);
  console.log("");
  console.log(`${bold("Ask:")} ${fix(text)}`);
  if (!ranked.length) {
    console.log(`  ${boldRed("No card hit.")} Add a stack word (rust, python, android, sql, docker...) or run: boogerman list`);
    console.log("");
    return 0;
  }
  const top = ranked[0];
  console.log(`${bold("Match:")} ${boldAmber(top.card.title)}  ${dim(`${top.card.id} - ${top.card.file}`)}  ${dim(`score ${top.score}`)}`);
  console.log(`  ${dim("hit:")} ${top.hits.map((h) => cyan(h)).join(", ")}`);
  for (const l of wrapMarkdown(top.card.pick, WIDTH, "  ")) console.log(dim(l));
  console.log(`  ${dim("open:")} ${cyan("boogerman show " + top.card.id)}`);
  const also = ranked.slice(1).filter((r) => r.score >= Math.max(5, top.score * 0.45)).slice(0, 6);
  if (also.length) {
    console.log("");
    console.log(bold("Also read"));
    for (const r of also) {
      console.log(`  ${cyan(r.card.id.padEnd(12))} ${bold(r.card.title.padEnd(22))} ${dim("hit: " + r.hits.slice(0, 5).join(", "))}`);
    }
  }
  console.log("");
  return 0;
}

function cmdSlang(args) {
  const all = loadAll(ROOT);
  const total = all.slang.reduce((n, s) => n + s.entries.length, 0);
  if (!args.length) {
    console.log("");
    console.log(`${boldAmber("Slang decoder")} ${dim(`- ${total} entries in ${all.slang.length} sections`)}`);
    console.log(rule());
    for (const s of all.slang) console.log(`  ${cyan(String(s.entries.length).padStart(3))}  ${s.title}`);
    console.log("");
    console.log(dim("lookup: boogerman slang <word>   e.g. boogerman slang cooked"));
    console.log("");
    return 0;
  }
  const q = args.join(" ").toLowerCase().trim();
  const results = [];
  all.slang.forEach((section, si) => {
    for (const e of section.entries) {
      const aliases = e.term.toLowerCase().split(",").map((t) => t.trim()).filter(Boolean);
      let rank = 0;
      for (const a of aliases) {
        if (a === q) rank = Math.max(rank, 3);
        else if ((q.length >= 4 && a.startsWith(q)) || (a.length >= 4 && q.startsWith(a))) rank = Math.max(rank, 2);
        else if (a.includes(q) || (a.length >= 4 && q.includes(a))) rank = Math.max(rank, 1);
      }
      if (rank) results.push({ term: e.term, meaning: e.meaning, section: section.title, rank, si });
    }
  });
  results.sort((a, b) => b.rank - a.rank || a.si - b.si);
  if (!results.length) {
    console.log(`No slang hit for "${fix(q)}". Try a shorter word, or: boogerman slang`);
    return 0;
  }
  console.log("");
  let lastSec = "";
  for (const r of results.slice(0, 20)) {
    if (r.section !== lastSec) {
      console.log(boldAmber(r.section));
      lastSec = r.section;
    }
    const term = r.term.length > 34 ? r.term.slice(0, 33) + G.ell : r.term;
    console.log(`  ${boldCyan(term.padEnd(34))} ${dim(G.codeBar)} ${r.meaning}`);
  }
  if (results.length > 20) console.log(dim(`  ... ${results.length - 20} more`));
  console.log("");
  return 0;
}

function cmdSearch(args) {
  const q = args.join(" ").trim();
  if (!q) {
    console.error("usage: boogerman search <text>");
    return 2;
  }
  const all = loadAll(ROOT);
  const files = [
    { file: "SKILL.md", text: all.skill },
    { file: "caveman/dialect.md", text: all.dialect },
    { file: "caveman/slang.md", text: all.slangText },
    ...all.cards.map((c) => ({ file: c.file, text: c.text })),
  ];
  const needle = q.toLowerCase();
  const hits = [];
  for (const f of files) {
    f.text.split(/\r?\n/).forEach((line, i) => {
      const low = line.toLowerCase();
      const idx = low.indexOf(needle);
      if (idx !== -1) hits.push({ file: f.file, line: i + 1, text: line.trim(), idx });
    });
  }
  console.log("");
  if (!hits.length) {
    console.log(`No hits for "${fix(q)}".`);
    console.log("");
    return 0;
  }
  const max = 40;
  const budget = Math.max(30, WIDTH - 24);
  for (const h of hits.slice(0, max)) {
    const clean = fix(h.text);
    const at = h.text.toLowerCase().indexOf(needle);
    let start = 0;
    if (clean.length > budget) {
      start = Math.max(0, Math.min(at - Math.floor(budget / 3), clean.length - budget));
      if (start > 0) start = Math.max(0, clean.lastIndexOf(" ", start));
    }
    const win = clean.slice(start, start + budget).trim();
    const wLow = win.toLowerCase();
    const wi = wLow.indexOf(needle);
    const shown =
      wi === -1
        ? win
        : win.slice(0, wi) + boldAmber(win.slice(wi, wi + needle.length)) + win.slice(wi + needle.length);
    const prefix = (start > 0 ? G.ell : "") + shown + (start + budget < clean.length ? G.ell : "");
    console.log(`${dim(`${h.file}:${h.line}`)}  ${prefix}`);
  }
  console.log("");
  console.log(dim(`${hits.length} hit${hits.length === 1 ? "" : "s"} in ${files.length} files${hits.length > max ? ` (showing ${max})` : ""}`));
  console.log("");
  return 0;
}

function cmdDoctor() {
  const all = loadAll(ROOT);
  const totalSlang = all.slang.reduce((n, s) => n + s.entries.length, 0);
  const bundle = join(ROOT, "dist", "boogerman.md");
  const rows = [
    ["os", `${process.platform} ${process.arch} (${osRelease()})`],
    ["node", process.version],
    ["terminal", terminalName()],
    ["tty", `stdout ${process.stdout.isTTY ? "yes" : "no"} - stdin ${process.stdin.isTTY ? "yes" : "no"}`],
    ["size", `${process.stdout.columns || 0} x ${process.stdout.rows || 0}`],
    ["TERM", env.TERM || "(unset)"],
    ["COLORTERM", env.COLORTERM || "(unset)"],
    ["NO_COLOR", noColorEnv ? "set" : "unset"],
    ["FORCE_COLOR", forceEnv ? "set" : "unset"],
    ["BOOGERMAN_ASCII", env.BOOGERMAN_ASCII === "1" ? "on" : "off"],
    ["color", color ? "on" : "off"],
    ["unicode", unicode ? "on" : "off (ASCII fallback)"],
    ["wrap width", String(WIDTH)],
    ["root", ROOT],
    ["cards", String(all.cards.length)],
    ["slang", `${totalSlang} entries, ${all.slang.length} sections`],
    ["bundle", existsSync(bundle) ? `present, ${(statSync(bundle).size / 1024).toFixed(1)} KB` : "missing (run: npm run build)"],
  ];
  const w = Math.max(...rows.map((r) => r[0].length)) + 2;
  console.log("");
  console.log(boldAmber(`${G.bar} doctor`));
  console.log(rule());
  for (const [k, v] of rows) console.log(`  ${bold(k.padEnd(w))} ${fix(v)}`);
  console.log("");
  return 0;
}

function cmdBundle() {
  const res = spawnSync(process.execPath, [join(ROOT, "build.mjs")], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

// ---------- dispatch ----------
const cmd = (pos[0] || "").toLowerCase();
const rest = pos.slice(1);
let code = 0;
if (!cmd) code = cmdHome();
else if (cmd === "help") code = cmdHelp();
else if (cmd === "version") {
  console.log(readVersion());
  code = 0;
} else if (cmd === "list" || cmd === "ls") code = cmdList(rest);
else if (cmd === "show" || cmd === "cat") code = cmdShow(rest);
else if (cmd === "route" || cmd === "find") code = cmdRoute(rest);
else if (cmd === "slang") code = cmdSlang(rest);
else if (cmd === "search" || cmd === "grep") code = cmdSearch(rest);
else if (cmd === "doctor") code = cmdDoctor();
else if (cmd === "bundle" || cmd === "build") code = cmdBundle();
else {
  const all = loadAll(ROOT);
  const card = resolveCardName(all, cmd);
  if (card) code = cmdShow([card.id]);
  else {
    console.error(`boogerman: unknown command "${pos[0]}". Try: boogerman help`);
    code = 2;
  }
}
process.exit(code);
