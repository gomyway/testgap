# Runtime model id

Status: **auto is the working default**.

## What the default is

The tool's single default lives in `src/config.ts`:

- `DEFAULT_MODEL` is `auto`: each model call is made through the Nexus Auto
  route, which routes it to an open-weight model, and the provider reports
  which model answered.
- `TESTGAP_MODEL`, `--model <id>` or the action's `model:` input pins a
  concrete model id instead.
- No credential is read, stored or referenced by this configuration.

## Live `auto` results recorded

Two live runs on the demo repository used `auto` and reported these models:

- Date: **2026-12-16** — demo pull request 2 reported `glm-5p3`.
- Date: **2026-12-16** — demo pull request 3 reported
  `deepseek-v4p1-flash-1214-ultrafast`.

Both runs generated and verified tests; the reports are under
[`examples/live-pr-runs/`](../examples/live-pr-runs/). Because `auto` chooses
per call, the reported model can differ between runs — as these two did one
after the other — so the provider-reported model, not the request, is what
the run log and the pull request comment record.
