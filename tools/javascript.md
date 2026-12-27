# JavaScript / TypeScript

**Pick when:** `.js` / `.mjs` / `.cjs` / `.ts` / `.tsx` logic, `package.json`, node, npm, pnpm, yarn, bun, deno, express, nest, fastify, jest, vitest, "node script", "ts script", "js backend".

Browser UI, HTML, CSS, pages -> `tools/web.md`. Mobile app (Expo, React Native) -> `tools/crossmobile.md`.

## Check tools
`node --version` (LTS 20/22/24) · `npm --version` · `npx tsc --version`
Package manager: follow the lockfile (`pnpm-lock.yaml` -> pnpm, `yarn.lock` -> yarn, `bun.lock*` -> bun, `package-lock.json` -> npm). Never mix. Install frozen: `npm ci` / `pnpm install --frozen-lockfile` / `yarn --immutable` / `bun install --frozen-lockfile`.

## Shape
- Existing repo: use its framework, scripts and `tsconfig`. Never swap toolchains.
- New script: one `.mjs` file (ESM), run `node script.mjs`. `.ts` on Node 22.18+/24 runs directly (`node script.ts`, type stripping); older Node: `npx tsx script.ts`.
- New package with no `package.json`: `npm init -y`, add `"type": "module"`.
- New TS project: `tsconfig.json` with `"strict": true`, `"noUncheckedIndexedAccess": true`, `"module": "nodenext"`, `"target": "es2022"`.
- Tiny HTTP tool: `node:http`. Real service: the framework the repo already has.

## Commands
`npm run dev` · `npm run build` · `npm test` · `npm run lint`
Types: `npx tsc --noEmit` (never skip in TS repos)
Tests: `npx vitest run` / `npx jest` / `node --test`
Syntax only: `node --check script.mjs`
Format: `npx prettier --check .` if present
Debug: `node --inspect-brk script.mjs` -> open `chrome://inspect`; `--stack-trace-limit=50` for deeper traces.

## Rules that prevent bugs
- `const` by default, `let` only when reassigned, never `var`. `===` / `!==` always.
- No `any`. External data is `unknown`; narrow it (typeof guards, zod / valibot). `as` only with proof right next to it.
- Async: every promise awaited or returned. `try/catch` around awaited calls. Never `forEach(async ...)` — use `for...of` or `Promise.all(items.map(...))`.
- `fetch` has no timeout: pass `signal: AbortSignal.timeout(10_000)`. Check `res.ok` before `res.json()`.
- ESM: `import`/`export`; `node:` prefix for built-ins (`node:fs/promises`, `node:path`). Paths from `import.meta.dirname`, not `process.cwd()`.
- Null safety: `?.`, `??` (not `||` for numbers and empty strings), `??=`.
- Dates: store UTC ISO strings or epoch ms; format with `Intl.DateTimeFormat`.
- Never `eval`, `new Function`, or `child_process.exec` with user text. Use `execFile` / `spawn` with an argv array.
- Throw `Error` instances with a message saying what failed; never throw strings.
- Env: read once in a config module; fail fast naming the missing var.

## Patterns
```ts
const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
const data: unknown = await res.json();
```
```ts
type User = { id: string; name: string };

function isUser(v: unknown): v is User {
  if (typeof v !== "object" || v === null) return false;
  const u = v as Record<string, unknown>;
  return typeof u.id === "string" && typeof u.name === "string";
}
```
```ts
import { readFile } from "node:fs/promises";

async function loadConfig(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (err) {
    throw new Error(`read config ${path}: ${(err as Error).message}`, { cause: err });
  }
}
```

## Gotchas
- `0.1 + 0.2 !== 0.3`; money in integer cents or a decimal library.
- `sort()` mutates and sorts numbers as strings: `[...arr].sort((a, b) => a - b)`.
- `typeof null === "object"`; use `Array.isArray` for arrays.
- CJS vs ESM: `require` of an ESM-only package fails; `__dirname` does not exist in ESM (`import.meta.dirname`).
- Unhandled promise rejection crashes Node — find the missing `await`.
- `process.exit()` can cut buffered stdout; set `process.exitCode` and return instead.
- `JSON.parse(JSON.stringify(x))` loses `Date`, `Map`, `Set`, `undefined`; use `structuredClone`.
- Unpinned dependencies: the lockfile is the source of truth; commit it and install frozen.
- `parseInt("08")` without radix; pass `10`, or `Number()` after validation.
- `Array.from({ length: n }, (_, i) => ...)` is the clean way to build index ranges.

## Tests
- Repo has vitest / jest / node:test -> use it. None -> `node --test` (zero dependency).
- Test pure functions plus one real path: start the server, call it, assert status + body.

## Done means
- `npx tsc --noEmit` clean (TS repos)
- test command passes; report counts
- entry point actually ran (exact command + output)
