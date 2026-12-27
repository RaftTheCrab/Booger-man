# C#

**Pick when:** c#, csharp, `.cs`, `.csproj`, `.sln`, dotnet, asp.net, blazor, unity script, nuget, xunit, nunit, "dot net".

## Check tools
`dotnet --version` · `dotnet --list-sdks`
Unity projects (`ProjectSettings/` + `Assets/`): scripts compile inside the Unity Editor, not with `dotnet build`. Do not add a csproj/sln to a Unity project.

## Shape
- Existing solution: follow `.sln` / `.csproj`, target framework (`net8.0`, `net9.0` ...) and nullable setting. Never add a second solution.
- New console app inside a repo: `dotnet new console -n App -o src/App`. Library: `dotnet new classlib -n Lib -o src/Lib`.
- New solution: `dotnet new sln -n App`, `dotnet sln add src/App`, `dotnet new xunit -o tests/App.Tests`.
- Nullable reference types stay enabled in every new csproj: `<Nullable>enable</Nullable>`.
- One project per concern (`App`, `Lib`, `Tests`); no circular project references.

## Commands
`dotnet build` · `dotnet run --project src/App -- args` · `dotnet test`
One test: `dotnet test --filter FullyQualifiedName~Parser`
Dev: `dotnet watch --project src/App run` · Format: `dotnet format --verify-no-changes` · `dotnet clean`
Deps: `dotnet add <proj> package <Name>` (ask first) · `dotnet list package --vulnerable` · `dotnet list package --outdated`
Publish: `dotnet publish -c Release -o out` · `-p:PublishSingleFile=true -r win-x64 --self-contained false`
Debug: stderr logging, `dotnet test --logger "console;verbosity=detailed"`.

## Rules that prevent bugs
- `async` all the way: `await` every `Task`; never `.Result`, `.Wait()` or `async void` (event handlers only). Pass `CancellationToken` through IO/HTTP calls.
- Nullability: trust the compiler. `?` only where null is a real state. `!` only with proof in a comment. `ArgumentNullException.ThrowIfNull(x)` on public entry points.
- `using` for `IDisposable`, `await using` for `IAsyncDisposable`.
- Strings: `string.Equals(a, b, StringComparison.Ordinal)` (or `OrdinalIgnoreCase`); `string.IsNullOrWhiteSpace`; interpolation `$"..."`; `StringBuilder` in loops.
- Money: `decimal`, never `double` / `float`.
- Data: `record` / `record struct`; `init` setters; `readonly` fields.
- Collections: expose `IReadOnlyList<T>` / `IReadOnlyDictionary<K,V>`, return the narrowest type. LINQ for readability, loops on hot paths.
- Pattern matching + `switch` expressions over long `if/else` chains.
- Exceptions: specific types (`ArgumentException`, `InvalidOperationException`, `KeyNotFoundException`); never `throw new Exception(...)`; no empty catch.
- JSON: `System.Text.Json`. Set `PropertyNameCaseInsensitive` only when the source needs it.
- DI (ASP.NET): constructor injection; pick lifetime on purpose (never a singleton holding a scoped `DbContext`).
- Time: `DateTimeOffset.UtcNow` and `TimeProvider` for testable clocks. `DateTime.Now` is banned in logic.
- EF Core: `AsNoTracking()` for reads, `.Include` / projection to avoid N+1, migrations committed.

## Patterns
```csharp
public sealed record User(string Id, string Name);
```
```csharp
public async Task<User?> FindAsync(string id, CancellationToken ct)
{
    ArgumentException.ThrowIfNullOrWhiteSpace(id);
    await using var conn = new SqliteConnection(_cs);          // Microsoft.Data.Sqlite
    return await conn.QuerySingleOrDefaultAsync<User>(          // Dapper
        "select id, name from users where id = $id", new { id });
}
```
```csharp
var label = status switch
{
    Status.Ok => "ok",
    Status.Failed => "failed",
    _ => "unknown",
};
```
```csharp
try
{
    using var stream = File.OpenRead(path);
    return await JsonSerializer.DeserializeAsync<Config>(stream, _opts, ct)
           ?? throw new InvalidOperationException($"empty config {path}");
}
catch (IOException e)
{
    throw new InvalidOperationException($"read config {path}", e);
}
```

## Gotchas
- `async void` exceptions crash the process; return `Task`.
- Blocking on async (`.Result`) deadlocks in some sync contexts; use `ConfigureAwait(false)` in libraries.
- `==` is value equality on records, reference equality on classes.
- Modifying a collection while `foreach`-ing throws `InvalidOperationException`; iterate a copy to mutate.
- `int` overflow is unchecked by default (wraps); use `checked` for untrusted math.
- `DateTime` loses its `Kind` through JSON; use `DateTimeOffset`.
- `string.Format` uses the current culture: pass `CultureInfo.InvariantCulture` for machine-readable numbers/dates.
- Windows/macOS filesystems are case-insensitive: two files differing only in case collide in git.
- `dotnet run` rebuilds every time; use `dotnet watch` while iterating.

## Tests
- Repo has xUnit / NUnit / MSTest -> use it. New projects: xUnit.
- `[Theory]` + `[InlineData]` for tables; one behavior per test.

## Done means
- `dotnet build` clean (0 warnings where the repo treats warnings as errors)
- `dotnet test` passes
- app or endpoint actually ran; report commands + counts
