# Zig

**Pick when:** zig, `.zig`, `build.zig`, `build.zig.zon`, "zig build", zig fmt, comptime, allocator.

## Check tools
`zig version` FIRST. Zig's std API changes between minor versions (0.11 -> 0.12 -> 0.13 -> 0.14 -> 0.15 each moved APIs). Write code against the installed version, not memory. If the repo pins a version (`.zigversion`, CI matrix, README), use that version.

## Shape
- Existing project: follow `build.zig`, module layout, `build.zig.zon` dependencies. Never swap the build system.
- New project inside a repo: `zig init` creates `build.zig`, `build.zig.zon`, `src/main.zig`, `src/root.zig`. If `zig init` made a nested `.git`, remove that nested folder — a repo inside a repo breaks checkpoints.
- Layout: `src/main.zig` (or `src/<name>.zig`), `src/root.zig` for library exports, tests next to code in `test "..."` blocks plus `tests/` integration.
- Dependencies via `build.zig.zon` + `b.dependency(...)` in `build.zig`; stdlib first.

## Commands
`zig build` · `zig build run -- args` · `zig build test` · `zig test src/main.zig`
Optimize modes: `-Doptimize=Debug` (default, safety on) · `ReleaseSafe` (fast + safety checks) · `ReleaseFast` (no safety, smallest) · `ReleaseSmall`
Format: `zig fmt --check .` (fails on diff) · `zig fmt .` to fix
Target/cross: `-Dtarget=x86_64-linux-gnu` · `-Dcpu=baseline` for portable binaries
Cache clean (only if builds are truly stale): `zig build --summary all` first to see what ran.
Debug: `zig build` then `gdb ./zig-out/bin/app` / `lldb`; safety panics print a stack trace with line numbers — read it before guessing.

## Rules that prevent bugs
- Allocate explicitly: every function that allocates takes `allocator: std.mem.Allocator`. No hidden global allocator.
- Free with `defer allocator.free(buf)` right after the allocation; `errdefer` for cleanup on the error path. `defer` runs LIFO at scope exit.
- In tests use `std.testing.allocator` — it reports leaks and double frees at test end. Treat any leak output as a failure.
- Errors are explicit error unions: `fn parse(s: []const u8) !u32`. Handle with `try` (propagate), `catch |err| switch (err) { ... }`, or `unreachable` only when truly impossible.
- Narrow error sets on public functions where it clarifies: `error{ InvalidInput, OutOfMemory }!T`.
- Optionals: `?T`, unwrap with `orelse`, `if (x) |v| { ... }`, `while (it.next()) |item| { ... }`. Never `.?` unless proven present.
- `const` by default, `var` only when mutated (unused `var` is a compile error: "local variable is never mutated").
- Slices, not pointers: `[]const u8` for read-only bytes/strings, `[]T` for mutable. `[*]T` only for C interop / manual pointer math.
- Casts are explicit: `@intCast`, `@floatFromInt`, `@intFromFloat` (check range first — `@intFromFloat` on NaN/out-of-range is UB). Integer overflow traps in Debug/ReleaseSafe.
- Unused parameters/vars are compile errors: discard with `_ = x;` or name the param `_`.
- `switch` must be exhaustive; use `else => unreachable` only when the compiler cannot know.
- Comptime for generics/tables (`fn Vec(comptime T: type) type`), not for hiding runtime work.
- C interop via `@cImport({ @cInclude("foo.h"); })` and `exe.linkLibC(); exe.addIncludePath(...)`.
- No `unreachable` on user input, no `@ptrCast` without alignment proof.

## Patterns
```zig
const std = @import("std");

pub fn parseAge(raw: []const u8) error{ Empty, Invalid }!u32 {
    const s = std.mem.trim(u8, raw, " \t\r\n");
    if (s.len == 0) return error.Empty;
    return std.fmt.parseInt(u32, s, 10) catch error.Invalid;
}

test "parseAge" {
    try std.testing.expectEqual(@as(u32, 42), try parseAge(" 42 "));
    try std.testing.expectError(error.Empty, parseAge("   "));
    try std.testing.expectError(error.Invalid, parseAge("abc"));
}
```
```zig
fn readAll(allocator: std.mem.Allocator, path: []const u8) ![]u8 {
    const file = try std.fs.cwd().openFile(path, .{});
    defer file.close();
    return try file.readToEndAlloc(allocator, 1 << 24);
}

test "readAll" {
    const allocator = std.testing.allocator;
    const data = try readAll(allocator, "README.md"); // path relative to the package root
    defer allocator.free(data);
    try std.testing.expect(data.len > 0);
}
```
```zig
var gpa = std.heap.GeneralPurposeAllocator(.{}){};
defer _ = gpa.deinit();
const allocator = gpa.allocator();
```

## Version churn to check before writing
- Allocator naming: `std.heap.GeneralPurposeAllocator` was renamed `std.heap.DebugAllocator` in 0.14 (`GeneralPurposeAllocator` kept as deprecated alias for a while).
- `std.ArrayList`: before 0.15 it is managed (`std.ArrayList(T).init(allocator)`); 0.15+ makes it unmanaged-style (`var list: std.ArrayList(T) = .empty;` and pass the allocator to `append(allocator, x)`), with `std.ArrayListUnmanaged` removed. Check `zig version` and the matching std source in `$(zig env | ...)` / installed lib dir.
- Writer / Reader IO changed in 0.15 (`std.Io.Writer`, `std.fs.File.stdout().writer(&buf)`); older code used `std.io.getStdOut().writer()`.
- `std.Build` API (`b.addExecutable(.{ .name = ..., .root_module = ... })` in 0.14+) differs from 0.12/0.13 (`.root_source_file = b.path("src/main.zig")`).
- When unsure: read the installed std lib file for the exact signature instead of guessing.

## Gotchas
- `zig build test` only runs test blocks that are referenced from `build.zig` (root module) or imported; a new file with tests must be imported (`_ = @import("foo.zig");` in the root or a `test { _ = @import(...); }` block; `std.testing.refAllDecls`).
- Memory leaks in a long-running loop: arena per request (`std.heap.ArenaAllocator.init(backing)`) + `defer arena.deinit()`.
- Slicing past bounds, out-of-bounds index, and integer overflow panic in safe modes — catch them in dev before shipping ReleaseFast.
- `@intCast` from a wider signed int can panic on negative; validate first.
- String formatting: `std.fmt.allocPrint(allocator, "{d} items", .{n})` and free the result. `{s}` for strings, `{d}` for ints, `{}` any.
- `std.debug.print` writes to stderr and is fine for diagnostics; stdout for real output (see 0.15 writer changes above).
- Pointer alignment with `@alignCast`; packing/ABI structs need `extern struct` / `packed struct`.
- `build.zig.zon` hash for a dependency (`zig fetch --save <url>` generates it); do not hand-type hashes.

## Tests
- `test "name" { ... }` blocks next to the code, run by `zig build test`. Use `std.testing.expectEqual`, `expectEqualStrings`, `expectError`, `expectApproxEqAbs`.
- Table-driven tests: loop over a `const cases = [_]struct { in: [], want: ... }{ ... };`.

## Done means
- `zig fmt --check .` clean
- `zig build` and `zig build test` pass, no leak reports from `std.testing.allocator`
- binary ran with real args (`zig build run -- ...`) and printed the expected output; report commands + zig version
