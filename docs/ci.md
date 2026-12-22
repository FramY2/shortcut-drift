# Compare builds in CI

Use the same suite, browser version, viewport and test data for the two builds. The runner accepts already built sites. It leaves version selection, dependencies and build commands to the application.

## From the source archive

```sh
npm ci
npx playwright install --with-deps chromium
npm run test:types
npm test
npm run demo
```

The [repository workflow](https://github.com/FramY2/shortcut-drift/blob/v0.1.0/.github/workflows/test.yml) checks Node.js 22 and 24 on Linux and Windows. It also runs the demo in Firefox on Linux. It does not publish an npm package, open a pull request or create a release. The archive is usable without GitHub Actions.

## Check the installable archive

After the source checks, run the following in Bash or Git Bash with Node.js, npm and tar on the path.

```sh
npm pack --dry-run
archive=$(npm pack --silent)
node scripts/check-package.mjs "$archive"
```

The check extracts the tarball outside the checkout, checks local Markdown links and opens the bundled demo in offline Chromium. It runs the extracted CLI with the dependencies from `npm ci`. The demo must exit 0, the Italian search regression must exit 1 and an incomplete comparison must exit 2. External links and heading anchors are outside this check.

## Compare two revisions of your app

Prepare two application directories in the CI workspace at the intended revisions. For example, [actions/checkout](https://github.com/actions/checkout) supports two checkouts at different refs and paths. Build each application using its own lockfile and ordinary build command. Keep the test suite common to both sides, ideally reviewed independently of a change to the expected outcome.

The following job steps assume that the before and after sites already exist, the application has installed the CLI as a dev dependency and Playwright's matching browser is available. Replace the build paths and selector contract to match your app.

```yaml
- name: Compare keyboard shortcuts
  run: >
    npx --no-install shortcut-drift compare qa/shortcuts.json
    --base before/dist/index.html
    --head after/dist/index.html
    --base-label before
    --head-label after
    --out reports/shortcuts
- name: Add results to the job summary
  if: always()
  shell: bash
  run: |
    if test -f reports/shortcuts/report.md; then
      cat reports/shortcuts/report.md >> "$GITHUB_STEP_SUMMARY"
    fi
```

The [job summary](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#adding-a-job-summary) is optional. Read the report before sharing a run publicly. Review selectors, labels, expected text and any setup errors. Use a fresh report directory for each run. Keep build artifacts and local test services free of production data.

## Interpreting a failed job

1. **Exit 2** means the comparison is incomplete. Read setup errors and unmapped rows first. Check that the selected browser is installed, that both builds load, and that the readiness selector is visible.
2. **Exit 1** means a new expectation failed, or `--strict` found an old failure. Select the corresponding cell in `report.html`. Check the character, position, modifiers, focus and cancellation. The **Playwright test** button provides a standalone test body for a page you control.
3. **Exit 0** means the chosen policy passed. A changed wrong value can remain an existing failure when the same assertion name fails on both sides. Inspect nonpassing rows even on a green build.

To isolate a result, keep the same build and browser arguments and add `--case search --layout it --kind guard`. The guard checks where the old physical position leads in the other layout. Filtering changes coverage. Use the full suite before merging.

## Reproducing the sample results

[Notes](../examples/notes/suite.json) is deliberately broken in the after build. Its demo uses normal comparison logic and explicitly verifies the expected regression rows. Use the `compare` command in real application CI. See [the full command reference](usage.md) for all modes.

To check the other bundled browser, install it with `npx playwright install firefox`, then run `npm run demo:firefox -- --jobs 2`. Windows keyboard maps are inputs to the simulated events on every operating system. They do not change the operating system's own input configuration.
