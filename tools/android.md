# Android

**Pick when:** android, apk, aab, adb, `AndroidManifest.xml`, jetpack, compose, activity, fragment, viewmodel, emulator, logcat, play store, "android app", `build.gradle.kts` with android plugin.
JVM-only Kotlin (no Android plugin) -> `tools/kotlin.md`. Cross-platform JS (Expo / React Native) -> `tools/crossmobile.md`. Flutter -> `tools/dart.md`.

## Check tools
`java -version` (JDK 17 or 21 — match the repo's Gradle/AGP) · `./gradlew --version` (Windows: `gradlew.bat`) · `adb version` · `emulator -list-avds` · echo `$ANDROID_HOME` (Windows `%ANDROID_HOME%`)
SDK missing ("SDK location not found", no `ANDROID_HOME`) is an environment gap: report it, do not invent `local.properties` into the repo (it is machine-specific and must stay gitignored).

## Shape
- Follow the repo: single `:app` module or multi-module (`:core:*`, `:feature:*`); Compose or XML views; `build.gradle.kts` + `gradle/libs.versions.toml` version catalog. Never bump AGP / Gradle / Kotlin / Compose compiler unasked.
- `minSdk` / `targetSdk` / `compileSdk`: keep repo values. Code must compile against `minSdk` (no `Build.VERSION_CODES` APIs without version guards or `@RequiresApi`).
- Package layout: `ui/` (screens + components), `data/` (repository, api, db), `domain/` or `model/`, `di/` (Hilt/Koin if present). Keep Android imports out of pure logic so it stays unit-testable.
- Permissions belong in `AndroidManifest.xml` only when a feature needs them; new dangerous permissions require a runtime request in code.
- Never commit a keystore, `keystore.properties`, `local.properties`, or API keys in `BuildConfig`; read secrets from env/gradle properties at build time.

## Commands
Build debug APK: `./gradlew :app:assembleDebug` -> `app/build/outputs/apk/debug/app-debug.apk`
Unit tests (JVM, no device): `./gradlew :app:testDebugUnitTest` · one test: `--tests "com.app.ParserTest"`
Lint: `./gradlew :app:lintDebug`
Instrumented tests (need emulator/device): `./gradlew :app:connectedDebugAndroidTest`
Install + launch: `./gradlew :app:installDebug` · `adb install -r app/build/outputs/apk/debug/app-debug.apk` · `adb shell am start -n <pkg>/.MainActivity`
Devices/emulator: `adb devices` · `emulator -list-avds` · `emulator -avd <name>` · `flutter` projects no (see dart card)
Logs: `adb logcat -s <TAG>:V AndroidRuntime:E` · crash buffer `adb logcat -b crash -d`
Device -> local backend: `adb reverse tcp:8080 tcp:8080` (also `10.0.2.2` from the emulator is the host's localhost)
Release (Play): `./gradlew :app:bundleRelease` -> `app/build/outputs/bundle/release/app-release.aab` · APK: `:app:assembleRelease`
Debug: breakpoint via `./gradlew :app:installDebug` + Android Studio attach; from the CLI use logs and unit tests.

## Rules that prevent bugs
- Networking/disk off the main thread: coroutines with `Dispatchers.IO` (Retrofit/OkHttp execute on their own dispatcher); UI state collected with `collectAsStateWithLifecycle()`.
- State lives in a `ViewModel` (survives rotation); UI state = one immutable `UiState` data class via `StateFlow`; one-off events via `Channel`/`SharedFlow`, not StateFlow.
- Compose: hoist state, `rememberSaveable` for values that must survive process death, stable keys in `LazyColumn` (`items(list, key = { it.id })`), no side effects in composition (`LaunchedEffect` / `rememberCoroutineScope`), pass lambdas not ViewModels down.
- Views (XML): ViewBinding, `lifecycleScope` / `repeatOnLifecycle`, clear adapters' listeners in `onDestroyView`, no `findViewById` in new code.
- Strings in `res/values/strings.xml` with placeholders and `<plurals>`; no hard-coded user-facing text in Kotlin (lint error). Icons need `contentDescription` (or `null` only when decorative).
- Touch targets at least 48dp, contrast 4.5:1, text scales with system font size (use `sp`, not `dp` for text), edge-to-edge with `Scaffold` inner padding / `WindowInsets`.
- Offline + flaky network: repository layer caches to Room (or DataStore for small values), exposes Flow; optimistic update + rollback on failure; retry with exponential backoff only for idempotent GETs; show a connectivity banner.
- Persistence: Room for structured data (migrations are real — never edit an applied migration, add a new one), DataStore for key-values, `EncryptedSharedPreferences` / Keystore-backed storage for tokens. Never store tokens in plain SharedPreferences.
- Background work: `WorkManager` for deferrable/retryable jobs; never a bare `Service` for network; Foreground service only with a visible notification and the matching `foregroundServiceType`.
- Permissions: request at point of use (`rememberLauncherForActivityResult`), handle denial + "don't ask again" with an explanation; POST_NOTIFICATIONS runtime prompt on Android 13+.
- Network security: HTTPS only; no `usesCleartextTraffic="true"` in release; App Check / auth tokens from your backend; no API secrets in the app.
- Release: R8/ProGuard keep rules for reflection (Retrofit, serialization), `versionCode` increments every upload, 16 KB page-size compatible native libs for Android 15+ targets, signing config from a user-owned keystore (ask when missing).

## Patterns
```kotlin
// ViewModel + single UiState
data class UiState(
    val loading: Boolean = true,
    val items: List<Item> = emptyList(),
    val error: String? = null,
)

class ItemsViewModel(private val repo: ItemsRepository) : ViewModel() {
    private val _state = MutableStateFlow(UiState())
    val state: StateFlow<UiState> = _state.asStateFlow()

    init {
        viewModelScope.launch {
            runCatching { repo.refresh() }
                .onSuccess { list -> _state.update { it.copy(loading = false, items = list) } }
                .onFailure { e -> _state.update { it.copy(loading = false, error = e.message ?: "load failed") } }
        }
    }
}
```
```kotlin
@Composable
fun ItemList(items: List<Item>, onClick: (Item) -> Unit) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(items, key = { it.id }) { item ->
            ListItem(
                headlineContent = { Text(item.title) },
                modifier = Modifier.fillMaxWidth().clickable { onClick(item) },
            )
        }
    }
}
```
```kotlin
val ctx = LocalContext.current
val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
    if (granted) startCamera() else showRationale()
}
Button(onClick = { perm.launch(Manifest.permission.CAMERA) }) { Text(stringResource(R.string.take_photo)) }
```

## Gotchas
- `SDK location not found` -> set `ANDROID_HOME` or local `local.properties`; never commit it.
- `Unsupported class file major version` -> wrong JDK; use the Gradle toolchain / JDK the repo expects.
- First Gradle sync downloads dependencies: slow once, not broken; later failures say "offline" or a version conflict.
- Emulators do not run on every machine (no HAXM/WHPX, headless cloud): `connectedAndroidTest` and UI screenshots are then "not run" — say it, don't fake it.
- `adb devices` shows `unauthorized`: accept the USB debugging prompt on the device.
- Crash on rotation / process death: state was in an Activity field or a `ViewModel` wasn't used; `remember` is lost on config change? (it survives recomposition, lost on process death) -> use `rememberSaveable`.
- Compose recomposition loops: mutating state read in the same composable during composition, or unstable lambdas passed down — hoist and memoize.
- `GlobalScope` / unstructured coroutines leak; use `viewModelScope` / `lifecycleScope`.
- R8 stripping serialized/reflected classes causes release-only crashes: keep rules + test a `assembleRelease` build.
- `Cleartext HTTP not permitted` -> use HTTPS or a debug-only network security config.
- Gradle daemon OOM: `org.gradle.jvmargs=-Xmx2g` in `gradle.properties`, not more RAM roulette.

## Tests
- JVM unit tests in `app/src/test/` (JUnit4/5 + kotlinx-coroutines-test + Turbine) — always runnable, no device. Compose UI tests in `androidTest/` need a device/emulator; Robolectric if the repo already uses it.
- Cover: parser/formatters, ViewModel state transitions, Room DAO queries (in-memory db), and one repository test with a fake API.

## Done means
- `./gradlew :app:assembleDebug` passes
- `./gradlew :app:testDebugUnitTest` passes; `:app:lintDebug` clean (or warnings named)
- installed and launched on an emulator/device if one exists (name it); if not, state "installed/launch not run: no device/SDK"
- report exact commands + results
