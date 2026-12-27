# Kotlin

**Pick when:** kotlin, `.kt` / `.kts` outside Android, JVM Kotlin app, coroutine, ktor, kotlinc, "kotlin backend", "kotlin cli".
Android app (Compose, Activity, Manifest, APK) -> `tools/android.md` instead.

## Check tools
`kotlinc -version` · `java -version` (17+ for modern toolchains) · `./gradlew --version` (use the wrapper; never a global `gradle`)

## Shape
- Existing Gradle project: follow `build.gradle.kts`, `settings.gradle.kts`, version catalog (`gradle/libs.versions.toml`). Never swap build tools.
- New JVM app: minimal Gradle Kotlin DSL (`plugins { kotlin("jvm") version "..."; application }`), `application { mainClass.set("MainKt") }`, sources in `src/main/kotlin/`, tests in `src/test/kotlin/`.
- New library: same without `application`.
- One-off script: `kotlinc -script script.main.kts` (no build tool).
- stdlib first (`kotlinx.coroutines` is the one common exception). Add deps through the version catalog when one exists.

## Commands
`./gradlew build` · `./gradlew run` · `./gradlew test` · `./gradlew test --tests "com.example.ParserTest"` · `./gradlew check`
Format/lint: `./gradlew ktlintCheck detekt` if configured; otherwise official Kotlin style (4 spaces).
Debug: `./gradlew run --debug-jvm` (JDWP on 5005); compiler errors carry `file:line`.

## Rules that prevent bugs
- `val` by default, `var` only when reassigned. Data holders: `data class`.
- No `!!` outside tests. Use `?.`, `?:`, `requireNotNull`, or early `return`. `lateinit` only for framework fields you can prove are initialized.
- Sealed interface + exhaustive `when` for states/results; no `else` when the compiler can check exhaustiveness.
- Expected failures: `Result<T>` or a sealed `Outcome`; exceptions for programmer errors and IO. No empty `catch`.
- Coroutines: `suspend` functions; blocking IO on `Dispatchers.IO`; `runBlocking` only in `main` and tests. Structured concurrency via `coroutineScope { }` so children are awaited and cancelled.
- `require` / `check` for preconditions: `require(n >= 0) { "n must be >= 0, got $n" }`.
- Collections: `List` (read-only) by default; `MutableList` only locally. `map` / `filter` / `fold` over index loops.
- Money: `BigDecimal` or integer cents, never `Double`.
- Machine-readable number text: `"%.2f".format(Locale.ROOT, x)`.
- Time: `java.time` (`Instant`, `LocalDate`, `Duration`); never `Date` / `Calendar`.
- Scope functions sparingly: no nested `let` pyramids.

## Patterns
```kotlin
sealed interface Load<out T> {
    data class Ok<T>(val value: T) : Load<T>
    data class Fail(val reason: String) : Load<Nothing>
}

fun parseAge(raw: String): Int {
    val n = raw.trim().toIntOrNull() ?: return -1
    require(n >= 0) { "age must be >= 0, got $n" }
    return n
}
```
```kotlin
suspend fun fetchAll(ids: List<String>): List<Item> = coroutineScope {
    ids.map { id -> async(Dispatchers.IO) { fetch(id) } }.awaitAll()
}
```
```kotlin
val text = when (state) {
    is Load.Ok -> state.value.toString()
    is Load.Fail -> "error: ${state.reason}"
}
```

## Gotchas
- `==` is structural (`equals`), `===` is identity. `data class` gives structural equality.
- Java platform types (`String!`) are nullable-unknown: declare explicit Kotlin types at Java boundaries.
- `Int` division truncates (`1 / 2 == 0`); convert to `Double` first.
- `toInt()` throws on bad input; `toIntOrNull()` for anything user-supplied.
- A member function wins over an extension function of the same name; extensions resolve statically.
- `listOf()` is read-only; `+` and `-` return new lists (fine, but O(n) in loops).
- `runBlocking` inside a coroutine hides deadlocks; keep it at the edge of the program.
- Gradle/Kotlin version mismatch: use `./gradlew` and match the wrapper's Gradle and plugin versions.

## Tests
- JUnit 5 in Gradle projects -> use it (`kotlin.test` annotations map to it). Suspend code: `kotlinx-coroutines-test` + `runTest`.
- Table tests with `@ParameterizedTest` or a plain loop asserting each case.

## Done means
- `./gradlew build` passes (compiles + tests)
- `./gradlew test` passes; report the command
- `./gradlew check` clean when lint is configured
