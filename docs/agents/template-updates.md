# Template updates

How a project created from the template receives its new versions (ADR-014). `.template-version` holds the version the project came from; do not edit it by hand.

## Updating

1. Create the issue (`chore: update the template to X.Y.Z`) and its branch, as in any other change
2. See what would change; nothing is written:

   ```bash
   node scripts/sync-template.mjs              # to the latest release
   node scripts/sync-template.mjs --to 0.3.0   # to a given one
   ```

3. Update the common files, with everything committed: `node scripts/sync-template.mjs --write`
4. Handle by hand what the script lists, with the difference it shows:
   - **Conflicts:** common files the project also changed. Keep what the project needs and bring what the template changed. If the project had fixed a defect of the template, the version of the template usually replaces it
   - **Filled in by the project:** `AGENTS.md`, CI, permissions, labels and similar. Bring what applies to the project
   - **Profiles:** an updated `profiles/` does not change the snippets already applied (CI, Dependabot, pre-commit). Compare them by hand and bring what applies
   - **Without a class:** the script of the project is older than the file. Commit the update and run again
5. If there were conflicts, commit and run `node scripts/sync-template.mjs --write --resolved`, which records the new version
6. Read the whole diff before opening the PR: the update brings scripts, hooks and workflows that will run. Then run the checks of step 4 of the "Workflow" in `AGENTS.md`

## A project from before `.template-version`

The project does not have the script yet, so run the one of an up-to-date clone of the template, from the folder of the project, saying the version or the commit it came from:

```bash
node <template clone>/scripts/sync-template.mjs --from <version or commit>
```

To find the commit, compare the first commit of the project with the ones of the template: `git rev-parse "<first commit>^{tree}"` in the project and `git log --format="%h %T"` in the template show the same tree.

## In the template

- `.template-version` and `VERSION` change together: the check of the release PR refuses different values
- A new file needs a class in `scripts/sync-template.mjs`: `common`, `filled` or `project`. A test fails without it
