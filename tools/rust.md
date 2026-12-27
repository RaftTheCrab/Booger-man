# Rust

**Pick when:** `.rs`, `Cargo.toml`, cargo, crate, borrow checker, "cannot borrow".

## Check tools
`rustc --version` · `cargo --version`

## Shape
- New project inside an existing repo: `cargo new --vcs none name` (no nested git) or `cargo new --lib --vcs none name`.
- Binary: `src/main.rs`. Library: `src/lib.rs`. Both: `src/lib.rs` + thin `src/main.rs`.
- Modules: `src/foo.rs` (or `src/foo/mod.rs`); re-export the public API from `lib.rs`.

## Commands
`cargo check` (fast feedback) · `cargo build` · `cargo run -- args` · `cargo test` · `cargo fmt` · `cargo clippy --all-targets -- -D warnings` · `cargo build --release`
Add dep: `cargo add <crate>` (prefer std first; ask before heavy deps).

## Rules that prevent bugs
- Errors: `Result<T, E>`. Apps -> `anyhow::Result<()>` + `.context("what failed")`. Libs -> `thiserror` or a hand-written error enum. Propagate with `?`.
- No `.unwrap()` / `.expect()` outside tests or provably safe spots (e.g. after a length check). If truly unreachable, `expect("why safe")`.
- Strings: `&str` for params, `String` for owned/stored. Return `&str` slices, not `&String`.
- Ownership: borrow first, move when done, `clone()` last resort (not the first fix).
- Iterators over index loops: `.iter()`, `.map()`, `.filter()`, `.collect()`, `.enumerate()`.
- Derive `Debug, Clone, PartialEq` as needed. Errors implement `Display` (+ `std::error::Error`).
- Make invalid states unrepresentable: enums for modes, newtypes for ids and units.

## Patterns
```rust
fn read(path: &Path) -> anyhow::Result<String> {
    let text = std::fs::read_to_string(path)
        .with_context(|| format!("read {}", path.display()))?;
    Ok(text)
}
```
```rust
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn handles_empty() { assert_eq!(parse(""), 0); }
}
```
```rust
let total: u64 = nums.iter().filter(|&&n| n > 0).sum();   // no index loop
```

## Gotchas
- Borrow conflict ("cannot borrow `x` as mutable because it is also borrowed as immutable"): copy/collect the read value, scope the borrow, or split struct fields. Don't slap `clone()` everywhere.
- `fn f(s: String)` forces the caller to move or clone; use `&str`.
- Integer overflow panics in debug, wraps in release. Use `checked_*` / `saturating_*` for untrusted math.
- `?` only works when the function returns `Result` or `Option`.
- Unused warnings are bugs waiting. Clean clippy; fix or narrowly `#[allow(..., reason = "...")]` instead of blanket allows.
- Run `cargo fmt` before done; formatting noise hides real changes.
- Don't `std::process::exit` deep in a lib; return the error up.

## Done means
- `cargo fmt --check` clean
- `cargo clippy --all-targets -- -D warnings` clean
- `cargo test` passes
- report commands + counts
