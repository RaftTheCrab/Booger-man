# C++

**Pick when:** `.cpp` / `.cc` / `.cxx` / `.hpp`, g++/clang++, CMake, RAII, template, "undefined reference".

## Check tools
`g++ --version` (or `clang++ --version`) · `cmake --version` · `gdb --version`

## Shape
- Small tool: `main.cpp` + one-line build. Real project: `src/`, `include/`, `tests/`, CMake or the existing build.
- Respect existing build (CMake / Meson / Bazel / Make). Don't swap it.

## Commands
Dev: `g++ -std=c++20 -Wall -Wextra -Wpedantic -Werror -g -fsanitize=address,undefined main.cpp -o app`
Release: `g++ -std=c++20 -O2 -Wall -Wextra -Werror main.cpp -o app`
CMake: `cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug` -> `cmake --build build -j` -> `ctest --test-dir build --output-on-failure`
Threads: `-fsanitize=thread` (separate build, not with ASan)
Debug: `gdb ./app` -> `run`, `bt`, `frame N`, `p var`, `q`

Minimal CMakeLists:
```cmake
cmake_minimum_required(VERSION 3.20)
project(app CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
add_executable(app src/main.cpp)
```

## Rules that prevent bugs
- RAII everywhere. `std::unique_ptr` for owning heap; `std::shared_ptr` only for real shared lifetime; raw `T*` / `T&` = non-owning observer.
- No `new` / `delete` in new code. `std::vector`, `std::string`, `std::array` over raw arrays.
- Params: `std::string_view` for read-only strings (watch lifetime), `const T&` for big objects, by value for cheap small types.
- `const` by default. `auto` when the type is obvious from the RHS, explicit otherwise.
- `enum class`, `nullptr` (not `NULL` / `0`), `'\n'` not `std::endl`.
- `std::optional` for "maybe a value", `std::variant` for one-of. Errors: match the repo (exceptions or `optional` / result type).
- `override` on every overriding method. Base destructor `virtual` (or protected non-virtual).

## Patterns
```cpp
auto buf = std::make_unique<int[]>(n);          // value-initialized, no raw new
auto w = std::make_unique<Widget>(a, b);
```
```cpp
void log(std::string_view msg);                  // read-only, no copy
```
```cpp
for (const auto& item : items) { /* no copy */ }
```

## Gotchas
- Dangling `string_view` / reference to a temporary: never return a view of a local string.
- Use-after-move: don't read a moved-from object.
- Missing `virtual ~Base()` -> undefined behavior when deleted through base pointer.
- Signed/unsigned compare warnings: use `std::ssize()` or `size_t`.
- Include what you use. Missing includes compile on one stdlib and fail on another.
- Duplicate symbol: a function defined in a header must be `inline`, or move it to `.cpp`.
- Mixed build flags across targets -> ABI crashes. Same flags everywhere.

## Tests
- Framework in repo (GoogleTest, Catch2, doctest) -> use it.
- None -> small `test_*.cpp` with `assert` or a `CHECK` macro, registered in CTest with `add_test`.
- Don't pull heavy frameworks in unasked.

## Done means
- builds clean with `-Werror` and sanitizers
- tests pass (name the command)
- no raw owning pointers added
