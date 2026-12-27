// Shared catalog and markdown parsers for build.mjs and bin/boogerman.mjs.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));

export const CATEGORIES = [
  { id: "languages", title: "Languages", blurb: "Core languages: build, test, debug, bug rules." },
  { id: "mobile", title: "Mobile", blurb: "Android, iOS and cross-platform apps." },
  { id: "web", title: "Web & product", blurb: "Sites, APIs and visual design." },
  { id: "systems", title: "Systems & terminal", blurb: "Linux, macOS, Windows shells and terminal output." },
  { id: "3d", title: "3D & modeling", blurb: "CAD, Blender and printable parts." },
  { id: "ops", title: "Ops & delivery", blurb: "Git, Docker, CI/CD and cloud." },
];

export const CARDS = [
  { id: "c", cat: "languages" },
  { id: "cpp", cat: "languages" },
  { id: "rust", cat: "languages" },
  { id: "java", cat: "languages" },
  { id: "python", cat: "languages" },
  { id: "javascript", cat: "languages" },
  { id: "go", cat: "languages" },
  { id: "csharp", cat: "languages" },
  { id: "kotlin", cat: "languages" },
  { id: "swift", cat: "languages" },
  { id: "php", cat: "languages" },
  { id: "ruby", cat: "languages" },
  { id: "shell", cat: "languages" },
  { id: "sql", cat: "languages" },
  { id: "lua", cat: "languages" },
  { id: "dart", cat: "languages" },
  { id: "zig", cat: "languages" },
  { id: "polyglot", cat: "languages" },
  { id: "android", cat: "mobile" },
  { id: "ios", cat: "mobile" },
  { id: "crossmobile", cat: "mobile" },
  { id: "web", cat: "web" },
  { id: "api", cat: "web" },
  { id: "design", cat: "web" },
  { id: "linux", cat: "systems" },
  { id: "macos", cat: "systems" },
  { id: "windows", cat: "systems" },
  { id: "terminal", cat: "systems" },
  { id: "modeling", cat: "3d" },
  { id: "git", cat: "ops" },
  { id: "docker", cat: "ops" },
  { id: "devops", cat: "ops" },
];

// Extra names accepted by `boogerman show <name>` and `boogerman list <category>`.
export const ALIASES = {
  "c++": "cpp",
  cxx: "cpp",
  js: "javascript",
  ts: "javascript",
  node: "javascript",
  nodejs: "javascript",
  typescript: "javascript",
  py: "python",
  golang: "go",
  "c#": "csharp",
  cs: "csharp",
  dotnet: "csharp",
  "c-sharp": "csharp",
  rn: "crossmobile",
  expo: "crossmobile",
  "react-native": "crossmobile",
  "react native": "crossmobile",
  flutter: "dart",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  postgres: "sql",
  postgresql: "sql",
  mysql: "sql",
  sqlite: "sql",
  db: "sql",
  database: "sql",
  osx: "macos",
  mac: "macos",
  darwin: "macos",
  win: "windows",
  win32: "windows",
  pwsh: "windows",
  powershell: "windows",
  cmd: "windows",
  k8s: "devops",
  kubernetes: "devops",
  ci: "devops",
  cd: "devops",
  cloud: "devops",
  compose: "docker",
  "github-actions": "devops",
  ux: "design",
  ui: "design",
  "3d": "modeling",
  cad: "modeling",
  blender: "modeling",
  openscad: "modeling",
  nvim: "lua",
  neovim: "lua",
  love2d: "lua",
  backend: "api",
  rest: "api",
  graphql: "api",
  objc: "polyglot",
  "objective-c": "polyglot",
  scala: "polyglot",
  elixir: "polyglot",
  haskell: "polyglot",
  julia: "polyglot",
  solidity: "polyglot",
  "f#": "polyglot",
  lang: "languages",
  langs: "languages",
  os: "systems",
  ops: "ops",
  product: "web",
};

export function parseCard(text) {
  const lines = text.split(/\r?\n/);
  const titleLine = lines.find((l) => /^# /.test(l)) || "";
  const pickLine = lines.find((l) => /^\*\*Pick when:\*\*/.test(l)) || "";
  const pick = pickLine.replace(/^\*\*Pick when:\*\*\s*/, "").trim();
  return {
    title: titleLine.replace(/^# /, "").trim(),
    pick,
    pickKeywords: expandPickKeywords(pick),
    hasPick: Boolean(pickLine),
    hasDone: /^## Done means\s*$/m.test(text),
  };
}

export function expandPickKeywords(pick) {
  return pick
    .replace(/\([^)]*\)/g, "")
    .split(/[,;\u00b7]|->/)
    .flatMap((part) => part.split("/"))
    .map((s) => s.replace(/[`*"']/g, "").trim().toLowerCase())
    .filter((s) => s && s.length <= 40 && s.split(/\s+/).length <= 4);
}

export function parseRouter(skillText) {
  const lines = skillText.split(/\r?\n/);
  const start = lines.findIndex((l) => /^## Card router\s*$/.test(l));
  if (start === -1) return [];
  const rows = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^## /.test(line)) break;
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 2) continue;
    if (/^[:\-\s]+$/.test(cells[0]) || cells[0].toLowerCase() === "user says") continue;
    const m = cells[1].match(/`tools\/([\w-]+)\.md`/);
    if (!m) continue;
    const keywords = cells[0]
      .split(",")
      .map((k) => k.replace(/[`"']/g, "").trim().toLowerCase())
      .filter(Boolean);
    rows.push({ card: m[1], keywords });
  }
  return rows;
}

export function parseSlang(slangText) {
  const lines = slangText.split(/\r?\n/);
  const sections = [];
  let cur = null;
  for (const line of lines) {
    const h = line.match(/^## (.+)$/);
    if (h) {
      cur = { title: h[1].trim(), entries: [] };
      sections.push(cur);
      continue;
    }
    if (!cur || !line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 2) continue;
    if (/^[:\-\s]+$/.test(cells[0])) continue;
    const head = cells[0].toLowerCase();
    if (head === "user says" || head === "instead of") continue;
    cur.entries.push({ term: cells[0], meaning: cells[1] });
  }
  return sections.filter((s) => s.entries.length > 0);
}

export function readIfExists(path) {
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

export function loadAll(root = ROOT) {
  const skill = readIfExists(join(root, "SKILL.md"));
  const dialect = readIfExists(join(root, "caveman", "dialect.md"));
  const slangText = readIfExists(join(root, "caveman", "slang.md"));
  const cards = CARDS.map((c) => {
    const file = `tools/${c.id}.md`;
    const text = readIfExists(join(root, file));
    return { ...c, file, text, ...parseCard(text) };
  });
  const router = parseRouter(skill);
  const slang = parseSlang(slangText);
  return { root, skill, dialect, slangText, cards, router, slang };
}

export function resolveCardName(all, name) {
  if (!name) return null;
  const raw = name.toLowerCase().replace(/^tools\//, "").replace(/\.md$/, "").trim();
  const id = ALIASES[raw] || raw;
  const hit = all.cards.find((c) => c.id === id);
  if (hit) return hit;
  const titleHit = all.cards.find((c) => c.title.toLowerCase() === raw);
  return titleHit || null;
}

export function resolveCategoryName(name) {
  if (!name) return null;
  const raw = name.toLowerCase().trim();
  const mapped = ALIASES[raw] || raw;
  const ids = new Set([...CATEGORIES.map((c) => c.id), ...CATEGORIES.map((c) => c.title.toLowerCase())]);
  if (ids.has(mapped)) return CATEGORIES.find((c) => c.id === mapped || c.title.toLowerCase() === mapped) || null;
  return CATEGORIES.find((c) => c.id.startsWith(raw)) || null;
}
