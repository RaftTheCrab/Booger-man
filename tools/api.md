# API / Backend service

**Pick when:** api, backend, rest, graphql, endpoint, route, controller, auth, jwt, session, webhook, openapi, swagger, rate limit, crud, "backend for", "server route", "login endpoint".
Stack-specific build/test rules live in the language card (`tools/javascript.md`, `tools/python.md`, `tools/go.md`, ...); this card is the contract and safety layer on top.

## Contract first
- Resources are plural nouns: `GET /v1/items`, `GET /v1/items/{id}`, `POST /v1/items`, `PATCH /v1/items/{id}`, `DELETE /v1/items/{id}`. Version prefix (`/v1`) from day one.
- Methods keep their meaning: GET safe + no body changes, PUT full replace, PATCH partial, POST create/action, DELETE idempotent (204 or 200).
- Status codes mean what they say: 200 ok, 201 created (+ `Location`), 204 no content, 400 malformed, 401 unauthenticated, 403 not allowed, 404 missing, 409 conflict, 422 validation failed, 429 rate limited (+ `Retry-After`), 500 server bug. Never 200 with `{ "ok": false }`.
- One error shape everywhere: `{ "error": { "code": "invalid_email", "message": "email is not valid", "fields": { "email": "..." } } }`. `code` is stable and machine-readable; `message` is for humans.
- JSON field naming consistent across the API (camelCase or snake_case — match the repo). Dates ISO 8601 UTC (`2026-01-31T10:00:00Z`).
- Repo has OpenAPI / GraphQL schema -> update it in the same change as the code.

## Validation at the boundary
- Parse and validate every external input once: path params, query, body, headers. Use the stack's schema tool (zod / pydantic / go structs + validator / DataAnnotations) — reject unknown or oversized payloads.
- Limits: body size cap, page `limit` max (e.g. 100 default 20), string lengths, array lengths. Return 422 with field names.
- Never trust client ids for ownership: load the row `where id = ? and user_id = ?` (prevents IDOR).

## Auth & abuse
- Passwords: `argon2id` or `bcrypt` via a maintained library, never home-made hashing; never log them.
- Sessions: httpOnly + Secure + SameSite cookie, or short-lived access token + rotating refresh token. Logout invalidates server-side.
- Rate limit login / signup / password-reset / expensive endpoints per IP + account.
- Webhooks: verify HMAC signature + timestamp before doing anything, then respond 2xx fast and process async.
- CORS: explicit origin allowlist; never `*` together with credentials.
- Secrets from env, validated at boot (fail fast naming the missing var); never in code, logs or responses.

## Data & writes
- Parameterized queries only; SQL never built from strings with input.
- Multi-row writes inside a transaction; money as integer cents / `numeric`, never float.
- Creation endpoints that can be retried (payments, orders) accept an `Idempotency-Key` header and store the first response.
- Pagination: cursor-based (`?cursor=...&limit=...` -> `{ "items": [...], "nextCursor": "..." }`) for anything that grows; offset only for small admin tables.
- N+1: batch or join for lists; check query count on the main list endpoint.

## Reliability & observability
- Timeouts on every outbound call (connect + read). Retries only for idempotent calls, with exponential backoff + jitter; never retry POSTs blindly.
- Logs: structured (JSON), one line per request with method, path, status, duration, request id. Never log Authorization headers, cookies, passwords, tokens, full card numbers.
- `GET /healthz` -> 200 when the process can serve; ready check if the repo has one.
- Graceful shutdown: stop accepting, finish in-flight, close pools.
- Unknown route -> 404 JSON in the same error shape; wrong method -> 405; malformed JSON -> 400.

## Patterns
```ts
// framework-agnostic shape (Express/Fastify/Hono/Next route handler)
export async function getItem(req: Request, res: Response) {
  const id = req.params.id;
  if (!/^[a-z0-9_-]{1,64}$/.test(id)) return sendError(res, 400, "bad_id", "id is malformed");

  const item = await store.findForUser(id, req.user.id);
  if (!item) return sendError(res, 404, "not_found", "item does not exist");
  return res.json({ id: item.id, title: item.title, createdAt: item.createdAt.toISOString() });
}
```
```ts
function sendError(res: Response, status: number, code: string, message: string, fields?: Record<string, string>) {
  return res.status(status).json({ error: { code, message, ...(fields ? { fields } : {}) } });
}
```
```ts
// tests hit the real HTTP surface
const app = createApp({ store: testStore });
const res = await app.request("/v1/items/abc", { headers: { Authorization: `Bearer ${token}` } });
expect(res.status).toBe(200);
expect(await res.json()).toMatchObject({ id: "abc" });
```

## Gotchas
- Auth middleware order: body parser -> auth -> validation -> handler; a handler reading a user before auth runs is a 500 on anonymous requests.
- `401` vs `403`: no/expired credentials = 401; valid user lacking permission = 403.
- Mass assignment: never spread `req.body` into a model; pick allowed fields explicitly.
- JSON numbers: big ids (> 2^53) lose precision in JS clients -> send ids as strings.
- Webhook handlers that do slow work before replying time out at the sender and get retried -> enqueue + ack.
- Trimming/Unicode: normalize emails (trim + lowercase) before uniqueness checks; don't lowercase passwords.
- Race conditions on "check then insert": use a DB unique constraint and handle the conflict (409).
- Error leakage: stack traces and SQL errors go to logs, not to the client.
- Deleting a user/account with related rows: decide FK cascade vs soft delete before writing the endpoint.

## Tests
- Unit tests for validation + business rules; integration tests through the real router (real request/response, no mocked handler).
- For a running server: `curl -i` happy path + missing auth + bad body + not found, and paste status + body in the report.
- Boundary tests: empty body, wrong content-type, oversized page limit, duplicate create (409), expired token (401).

## Done means
- tests pass (unit + integration) and the changed endpoints were hit for real (status + body shown)
- error shape consistent on 400/401/404/422
- OpenAPI/schema updated if the repo keeps one; list endpoints checked for N+1
- report which endpoints ran, with commands + results
