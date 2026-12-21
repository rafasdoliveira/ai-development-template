# Metrics

Three questions: is the process followed, do the deliveries have quality, and does the template help. `scripts/metrics.mjs` answers them from the PRs, issues and CI runs on GitHub (it needs `gh` signed in).

```bash
node scripts/metrics.mjs                      # since the last saved version, or everything
node scripts/metrics.mjs --since 2026-01-31   # another start date
node scripts/metrics.mjs --save               # also saves docs/metrics/<version>.json
```

Save it once per version, in the PR that bumps the version: the next measurement starts where this one ended and shows both side by side. In a public repository, the saved file is public too.

## Indicators

| Question | Indicator | Target | How it is counted |
| -------- | --------- | ------ | ----------------- |
| Process | Criteria ticked in closed issues | >= 95% | Items of "Acceptance criteria" (the whole body without that section); issues closed as not planned are left out |
| Process | `feat` PRs with a recorded review | 100% | At least one review on the PR, by a person or recorded by `node scripts/record-review.mjs <PR> <file>`. It shows that the review step happened, not that a person approved the code |
| Process | PRs merged with a failing repository check | 0% | Latest run of each check of the workflows in `.github/workflows/`, on the last commit |
| Process | PRs merged with a failing external check | trend | The same, for other services (code analysis, hosting previews) |
| Quality | PRs whose first CI run is green | >= 90% | The first `ci.yml` run of the PR that finished; one that needed another attempt does not count as green |
| Quality | `feat` and `fix` PRs with a test | >= 95% | The PR creates or changes a test file |
| Quality | `fix` PRs for each `feat` PR | trend | A rise may be more defects, or more defects found |
| Quality | Lines per code PR (median) | <= 800 | Added plus removed, in `feat`, `fix`, `refactor` and `perf`, without lockfiles and images |
| Template | Template defects fixed in the project | 0 | PRs with the `template` label |

Dependabot and release PRs are left out of all of them.

## How to read

- **There is no overall score:** it would hide one bad indicator behind the others
- **"small sample"** means fewer than 10 items: read it as a hint, not as a result
- **Compare a project with itself**, from one version to the next. Projects of different sizes and stages are not comparable, and people are never compared
- **A target is a signal to look, not a goal in itself:** ticking criteria without checking them, or splitting a PR only to lower its size, improves the number and nothing else
- A failing check may be the service and not the code (e.g. CI minutes that ran out): look at the run before concluding

## Defects of the template

When a project has to fix a file that came from the template (`scripts/`, `.githooks/`, `.github/`, `.agents/`), other than filling it in or adapting it to the stack:

1. Put the `template` label on the PR (`node scripts/gh-write.mjs pr edit <N> --add-label template`), which is what this indicator counts
2. Open an issue in the template repository with the defect, without data from the project, so the fix reaches the others

PRs from before the label existed are only counted if someone adds it to them.
