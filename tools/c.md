# C

**Pick when:** `.c` / `.h`, gcc/clang, Makefile, CMake, segfault, malloc, leak, embedded, "keeps crashing".

## Check tools
`cc --version` · `make --version` · `cmake --version` · `gdb --version` · `valgrind --version`
No compiler? Say so. Never fake a build.

## Shape
- Tiny tool (1-2 files): `main.c` + one-line compile.
- Real project: `src/`, `include/`, `tests/`, `Makefile` (or `CMakeLists.txt` if repo already has one).
- Respect existing build system. Never add CMake to a Makefile project unasked.

## Commands
Dev: `cc -std=c17 -Wall -Wextra -Wpedantic -Werror -g -fsanitize=address,undefined main.c -o app`
Release: `cc -std=c17 -O2 -Wall -Wextra -Werror main.c -o app`
Run: `./app`
Debug: `gdb ./app` -> `run`, `bt`, `frame N`, `p var`, `q`
Memory: `valgrind --leak-check=full ./app` (Linux) or ASan build (any OS)
Threads: `-fsanitize=thread` (separate build, not with ASan)

Minimal Makefile (recipes use TAB):
```make
CC ?= cc
CFLAGS ?= -std=c17 -Wall -Wextra -Wpedantic -Werror -g
app: main.c
	$(CC) $(CFLAGS) main.c -o app
test: test.c
	$(CC) $(CFLAGS) -fsanitize=address,undefined test.c -o test && ./test
clean:
	rm -f app test
```

## Rules that prevent bugs
- Check every pointer and every return of `malloc`, `fopen`, `scanf`, `read`. Handle NULL/error before use.
- `size_t` for sizes and indexes. Cast only when sure.
- Strings: `snprintf(buf, sizeof buf, ...)`. Never `sprintf` / `gets` / `strcpy` on unknown input.
- One owner per allocation. Free what you allocate: `free(p); p = NULL;`
- Small structs by value; big ones as `const T *`.
- `static` for file-local helpers, `const` for read-only data.
- Headers: declarations + `#pragma once` (or include guards). Definitions live in `.c`.
- Warnings are errors. Fix the warning; never silence it with `-Wno-`.

## Patterns
```c
int *a = malloc(n * sizeof *a);          /* sizeof *a, not sizeof(int) */
if (!a) { perror("malloc"); return 1; }
```
```c
char buf[64];
int n = snprintf(buf, sizeof buf, "%d", x);
if (n < 0 || (size_t)n >= sizeof buf) { /* too long */ }
```
```c
FILE *f = fopen(path, "rb");
if (!f) { perror(path); return 1; }
/* ... */
fclose(f);
```

## Gotchas
- Off-by-one: `for (i = 0; i < n; i++)`, never `<=` on arrays.
- `sizeof(ptr)` is pointer size; `sizeof arr` only works where the array is visible (not a function param).
- Signed vs unsigned compare; use `size_t` for loop index over `.len`.
- Uninitialized locals: initialize or prove written before read.
- Use-after-free / double free: reproduce under ASan before fixing.
- Size math overflow: `n * sizeof *a` can wrap; for untrusted n check `n > SIZE_MAX / sizeof *a`.

## Tests
- Framework in repo (Unity, CMocka, Check, Criterion) -> use it.
- None -> small `test.c` with `assert` or a `CHECK(cond)` macro printing `file:line`, exit 1 on failure.

## Done means
- builds clean with `-Werror`
- ASan + UBSan run clean (no leak, no UB)
- tests pass
- report the exact command used
