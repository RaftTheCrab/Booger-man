# Java

**Pick when:** `.java`, javac/java, maven (`pom.xml`), gradle (`build.gradle` / `build.gradle.kts`), jar, spring, "NullPointerException".

## Check tools
`java -version` · `javac -version` · `mvn -version` · `./gradlew --version`
A JRE alone cannot compile (`javac` missing = no JDK). Say so; don't fake it.

## Shape
- Existing Maven/Gradle project: follow it. Never add a second build tool.
- Tiny single-file tool (JDK 11+): `java Main.java` runs source directly, no build step.
- New real app without a build tool: minimal `pom.xml` (Maven) or `build.gradle.kts` (Gradle), whichever is installed.
- Packages: `src/main/java/com/example/App.java` + `package com.example;`. Tests: `src/test/java/...`.

## Commands
Single file: `java Main.java`
Classic: `javac -Xlint:all -d out src/Main.java` -> `java -cp out Main`
Jar: `jar --create --file app.jar --main-class Main -C out .` -> `java -jar app.jar`
Maven: `mvn -q compile` · `mvn -q test` · `mvn -q package`
Gradle: `./gradlew compileJava` · `./gradlew test` · `./gradlew build` (plain `gradle` only if no wrapper)
Spring Boot: `mvn -q spring-boot:run` or `./gradlew bootRun`

## Rules that prevent bugs
- Never `==` for strings/objects. `Objects.equals(a, b)`, or `x.equals(y)` with known non-null `x` (or `"lit".equals(x)`).
- `Optional<T>` for "maybe absent" return values; never as field or param.
- Close resources with try-with-resources:
```java
try (var r = Files.newBufferedReader(path)) { String line = r.readLine(); }
```
- Catch specific exceptions. Never an empty `catch (Exception e) {}`. Log or rethrow.
- `record Point(int x, int y) {}` for data carriers. `var` for locals when the RHS makes the type clear.
- `switch` expressions for mapping; `List.of` / `Map.of` for literals; streams when they read better than a loop, loops otherwise.
- `StringBuilder` in loops, not `+=`.
- Text blocks `"""..."""` for multi-line SQL / JSON / HTML.
- Null-check public method params early, or follow the repo's annotation style.

## Patterns
```java
record User(String name, String email) {}
```
```java
switch (day) {
    case SATURDAY, SUNDAY -> System.out.println("rest");
    default -> System.out.println("work");
}
```
```java
String json = """
        {"ok": true}
        """;
```

## Gotchas
- `NullPointerException` is the default Java bug: find which value was null and why; don't paper over it with `Optional.ofNullable` everywhere.
- Package statement must match the folder; a public class name must match its file name.
- `int` division truncates. Use `double` / `BigDecimal` for money.
- `List.of(...)` is immutable -> `UnsupportedOperationException` on `add`. Wrap in `new ArrayList<>(...)` to mutate.
- Changing a collection while iterating -> `ConcurrentModificationException`; use `Iterator.remove()` or `removeIf`.
- Charset: pass `StandardCharsets.UTF_8` explicitly; defaults differ across platforms.
- Date/time: `java.time` (`LocalDate`, `Instant`, `Duration`), never `Date` / `Calendar` in new code.

## Tests
- JUnit already in the project -> use it (`@Test`, `assertEquals`, `assertThrows`). Match the version in pom/gradle.
- None and tests are wanted -> JUnit 5 is the default; adding it is a new dependency, ask the user first.

## Done means
- compiles with `-Xlint:all`; real warnings fixed
- tests pass
- report exact command + result
