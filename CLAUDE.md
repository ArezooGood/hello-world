# CLAUDE.md

A simple hello-world app. Repo: https://github.com/ArezooGood/hello-world (default branch: `main`).

## Git workflow (do this for every change, without asking)

The owner has standing authorization for Claude to commit, push, open a pull request,
and merge it into `main` automatically after every piece of code work.

1. **Start from an up-to-date main**
   ```bash
   git switch main && git pull origin main
   ```
2. **Create a branch** for the change, e.g. `feat/<short-name>`, `fix/<short-name>`, `docs/<short-name>`:
   ```bash
   git switch -c feat/<short-name>
   ```
3. **Write the code**, then commit all changes with a clear message:
   ```bash
   git add -A
   git commit -m "<what changed>"
   ```
4. **Push and open a pull request** into `main`:
   ```bash
   git push -u origin HEAD
   gh pr create --base main --fill
   ```
5. **Merge the pull request automatically** (squash) and delete the branch:
   ```bash
   gh pr merge --squash --delete-branch
   ```
   If CI checks are required and still running, use `gh pr merge --squash --delete-branch --auto` instead.
6. **Sync local with the remote**:
   ```bash
   git switch main && git pull origin main
   ```

## Rules

- Never leave work uncommitted or unmerged at the end of a task.
- Never commit secrets (`.env`, keys, tokens, credentials).
- If a merge fails (conflict or failing check), fix it, push again, and retry the merge.
