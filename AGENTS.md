# Torq Git workflow

- Use India Standard Time (`Asia/Kolkata`, UTC+05:30) for every new commit and merge. Preserve the actual instant and existing history.
- Run `node scripts/git-ist.mjs commit -m "…"` for new commits. Before pushing, run `node scripts/git-ist.mjs check <base>..HEAD` against the base recorded before the work. The check covers both author and committer dates.
- Push small changes directly to `main`. For larger changes, push a focused branch and open a pull request with `gh api --method POST -H "Time-Zone: Asia/Kolkata" repos/sriram-gt/torq/pulls` and the appropriate fields.
- After checks and review requirements pass, fast-forward local `main` to `origin/main`. Verify the PR head SHA and merge that exact commit locally with `node scripts/git-ist.mjs merge -m "Merge pull request #<number> from sriram-gt/<branch>" <sha>`. GitHub-generated merge commits can use UTC.
- Check the new range, push `main` normally, verify the PR is marked merged and keep the remote branch for later fixes.

## Local setup

The shortcut `git config --local alias.ist '!node scripts/git-ist.mjs'` enables `git ist commit`, `git ist merge` and `git ist check`. The optional [pre-push hook](scripts/pre-push) checks new commits going to branches on `origin`, including commits made with plain Git. For a fresh checkout, copy it to the path from `git rev-parse --git-path hooks/pre-push` and make it executable. Preserve any existing hook.
