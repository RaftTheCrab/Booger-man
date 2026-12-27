# Lua

**Pick when:** lua, `.lua`, luajit, `love2d`, LÖVE game, neovim config (`init.lua`, plugin spec), roblox luau, `busted`, luacheck.

## Check tools
`lua -v` (`lua5.4`, `lua5.3`, `luajit -v` — version matters: integer division `//`, `<const>`/`<close>` need 5.4) · `luacheck --version` · `busted --version`
Neovim: `nvim --version` (LuaJIT 2.1, Lua 5.1 semantics: no `//`, no goto? goto exists in 5.2+ and LuaJIT) · LÖVE: `love --version` · Roblox runs Luau inside Studio/Rojo.

## Shape
- Neovim config: `~/.config/nvim/init.lua` + `lua/<plugin>/` modules; `require("plugin.module")`. Use `vim.keymap.set`, `vim.o` / `vim.opt`, `vim.api.nvim_create_autocmd`. Lazy-load plugins.
- LÖVE game: `main.lua` with `love.load`, `love.update(dt)`, `love.draw`, `conf.lua` for config. Run with `love .`.
- Roblox (Luau): Scripts in `ServerScriptService` / `StarterPlayerScripts`; `game:GetService("Players")`; `task.wait(1)` (not deprecated `wait`); `--!strict` for typed Luau; sync with Rojo if the repo has `default.project.json`.
- Standalone script: one `.lua` file, `local` everything, exit with `os.exit(code)`.
- Add libs with LuaRocks (`luarocks install`) or the repo's plugin manager — ask first.

## Commands
Run: `lua script.lua` · `luajit script.lua` · `love .` · `nvim` (reload config with `:source $MYVIMRC` or restart)
Neovim headless check: `nvim --headless -u NONE -l script.lua` (runs the file, prints, exits) · config sanity: `nvim --headless "+checkhealth" +qa`
Syntax: `luac -p file.lua` · `luajit -bl file.lua >/dev/null` (syntax by compile)
Lint: `luacheck .` · Format: `stylua --check .` (if installed)
Tests: `busted` · one file: `busted spec/parser_spec.lua`

## Rules that prevent bugs
- `local` on every variable and function; globals are a bug unless it is a module export (Neovim global options, LÖVE callbacks).
- Arrays are 1-based. `#t` is reliable only for sequences without holes; keep arrays dense.
- Tables: `pairs` for maps (unordered), `ipairs` for arrays (stops at first nil), numeric `for i = 1, #t` when you need the index.
- `nil` in the middle of an array breaks `#t`; use a sentinel (`false`, `0`) or a separate count.
- Multiple returns: only the last expression in an argument list expands (`f(g())`); wrap others in parentheses to truncate (`print((g()))`).
- Comparisons do not coerce: `1 == "1"` is false; `~=` is not-equal. Only `nil` and `false` are falsy — `0` and `""` are truthy!
- `x = y or default` fails when `y` can legitimately be `false`; check `if y == nil then`.
- Errors: `error("message", 2)` (level 2 points at the caller); `assert(cond, "msg")`; `pcall(fn, ...)` returns `ok, err`; `xpcall(fn, handler)` for stack traces.
- Resources: close files/connections; `local f = assert(io.open(path, "r"))`; read with `f:read("a")`.
- Strings: `..` concat, `string.format("%d %q", n, s)`, `table.concat(list, ",")` for loops. Lua patterns are not regex: magic chars `^$()%.[]*+-?` — escape with `%` (`%%`, `%.`).
- Modules: return a table at the bottom of the file; avoid mutating `_G`.
- Integer/float: Lua 5.3+ distinguishes them; `5 / 2 == 2.5`, `5 // 2 == 2`, `math.type(1)` is `"integer"`. Money: integer cents.

## Patterns
```lua
local M = {}

function M.split(s, sep)
  local out = {}
  for part in string.gmatch(s, "([^" .. sep .. "]+)") do
    out[#out + 1] = part
  end
  return out
end

function M.load_json(path, decode)
  local f, err = io.open(path, "r")
  if not f then return nil, err end
  local body = f:read("a")
  f:close()
  local ok, data = pcall(decode, body)
  if not ok then return nil, "bad json in " .. path .. ": " .. tostring(data) end
  return data
end

return M
```
```lua
-- Neovim: keymap + autocmd, guarded
local map = vim.keymap.set
map("n", "<leader>ff", "<cmd>Telescope find_files<CR>", { desc = "Find files" })
vim.api.nvim_create_autocmd("TextYankPost", {
  group = vim.api.nvim_create_augroup("highlight_yank", { clear = true }),
  callback = function() vim.hl.on_yank({ timeout = 150 }) end,
})
```
```lua
-- busted spec
describe("split", function()
  it("splits on commas", function()
    assert.same({ "a", "b", "c" }, split("a,b,c", ","))
  end)
end)
```

## Gotchas
- Global typo (`lcoal x = 1`) creates a global silently; `luacheck` catches it. Put `--luacheck: globals love` style comments only where the host injects globals.
- Method call `obj.fn(self)` vs `obj:fn()`: colon passes `self`; mixing them gives `attempt to index a nil value (local 'self')`.
- `#t` on a table with `nil` holes is any boundary; `table.remove` shifts elements (O(n)).
- `table.sort` with an inconsistent comparator throws "invalid order function"; keep `<` strict.
- Shared table references: `local b = a` aliases; `table.move` / a manual copy for a shallow clone; nested tables need a deep copy function.
- Lua 5.1 (LuaJIT): no `//`, no integer subtype, no `goto`? (goto exists in LuaJIT); `#` and `unpack` (global in 5.1, `table.unpack` in 5.2+).
- `os.execute` / `io.popen` take a shell string: never pass user text; quote or avoid.
- Neovim: `vim.fn.*` is Vimscript functions (slow-ish, 0-based? no, Vimscript is 1-based; `vim.api` uses 0-based rows/cols — check indexing).
- Roblox is Luau, not stock Lua: types, `continue`, generalized iteration `for i, v in t do`, `task.*`; `lua` binary tests do not apply.
- Errors in `love.update` repeat every frame; print once or guard.

## Tests
- busted for standalone libs and Neovim plugins (`busted` with a `busted` runner or `nvim --headless -l` smoke test).
- Plain `assert` script when busted is unavailable: `lua tests.lua` printing `ok` lines and exiting 1 on failure.

## Done means
- `luacheck .` clean (or warnings explained), `luac -p` / `stylua --check` clean
- tests pass, or the script/game/config ran (headless `nvim -l`, `love .`) and printed the expected result
- report exact command + output
