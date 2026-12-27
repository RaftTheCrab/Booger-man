# Website

**Pick when:** html, css, js, ts, react, next, vite, landing page, web app, frontend, "page", "site", "web".

## Choose the smallest stack that fits
1. Repo already has a stack (`package.json`, lockfile, framework) -> use it. Never swap stacks unasked.
2. One static page / small site -> `index.html` + `styles.css` + `app.js`. No build, no deps.
3. Interactive SPA -> Vite: `npm create vite@latest name -- --template react-ts` (or `vanilla-ts` for plain TS).
4. Routes, server rendering, API routes -> Next.js App Router (`npx create-next-app@latest`).
5. Looks are a real part of the ask -> also read `tools/design.md`.

Package manager: follow the lockfile (`package-lock.json` -> npm, `pnpm-lock.yaml` -> pnpm, `yarn.lock` -> yarn). Don't mix.

## Commands
`npm install` · `npm run dev` · `npm run build` · `npm run lint` · `npm test`
Vite for cloud previews: `server: { host: true, allowedHosts: true }` in `vite.config.ts`.
Static page quick look: `npx serve .` or open `index.html` directly.

## Rules that prevent bugs
- Semantic HTML: `<button>` for actions, `<a href>` for navigation, `<label for>` on inputs, `alt` on images, one `<h1>` per page.
- DOM writes with `textContent`, not `innerHTML`, for any user/dynamic data (XSS).
- `fetch` always checks `res.ok` and catches:
```js
const res = await fetch(url);
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const data = await res.json();
```
- Forms: `e.preventDefault()` on submit; disable the button while pending; show the error next to the field.
- Assets: relative paths that survive the build; never assume `file://`.
- Env vars: Vite `import.meta.env.VITE_*`, Next `process.env.NEXT_PUBLIC_*`. Never put secrets in frontend env.
- SSR (Next): `window` / `document` / `localStorage` only inside effects or `"use client"` components.
- State: keep it local until two distant components need it; then lift it or use the store already in the repo.
- CSS: custom properties for tokens (`--color-bg`, `--space-2`), flex/grid, mobile-first media queries.

## Verify (not optional)
1. `npm run build` passes (real exit status).
2. Run dev/preview server, open in a browser at phone width 390 and desktop width 1280.
3. Look: overflow, clipped text, overlap, low contrast, broken buttons/links, console errors.
4. Click the main flow end-to-end. A passing build does not prove the page works.

No browser available? Say "not visually verified" plainly.

## Done means
- build passes, console clean
- main flow clicked through at 390 and 1280
- report what was checked
