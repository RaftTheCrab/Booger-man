# iOS

**Pick when:** ios, ipa, xcode, `.xcodeproj`, `.xcworkspace`, simulator, simctl, testflight, app store, `Info.plist`, swiftui app, uikit, storyboard, "iphone app".
Cross-platform JS (Expo / React Native) -> `tools/crossmobile.md`. Flutter -> `tools/dart.md`. Plain Swift package / CLI -> `tools/swift.md`.

## Check tools
`xcodebuild -version` · `xcrun simctl list devices available` · `swiftlint version` (if used) · `pod --version` (if `Podfile` exists)
Xcode runs only on macOS. On Windows/Linux you can still edit Swift/plist/asset files and write tests, but build/run/simulator is an environment gap — say so; never claim a simulator run that did not happen.

## Shape
- Open the `.xcworkspace` when CocoaPods is used, otherwise the `.xcodeproj`. Find schemes with `xcodebuild -list -project App.xcodeproj` (or `-workspace`).
- Follow the repo: SwiftUI or UIKit, deployment target, Swift concurrency vs completion handlers, dependency manager (SPM / CocoaPods). Never migrate UI frameworks or bump the deployment target unasked.
- Source layout: feature folders (`Features/Profile/...`) or `Views/` + `Models/` + `Services/` — match the repo. App entry is `@main`.
- `Info.plist` (or build settings `INFOPLIST_KEY_*`): every permission needs a usage string (camera, photo library, location, notifications, tracking). Missing string = crash the moment the prompt appears.
- Secrets: none in the bundle. Client calls your own backend; tokens in Keychain.
- Signing: team + bundle id per target. Device builds, archives, TestFlight and App Store uploads need the user's Apple account — ask before touching signing.

## Commands
Build simulator: `xcodebuild -scheme App -destination 'platform=iOS Simulator,name=iPhone 16' build`
Find a real destination name: `xcodebuild -showdestinations -scheme App`
Test: `xcodebuild test -scheme App -destination 'platform=iOS Simulator,name=iPhone 16'` · one test: `-only-testing:AppTests/ParserTests/testParse`
Boot simulator + run: `xcrun simctl boot "iPhone 16"` · `open -a Simulator` · install `xcrun simctl install booted <.app path>` · launch `xcrun simctl launch booted <bundle-id>`
Screenshot: `xcrun simctl io booted screenshot shot.png`
Logs: `xcrun simctl spawn booted log stream --level debug --predicate 'process == "App"'`
Pods: `pod install` (then open `.xcworkspace`) · SPM: `xcodebuild -resolvePackageDependencies -scheme App`
Lint: `swiftlint lint --strict` (if installed) · format: `swift-format lint -r Sources` (if installed)
Noise control: add `-quiet` or `-derivedDataPath build` (so artifacts are local and greppable).

## Rules that prevent bugs
- UI work on `@MainActor`. Views: `@State` for local state, `@StateObject` / `@Observable` (iOS 17+ only) for owned models, `@Environment` for shared values, `@Bindable` for bindings into observable models.
- Async: `.task { }` for view-lifecycle work (auto-cancels), `Task { }` for user actions, `await MainActor.run { }` or an isolated function before touching UI from background work.
- No force unwraps / `try!` / `as!` outside tests. `guard let` early exits.
- Permissions: request at the moment of use, check the current status first, handle denial with a clear next step (Settings link via `UIApplication.openSettingsURLString`); never request on launch without context.
- Networking: `URLSession` + `Codable`, timeouts on requests, check `HTTPURLResponse.statusCode`, map errors to user text; HTTPS only (ATS blocks cleartext).
- Offline: cache last good response (URLCache or repo's store), show stale data + retry affordance; optimistic update + rollback on failure; retry idempotent GETs with backoff.
- Lists: `List` / `LazyVStack` with stable `Identifiable` ids; `ForEach` without ids on dynamic data causes glitches.
- Accessibility: `.accessibilityLabel`, `.accessibilityHint` on icon-only buttons, Dynamic Type via semantic fonts (`.font(.body)`, not fixed sizes), 44pt minimum touch targets, contrast 4.5:1, respect Reduce Motion (`@Environment(\.accessibilityReduceMotion)`).
- Layout: text wraps + scales, safe areas respected, dark mode via semantic colors/asset variants, no hard-coded light backgrounds (`Color(.systemBackground)`).
- Localization: user-facing text in `Localizable.xcstrings` / `String(localized:)`, not string literals scattered in views (for new strings, at least keep them in one place).
- Lifecycle: clean up observers/timers in `deinit` / `.onDisappear`, cancel `Task`s; retain cycles in closures need `[weak self]`.
- Keychain (`kSecClassGenericPassword`) for tokens; `UserDefaults` is not secure.

## Patterns
```swift
@MainActor
@Observable
final class ItemsModel {
    var items: [Item] = []
    var loading = false
    var error: String?

    private let api: API
    init(api: API = .live) { self.api = api }

    func load() async {
        loading = true
        defer { loading = false }
        do {
            items = try await api.items()
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }
}

struct ItemsView: View {
    @State private var model = ItemsModel()

    var body: some View {
        List(model.items) { item in Text(item.title) }
            .overlay { if model.loading { ProgressView() } }
            .task { await model.load() }
            .refreshable { await model.load() }
    }
}
```
```swift
func items() async throws -> [Item] {
    var req = URLRequest(url: baseURL.appending(path: "v1/items"))
    req.timeoutInterval = 10
    let (data, res) = try await URLSession.shared.data(for: req)
    guard let http = res as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
        throw APIError.badStatus((res as? HTTPURLResponse)?.statusCode ?? -1)
    }
    return try JSONDecoder.api.decode([Item].self, from: data)
}
```
```swift
Button {
    Task { await model.load() }
} label: {
    Label("Retry", systemImage: "arrow.clockwise")
}
.frame(minWidth: 44, minHeight: 44)
.accessibilityHint("Reloads the list")
```

## Gotchas
- Simulator vs device: arm64 simulator on Apple Silicon, x86_64 on Intel; prebuilt frameworks without simulator slices fail to link.
- Signing errors (`No profiles for ...`, `requires a development team`) are account issues — ask the user; don't flip `CODE_SIGNING_ALLOWED=NO` as a fix for device builds (OK for simulator builds).
- `@Observable` requires iOS 17 deployment target; on older targets use `ObservableObject` + `@Published`.
- `xcodebuild` destination name must match `-showdestinations` output ("iPhone 16" vs "iPhone 16 Pro"); unknown device is a common failure.
- Simulator boot failures: `xcrun simctl shutdown all` then boot again; stale DerivedData -> `xcodebuild clean` or a fresh `-derivedDataPath`.
- Info.plist keys set in build settings vs the file: both exist in some projects; edit the one the project actually uses.
- ATS blocks `http://localhost` unless exception; simulator can reach host's localhost directly, a physical device cannot (use LAN IP).
- Background tasks are heavily restricted; do not promise background sync without `BGTaskScheduler` + capabilities.
- Store review: no hidden permissions, no tracking without ATT prompt + `NSUserTrackingUsageDescription`, account deletion requirement if the app has sign-up (App Store guideline 5.1.1(v)).

## Tests
- XCTest / swift-testing targets wired in the scheme; run with `xcodebuild test` on a simulator. UI tests in `UITests` need the simulator too.
- Test models/services with a fake API, plus one real request against a local stub server when the network layer changed.

## Done means
- `xcodebuild build` passes for a simulator destination
- `xcodebuild test` passes; SwiftLint clean if configured
- app installed + launched in the simulator and a screenshot looked at (if on macOS); on other hosts state "simulator run not possible here"
- report exact scheme, destination and results
