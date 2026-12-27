# Git

**Pick when:** git, commit, branch, merge, rebase, squash, conflict, push, pull, PR, pull request, stash, cherry-pick, tag, revert, reset, `.gitignore`, submodule, "history", "undo commit", "merge conflict".

## Read state before acting
`git status --short --branch` · `git diff` (unstaged) · `git diff --staged` (staged) · `git log --oneline --graph --decorate -15` · `git branch -vv` · `git remote -v`
Never assume a clean tree or the current branch — look.

## Commit rules
- Commit when the user asked (or the approved plan says). One logical change per commit; subject imperative, <= 72 chars (`fix login redirect loop`), body explains why (blank line, wrapped at 72).
- Stage explicit paths: `git add src/a.ts src/a.test.ts`. Never `git add -A` / `git add .` without reading `git status` first — it grabs secrets, build junk, and scratch files.
- Never commit: `.env`, keys/keystores (`*.pem`, `*.key`, `*.p12`, `*.keystore`, `*.jks`), credentials, `node_modules/`, `target/`, `.venv/`, `dist/` build output the repo ignores, `local.properties`, `.DS_Store`, logs, temp files. Add to `.gitignore` when missing.
- A file that changed outside your work is the user's: never revert, stash or commit it unless asked.
- Hooks: do not bypass with `--no-verify` unless the user asks; fix the hook failure instead.

## Branching, syncing, merging
- Branch name per repo convention (`feat/x`, `fix/y`, `username/x`). Never commit straight to `main` if the repo uses PRs.
- Pull: `git pull --rebase` (linear history repos) or `--ff-only` — match the repo's habit; `git fetch origin` then inspect before merging.
- Never rewrite history that is already pushed and shared (`rebase`, `commit --amend`, `push --force`). Force push only on your own unshared branch with explicit user approval — use `--force-with-lease`, never bare `--force`.
- Conflicts: `git status` lists conflicted files; open each, keep the intent of BOTH sides (not just one), remove markers `<<<<<<< ======= >>>>>>>`, `git add <file>`, then `git rebase --continue` or `git commit`. Run build + tests after resolving. Escape hatch: `git rebase --abort` / `git merge --abort` returns to before.
- Squash on merge if the repo does; `git rebase -i HEAD~n` only on unpushed commits.
- Submodules: `git submodule update --init --recursive`; commit the submodule pointer change explicitly.

## Undo and recovery (safe order)
- Unstage a file: `git restore --staged <file>` (keeps working changes).
- Discard working changes to one file: `git restore <file>` — destructive to uncommitted work; confirm it is YOUR change and the user didn't write it.
- Undo last commit but keep changes: `git reset --soft HEAD~1`. Undo a published commit: `git revert <sha>` (new commit, safe).
- Lost a commit after a bad reset/rebase: `git reflog` -> `git reset --hard <sha>` (or `git cherry-pick <sha>`).
- Stash: `git stash push -m "wip: why"` · list `git stash list` · restore `git stash pop` · apply without dropping `git stash apply stash@{0}`.
- Recovery requires the object to exist: never run `git gc --prune=now` to "fix" things.
- These need explicit user request, never a reflex: `git reset --hard`, `git clean -fd`, `git push --force`, `git branch -D`, `git checkout .`, `git restore .`, rewriting history, deleting remote branches/tags.

## History tools
`git log --oneline -15` · `git log -p -- path/file` · `git log -S "needle" -- path` (when a string appeared/disappeared) · `git blame -L 10,30 file` · `git show <sha>` · `git diff main...HEAD` (PR diff) · `git bisect start` -> `git bisect bad` -> `git bisect good <sha>` -> test -> repeat -> `git bisect reset`.
Cherry-pick: `git cherry-pick <sha>` (resolve conflicts like a merge, run tests).

## Remotes and auth
- HTTPS remotes with credentials from the environment/credential helper; never put a token in the remote URL or any file.
- If a secret was committed: say it plainly, tell the user to rotate it, and only purge history with explicit approval (BFG / `git filter-repo`).
- Large binaries (> a few MB) don't belong in git: Git LFS if the repo uses it, otherwise keep them out.
- Tags/releases: `git tag -a v1.2.3 -m "note"` then `git push origin v1.2.3` when asked.

## Gotchas
- Windows `schannel` TLS can fail behind proxies/certs where OpenSSL works: `git -c http.sslBackend=openssl ...` (per command) is a known workaround.
- Line endings: CRLF/LF churn shows whole files changed — fix with `.gitattributes` (`* text=auto`, `*.sh text eol=lf`), not by mass converting.
- Case-only renames on Windows/macOS: `git mv -f File.txt file.txt` sometimes needs two steps via a temp name; verify with `git status`.
- Detached HEAD after checking out a commit/tag: create a branch (`git switch -c work`) before committing.
- `git commit` failing with "Please tell me who you are": set `user.name` / `user.email` locally for the repo (ask the user for their identity, don't invent one).
- Subdirectory of a repo must not get a nested `.git`: nested repos break checkpoints and history.

## Done means
- `git status` shows only intended changes; `git diff` reviewed
- tests/build ran after any conflict resolution or rebase
- pushed only when asked; report commit sha, branch name and remote url exactly as printed
