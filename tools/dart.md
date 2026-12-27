# Dart / Flutter

**Pick when:** dart, `.dart`, flutter, `pubspec.yaml`, widget, `flutter run`, `flutter build`, `flutter test`, `dart test`, "mobile app in flutter", "flutter web".
Cross-platform JS mobile (Expo / React Native) -> `tools/crossmobile.md`. Native Android -> `tools/android.md`, native iOS -> `tools/ios.md`.

## Check tools
`dart --version` · `flutter --version` · `flutter doctor -v` (shows missing SDKs / devices / licenses)
Native builds need the platform SDK: Android SDK for APK, Xcode on macOS for iOS, Chrome for web.

## Shape
- Existing Flutter app: follow `lib/`, `test/`, routing (`go_router` / Navigator) and state management (Riverpod / Bloc / Provider) already in `pubspec.yaml`. Never add a second state library.
- New Flutter app inside a repo: `flutter create --project-name <name> --platforms android,ios,web <dir>`; skip its git init if it creates `.git` in the repo root (Flutter does not, but check).
- New Dart package: `dart create -t package name` (or `-t console` for a CLI) -> `lib/`, `bin/`, `test/`.
- Add a dependency: `flutter pub add <pkg>` / `dart pub add <pkg>` (ask first), commit `pubspec.lock` for apps.

## Commands
Deps: `flutter pub get` · `dart pub get`
Analyze / format: `flutter analyze` · `dart analyze` · `dart format .` · `dart format --output=none --set-exit-if-changed .`
Tests: `flutter test` · one file: `flutter test test/widget_test.dart` · `dart test`
Run: `flutter run -d chrome` (web preview) · `flutter run -d <device-id>` (`flutter devices` lists them) · `dart run bin/app.dart` · `dart run`
Build: `flutter build web` · `flutter build apk --debug` · `flutter build appbundle --release` (Android signing needed) · `flutter build ios` (macOS only)
Apply fixes: `dart fix --apply`

## Rules that prevent bugs
- Null safety: no `!` outside tests/initialized-late; use `?.`, `??`, `if (x case final v?)`, or early return.
- `final` by default; `const` constructors wherever possible (huge rebuild savings). `late` only for fields set before first read (initState / DI).
- Sealed classes + exhaustive `switch` expressions for state (`sealed class Load<T>` with `Ok` / `Fail`).
- Async: `Future` / `Stream` with `async` / `await`; never leave a Future unawaited silently (`unawaited(f)` when intentional). Catch via `try/catch (e, st)` around awaits.
- HTTP: `http` / `dio` with `connectTimeout` + `receiveTimeout`; check status code before decoding; `jsonDecode` output is `dynamic` — validate before casting.
- Widgets: `StatelessWidget` first; `StatefulWidget` + `setState` for local state. After any `await` in a `State`, check `if (!mounted) return;` before using `context`.
- Lists: `ListView.builder` for long lists; stable `Key`s (`ValueKey(item.id)`) on reorderable/dynamic children.
- Dispose controllers (`TextEditingController`, `AnimationController`, `ScrollController`, `FocusNode`) in `dispose()`.
- Keep `build()` pure and cheap: no network/IO, no heavy allocation, extract widgets instead of 300-line build methods.
- Layout overflow: wrap in `Expanded` / `Flexible`, `SingleChildScrollView`, `Wrap`; test at 320px width and `textScaleFactor: 2.0`.
- Theming: `Theme.of(context)` / `ColorScheme.fromSeed`; dark mode via `ThemeMode.system`; no hard-coded `Colors.x` sprinkled in widgets (use theme tokens).
- Accessibility: `Semantics` / `tooltip` on icon buttons, min 48x48dp touch targets, contrast 4.5:1, respect reduced motion (`MediaQuery.disableAnimationsOf(context)`).
- Safe areas: `SafeArea` / `MediaQuery.paddingOf(context)`; bottom nav and sheets respect insets.
- Network failures: retry with backoff, optimistic update + rollback, offline cache (per repo: `shared_preferences` / `hive` / `sqflite` / Riverpod cache). Never store tokens in plain `shared_preferences` — use `flutter_secure_storage`.
- Secrets: no API keys in the Dart bundle (`String.fromEnvironment` is still extractable). Client calls your own backend.

## Patterns
```dart
sealed class Load<T> {
  const Load();
}

class Ok<T> extends Load<T> {
  const Ok(this.value);
  final T value;
}

class Fail<T> extends Load<T> {
  const Fail(this.message);
  final String message;
}
```
```dart
Future<List<User>> fetchUsers(http.Client client, Uri url) async {
  final res = await client.get(url).timeout(const Duration(seconds: 10));
  if (res.statusCode != 200) {
    throw HttpException('GET $url -> ${res.statusCode}');
  }
  final data = jsonDecode(res.body);
  if (data is! List) throw const FormatException('expected a list');
  return data.whereType<Map<String, dynamic>>().map(User.fromJson).toList();
}
```
```dart
class CounterPage extends StatefulWidget {
  const CounterPage({super.key});
  @override
  State<CounterPage> createState() => _CounterPageState();
}

class _CounterPageState extends State<CounterPage> {
  int count = 0;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Counter')),
      body: Center(child: Text('$count', style: Theme.of(context).textTheme.headlineMedium)),
      floatingActionButton: FloatingActionButton(
        tooltip: 'Add one',
        onPressed: () => setState(() => count++),
        child: const Icon(Icons.add),
      ),
    );
  }
}
```

## Gotchas
- `int / int` returns `double` (`1 / 2 == 0.5`); use `~/` for integer division.
- `const` widgets with a non-const argument are a compile error; drop `const` at the right level, not everywhere.
- Hot reload does not re-run `initState` / `main` / field initializers; hot restart (Shift+R) when state init changed.
- `jsonDecode` numbers: `1` is `int`, `1.0` is `double`; an `as double` cast on an `int` fails — use `(v as num).toDouble()`.
- `dart:io` does not exist on web: guard with `kIsWeb` or conditional imports.
- `BuildContext` across async gaps triggers `use_build_context_synchronously`; check `mounted`.
- Changing `pubspec.yaml` assets/fonts requires a restart, not hot reload.
- iOS/Android folder config (`Info.plist` usage strings, `AndroidManifest.xml` permissions) is not managed by Flutter — edit per platform and check `tools/ios.md` / `tools/android.md`.
- `flutter test` widget tests run with a fake clock: `tester.pumpAndSettle()` hangs on infinite animations/spinners; use `pump(Duration)`.
- First build downloads Gradle/Android deps and can take minutes; don't mistake slow for broken.

## Tests
- `flutter test` for widgets (pump a widget, find by text/key, tap, expect) + unit tests for pure logic; `dart test` for non-Flutter packages.
- One golden / smoke test per main screen helps catch layout overflow thrown as test failure.

## Done means
- `flutter analyze` (or `dart analyze`) clean
- `dart format --output=none --set-exit-if-changed .` clean
- `flutter test` passes
- app actually ran: web (`flutter run -d chrome`) or a device/simulator; if none available, say so plainly
