# The budgets of the checks on a kept working copy's Git state

These rows belong to the table of budgets in `docs/test-cohorts.md`.

| File | Depends on | Budget |
| --- | --- | --- |
| `src/core/workspace/worktreeRegistration.test.ts` | real git: each kind of Git state a closed task can leave its copy, and a return cut before each of its steps, at the run's own priority | 60 s for the file; the cut return is 240 s |
