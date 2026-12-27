# Swift

**Pick when:** swift, `.swift`, `Package.swift`, SwiftPM, "swift cli", "swift package", macOS command-line tool in Swift, `swift test`.
An iOS app (Xcode project, UIKit, SwiftUI screens, simulator, TestFlight) -> `tools/ios.md`.

## Check tools
`swift --version` · `swift package --version`
A Swift toolchain officially exists on macOS and Linux only (Linux lacks Apple frameworks). On Windows, say the gap; never fake a build.

## Shape
- Existing package: follow `Package.swift` targets and layout. Never convert it to an Xcode project (or back) unasked.
- New package inside a repo: `swift package init --type executable --name Name` (or `--type library`). Sources in `Sources/Name/`, tests in `Tests/NameTests/`. If init created a nested `.git`, remove that nested folder — a repo inside a repo breaks checkpoints.
- Library: mark public API `public`; everything else stays internal. One target per module.
- Deps via `Package.swift` `.package(url:from:)`, added only when needed.

## Commands
`swift build` · `swift run Name args` · `swift test` · `swift test --filter NameTests.testParse` · `swift package resolve`
Release: `swift build -c release`
Format/lint: `swift-format lint -r Sources Tests` (if installed); `swift-format -i -r Sources Tests` to fix
Debug: `lldb .build/debug/Name` -> `run`, `bt`, `frame variable`, `c`; or `print()` while iterating.

## Rules that prevent bugs
- No force unwrap `!` or `try!` outside tests. Use `guard let x = optional else { return }`, `if let`, `??`.
- Value types first: `struct` for data, `enum` for states, `class` only for identity or shared mutable state, `actor` for shared mutable concurrency.
- Errors: `enum MyError: Error` + `throws` / `try`; catch narrow; never an empty `catch {}`. `defer` for cleanup.
- Concurrency (Swift 5.9+): `async`/`await`; UI state `@MainActor`; launch with `Task { }`; parallel work with `TaskGroup`. Make types `Sendable`. No `Task.detached` without a reason.
- `let` by default, `var` only when mutated. `inout` for in-place helpers.
- Collections: `map` / `compactMap` / `filter` / `reduce`; `first(where:)` instead of manual loops.
- Strings: `String` counts grapheme clusters (`.count`), not bytes. Paths via `URL(fileURLWithPath:)`, never string concat.
- JSON: `Codable`; `CodingKeys` or `.convertFromSnakeCase`; dates with `.iso8601` strategy.
- `try?` only when the failure truly does not matter; otherwise `do/catch` and log or rethrow.

## Patterns
```swift
enum ParseError: Error, Equatable { case empty, badInt(String) }

func parseAge(_ raw: String) throws -> Int {
    let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else { throw ParseError.empty }
    guard let n = Int(trimmed), n >= 0 else { throw ParseError.badInt(raw) }
    return n
}
```
```swift
struct User: Codable, Sendable, Equatable {
    let id: String
    let name: String
}
```
```swift
func load(_ url: URL) async throws -> [User] {
    let (data, res) = try await URLSession.shared.data(from: url)
    guard let http = res as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
        throw URLError(.badServerResponse)
    }
    return try JSONDecoder().decode([User].self, from: data)
}
```

## Gotchas
- Retain cycles: a stored closure capturing `self` strongly leaks -> `[weak self]`. `[unowned self]` only when lifetime is guaranteed.
- `Task { }` inherits the actor context; updating UI from a background task needs `await MainActor.run { ... }` or a `@MainActor` function.
- Arrays are copy-on-write: copying a struct is cheap until either side mutates (then O(n)).
- `Int("12.3")` is nil; use `Double` when decimals are allowed.
- `Date` is absolute; format with `ISO8601DateFormatter`; calendar math with `Calendar`, not `TimeInterval` days.
- `NSRange` APIs use UTF-16 offsets (`utf16.count`), not `Character` counts.
- SwiftPM executable target name must match its folder under `Sources/`.
- `swift test` on Linux needs Foundation APIs that exist on Linux; Apple-only frameworks fail there.

## Tests
- XCTest (existing) or swift-testing (`import Testing`, `@Test func ...`) -> use whichever the package has.
- Async tests are `async throws`.

## Done means
- `swift build` clean
- `swift test` passes
- binary ran with real args; report commands + output
