# Polyglot (long-tail languages)

**Pick when:** scala, elixir, erlang, haskell, clojure, ocaml, f#, r, julia, perl, nim, odin, crystal, v lang, ada, fortran, cobol, solidity, assembly, asm, verilog, vhdl, systemverilog, fpga, hdl, matlab, octave, objective-c, groovy, vba, visual basic, "other language", "not in the list".

First check the toolchain exists (`--version`). If it is missing, say the gap and the install command — never pretend a build ran.
Universal rules that apply to every language here:
- Follow the repo's build manifest and pinned version; never introduce a second build tool.
- Run the build, the tests, and a real invocation before saying done.
- Errors, paths, code stay exact; no guessing API signatures for a version you have not checked.

## JVM & .NET family
### Scala
- Tools: `sbt --version` or `scala-cli --version`; `sbt compile`, `sbt test`, `sbt run`; `scala-cli run .`, `scala-cli test .`; format `sbt scalafmtCheckAll`.
- Rules: `val` + immutable collections; `Option` / `Either` instead of `null` and exceptions; `case class` + `sealed trait` + exhaustive `match`; no `return`; explicit types on public members.
- Gotcha: blocking inside `Future` needs an `ExecutionContext`; `implicit`/`given` resolution errors are read bottom-up.

### Groovy
- Tools: `groovy --version`, Gradle projects use `./gradlew test`; script: `groovy script.groovy`; check syntax `groovy -e "new GroovyShell().parse(new File('x.groovy'))"` or just run.
- Rules: `def` is dynamic — annotate hot/critical classes with `@CompileStatic`; GString vs String keys in maps (`"${x}"` is not a String key until `.toString()`); `?.` safe navigation.
- Gotcha: Gradle build scripts are Groovy/Kotlin DSL — syntax errors break every task.

### F#
- Tools: `dotnet --version`; `dotnet build`, `dotnet test`, `dotnet run`; script `dotnet fsi script.fsx`; format `dotnet fantomas .`.
- Rules: discriminated unions + exhaustive `match`; immutability first; `Result<'T,'E>` for expected failures; pipelines `|>`; modules with functions over classes.
- Gotcha: same solution rules as `tools/csharp.md`; order of files in `.fsproj` matters.

### Visual Basic .NET / VBA
- VB.NET: `dotnet build`, `dotnet test` (same project system as C#). VBA: lives inside Office (Windows/Mac Office only) — no CLI build; test inside the host app.
- Rules: `Option Explicit` and `Option Strict On` always; no `On Error Resume Next` blanket; declare types; VBA `Dim` inside loops is fine but objects need `Set`.
- Gotcha: VBA is 32/64-bit host specific; COM references break across machines. State that you cannot compile VBA without Office.

## Functional & BEAM
### Elixir
- Tools: `elixir --version`, `mix --version`; `mix deps.get`, `mix compile --warnings-as-errors`, `mix test`, `mix format --check-formatted`, `mix credo`; REPL `iex -S mix`.
- Rules: pattern matching and `with` over nested `if`; return tagged tuples `{:ok, v}` / `{:error, reason}`; no shared mutable state — processes/GenServer/Agent for state; `|>` pipelines.
- Gotcha: unmatched `{:error, _}` crashes a process (let it crash under a supervisor, don't swallow); warnings fail CI if `--warnings-as-errors` is in mix.exs.

### Erlang
- Tools: `erl` (check OTP: `erl -eval 'io:format("~s~n",[erlang:system_info(otp_release)]), halt().' -noshell`); rebar3: `rebar3 compile`, `rebar3 eunit`, `rebar3 ct`.
- Rules: function-head pattern matching, guards, records/maps; OTP behaviours (gen_server, supervisor) for anything stateful; reject unknown calls with `{error, ...}`.
- Gotcha: atoms are not garbage collected — never create atoms from user input (`binary_to_atom` -> use `binary_to_existing_atom`).

### Haskell
- Tools: `ghc --version`, `cabal --version` / `stack --version`; `cabal build`, `cabal test`; `stack build`, `stack test`; quick run `runghc Main.hs`; `hlint .`, `ormolu --check` / `fourmolu --check`.
- Rules: total functions (no `head`, `fromJust`, partial patterns); explicit type signatures on top-level; `-Wall` clean; newtypes for domain types; pure core, IO at the edge.
- Gotcha: lazy IO and space leaks from thunks (`foldl'` from Data.List, strict fields); cabal/stack global state conflicts — use the one the repo uses.

### Clojure
- Tools: `clojure -version` (deps.edn: `clojure -M:test` or `clojure -X:test`), `lein --version` (`lein test`); REPL `clojure` / `lein repl`; `clj-kondo --lint src`, `cljfmt check`.
- Rules: pure functions over data (maps/vectors/keywords); state only in atoms/refs/agents; `assoc`/`update`/`reduce`; no `def` inside functions; `!` suffix for side-effecting fns.
- Gotcha: lazy seqs realized at surprising times; `nil` punning in maps; namespace reload needs `(require ... :reload)`.

### OCaml
- Tools: `ocaml --version`, `opam --version`, `dune --version`; `dune build`, `dune test`, `dune exec ./bin/main.exe`, `dune fmt` (ocamlformat).
- Rules: `option` / `result` instead of exceptions for expected failures; exhaustive `match`; immutable records; explicit `.mli` interfaces for libraries.
- Gotcha: `=` is structural equality (fine), `==` is physical identity (rarely what you want); dune wraps modules under the library name (`MyLib.Foo`).

## Science & data
### R
- Tools: `R --version`, `Rscript script.R`, `Rscript -e 'testthat::test_local()'`, `lintr`; `Rscript -e 'sessionInfo()'` to see installed packages.
- Rules: vectorize (no loops over rows when a vector op does it); handle `NA` explicitly (`is.na`, `na.rm = TRUE`); `set.seed()` before any randomness; data frames via `data.frame` / `tibble`.
- Gotcha: `1:0` is `c(1, 0)` not empty (use `seq_len(n)`); factors vs characters in joins/plots; 1-based indexing; `T`/`F` are variables you can overwrite — don't.

### Julia
- Tools: `julia --version`; `julia script.jl`; tests `julia --project=. -e 'using Pkg; Pkg.test()'`; format `julia -e 'using JuliaFormatter; format(".")'`.
- Rules: write small type-stable functions; avoid untyped globals and `Any` containers in hot loops; `!` suffix for mutating functions; handle `missing` with `coalesce` / `skipmissing`.
- Gotcha: first call compiles (latency, not a hang); 1-based indexing; `x::T` is a type assertion not a conversion — use `convert`/`T(x)`.

### MATLAB / Octave
- Tools: `matlab -batch "run('main.m')"` (MATLAB) or `octave --no-gui main.m` (Octave, free subset).
- Rules: preallocate arrays (`zeros`), vectorize, 1-based indexing, no `eval`, explicit tolerances for float compares (`abs(a - b) < tol`).
- Gotcha: Octave is not 100% MATLAB compatible (toolboxes, `string` class, some plotting) — say which one ran.

## Web3 & low-level
### Solidity
- Tools: Foundry `forge --version`: `forge build`, `forge test -vvv`, `forge fmt --check`; or Hardhat: `npx hardhat compile`, `npx hardhat test`.
- Rules: checks-effects-interactions order; `ReentrancyGuard` on external-call state changes; never `tx.origin` for auth; access control (`onlyOwner` / roles) on every state changer; events for off-chain indexers; `immutable`/`constant` where possible; prefer `memory` copies over repeated storage reads.
- Gotcha: 0.8+ has checked math but `unchecked {}` and casts are not; `transfer` vs low-level `.call{value:}("")`; deployments cost real money — never deploy/send a tx without explicit user approval and the network named.

### Assembly (x86-64 / ARM64)
- Tools: `nasm -v` / `as --version` / `gcc` (GNU as), `objdump -d`, `gdb`; ARM cross tools `aarch64-linux-gnu-as`.
- Rules: respect the ABI — System V AMD64 args `rdi, rsi, rdx, rcx, r8, r9` + return `rax`; Windows x64 args `rcx, rdx, r8, r9` + 32-byte shadow space; preserve callee-saved registers (`rbx, rbp, r12-r15`); 16-byte stack alignment before `call`.
- Gotcha: Intel vs AT&T syntax (`nasm`/`-masm=intel` vs GNU default); compare your asm against `gcc -O2 -S` output for the same C loop; test edge values (0, 1, -1, max).

### HDL: Verilog / SystemVerilog / VHDL
- Tools: `iverilog -V` + `vvp out.vvp` (sim), `verilator --lint-only -Wall top.sv`, `yosys --version` (synthesis check), `ghdl -a file.vhd && ghdl -e tb && ghdl -r tb`.
- Rules: synthesizable subset (no delays `#`/`wait` in hardware code); sequential `always_ff @(posedge clk)` uses non-blocking `<=`; combinational `always_comb` uses blocking `=` and assigns defaults for every output (no latches); explicit reset; CDC crossings need 2-FF synchronizers / FIFOs.
- Gotcha: "works in sim" != "works on FPGA" (timing, async resets, X propagation); testbenches are not synthesized; lint before trusting.

## Scripting & systems
### Perl
- Tools: `perl -v`, `perl -c script.pl` (syntax), `prove -l t/` (tests), `perlcritic`, `perltidy`.
- Rules: `use strict; use warnings; use v5.36;` (or `use feature 'signatures';`) at the top; 3-arg `open(my $fh, '<', $path) or die "open $path: $!"`; defined-or `//` not `||`; lexical filehandles; CPAN module only if installed.
- Gotcha: regexes with unescaped magic; `$_` magic in nested loops overwrites the outer value; numeric vs string equality (`==` vs `eq`).

### Nim
- Tools: `nim --version`, `nimble --version`; `nim c -r src/main.nim`, `nimble build`, `nimble test`, `nimpretty src`.
- Rules: `let` by default, `var` when mutated; `func` = no side effects, `proc` = side effects; `Option[T]` + `?` / pattern, `Result[T, E]` for fallible work; `--mm:orc` (default in Nim 2) with `=destroy` hooks.
- Gotcha: `cdecl` vs `nimcall` at C interop; `echo` is stdout with newline, `stdout.write` for no newline; distinct types need explicit converters.

### Odin
- Tools: `odin version`; `odin build . -out:app`, `odin run .`, `odin test .`; `odinfmt -w .` if installed.
- Rules: allocators via `context.allocator` / explicit `mem.Allocator`; `defer` cleanup; slices `[]T` + `[dynamic]T`; unions with `switch v in u`; `when` for compile-time.
- Gotcha: no constructors — zero values are valid; bounds/overflow checks on by default (off with `-no-bounds-check`); fixed arrays are values (copied on assign).

### Crystal
- Tools: `crystal --version`, `shards install`; `crystal run src/main.cr`, `crystal build --release src/main.cr`, `crystal spec`, `crystal tool format --check`.
- Rules: nilable types `T?` with `if x = maybe` unwrap, avoid `not_nil!`; union types over `Any`; explicit types on public classes/modules; macros only when unavoidable.
- Gotcha: type inference errors point at the call site — annotate; `crystal build` compiles (slow) while `run` is faster to iterate; C libs need `@[Link]` + shard `lib` bindings.

### V (vlang)
- Tools: `v version`; `v run .`, `v test .`, `v -prod .`, `v fmt -verify .`.
- Rules: `mut` for mutable params/fields; `?T` options and `!T` results handled with `or { ... }`; no `null`; small modules.
- Gotcha: young stdlib — check the installed `vlib` for exact fn signatures before use; `v fmt` mandatory style.

### Ada
- Tools: `gnatmake`, `gprbuild`, `gnatprove` (SPARK); `gnatmake -gnatwa main.adb && ./main`.
- Rules: strong types + subtypes/ranges to encode invariants; explicit conversions; handle exceptions; `-gnatwa` all warnings; SPARK for provable code.
- Gotcha: `Constraint_Error` on out-of-range at runtime; case-insensitive language (style is lower_case_with_underscores).

### Fortran
- Tools: `gfortran --version`; `gfortran -Wall -Wextra -fcheck=all -std=f2018 main.f90 -o app && ./app`; release `-O2`.
- Rules: `implicit none` in every program/module; `intent(in|out|inout)` on every dummy arg; allocatable arrays; `contains` for internal procedures; free-form `.f90`.
- Gotcha: arrays are column-major (loop order matters for speed); 1-based indexing by default; `-fcheck=all` catches out-of-bounds and shape mismatch while developing.

### COBOL
- Tools: `cobc --version` (GnuCOBOL); `cobc -x -Wall -std=default prog.cob -o prog && ./prog`; modules `cobc -m`.
- Rules: `>>SOURCE FORMAT FREE` for new files; `PIC` clauses exact (never widen/narrow casually — record layouts are shared contracts); `ON SIZE ERROR` on arithmetic; `COMP-3` packed decimal for money; `FILE STATUS` checked after every IO.
- Gotcha: fixed-format columns 1-6 sequence / 7 indicator / 8-72 code if old code; `VALUE` clauses on `REDEFINES` are ignored; test with real input files.

## Language not listed here
1. Check the toolchain first (`<tool> --version`); missing toolchain = state the install command and the gap, do not fake a run.
2. Find the build manifest (`Makefile`, `justfile`, `build.gradle`, `mix.exs`, `*.cabal`, `Project.toml`, whatever the repo has) and use its commands.
3. Apply the universal rules from the top of this card: real build, real tests, real run, exact error output.
4. Say which commands you ran and what you could not verify.

## Done means
- the language's build, lint/format (if present) and test commands ran, with real results reported
- the program/script/tool ran with real input and produced the expected output, or the gap is named plainly
- for hardware/chain/simulator work (HDL, Solidity, COBOL, VBA): the simulator or host that ran is named; anything not run is stated

