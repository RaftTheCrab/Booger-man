# Python

**Pick when:** `.py`, `.ipynb`, `pyproject.toml`, `requirements.txt`, pip, uv, poetry, venv, pytest, pandas, numpy, fastapi, django, flask, "python script".

## Check tools
`python3 --version` (Windows: `py --version` or `python --version`) · `uv --version` · `ruff --version` · `pytest --version`
Use the repo's manager: `uv.lock` -> uv, `poetry.lock` -> poetry, else pip/requirements. Never mix two in one repo.

## Shape
- Existing project: follow `pyproject.toml` / `requirements.txt` / the repo's `src/` layout. Never add a second dependency manager.
- New script: one file with `if __name__ == "__main__":` and a `main() -> int`.
- New project: `uv init name` (uv) or `python3 -m venv .venv` + `.venv/bin/python -m pip install ...` (Windows venv: `.venv\Scripts\python.exe`). Never install into the global interpreter.
- Add a dependency only when it earns it; ask first (new dependency = user decision).

## Commands
Run: `python3 main.py` · `python3 -m package.module` · `uv run python main.py`
Deps: `uv sync` · `uv add <pkg>` · `pip install -r requirements.txt` · `pip list`
Lint + format: `ruff check .` · `ruff format .` · types: `mypy .` or `pyright`
Tests: `pytest -q` · one test: `pytest tests/test_x.py::test_name -q` · `python3 -m unittest`
Debug: `python3 -m pdb main.py` -> `n`, `s`, `c`, `p var`, `q`; or `breakpoint()` in code.
Quick check of a snippet: `python3 -c "import json; print(json.loads('[1]'))"`

## Rules that prevent bugs
- Type hints on public functions: `def load(path: Path) -> dict[str, int]:`. Built-ins (`list[int]`, `str | None`), no `typing.List`.
- Paths: `pathlib.Path`. Files via context manager with explicit encoding: `path.read_text(encoding="utf-8")`.
- No mutable default args (`def f(items=None): items = [] if items is None else items`).
- Exceptions: catch the narrowest type; never bare `except:` or `except Exception: pass`. Re-raise with `raise X from e`.
- Validate external data at the boundary (HTTP body, file, env var) before use.
- Subprocess: `subprocess.run([...], check=True, capture_output=True, text=True)`. No `shell=True` with user text.
- Money: `Decimal` or integer cents, never `float`. Float compares with `math.isclose`.
- Records: `@dataclass(frozen=True, slots=True)` or `NamedTuple`.
- Comprehensions over append loops when they stay readable; plain loops when not.
- Threads/async: `asyncio.run(main())`, `async with` for clients; `timeout=` on awaits where supported.

## Patterns
```python
from pathlib import Path

def read_lines(path: Path) -> list[str]:
    return path.read_text(encoding="utf-8").splitlines()
```
```python
import json

def load_config(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ValueError(f"bad config {path}: {e}") from e
    if not isinstance(data, dict):
        raise ValueError(f"config {path}: expected object")
    return data
```
```python
def main() -> int:
    ...
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
```

## Gotchas
- `is` vs `==`: `is` only for `None`, `True`, `False`, sentinels.
- Late-binding closures in loops (`lambda: i`) -> bind with default arg `lambda i=i: i` or `functools.partial`.
- A local file named like a stdlib/module (`json.py`, `types.py`, `random.py`) shadows it and breaks imports. Rename the file.
- Mutable class attribute shared by all instances -> set in `__init__`.
- Loop over a list while removing from it skips elements -> build a new list or iterate a copy.
- `str.strip()` also strips newlines; `removeprefix` / `removesuffix` (3.9+) for exact edges.
- `datetime.now()` is naive; use `datetime.now(timezone.utc)` and store UTC.
- `pip install` outside a venv pollutes the machine. Activate the project venv or use `uv run`.
- Notebook cells run out of order: a "works in notebook" result proves nothing until it runs top to bottom as a script.

## Tests
- Repo has pytest / unittest -> use it. None and tests are wanted -> pytest, ask before adding the dependency.
- Test boundaries: empty, one, many, bad input, missing file.

## Done means
- `ruff check .` and `ruff format --check .` clean (if ruff exists), else say which linter ran
- `pytest -q` passes, or the script ran and printed the expected result
- report exact command + result
