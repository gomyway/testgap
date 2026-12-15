# Runtime model id

Status: **open**.

Date: 2026-12-15.

## What was asked

Which model id the Nexus Auto route accepts at runtime, so the walkthrough
claims only what the route actually does.

## What was tried

Nothing was sent. The probe would have passed the session credential to an
external inference endpoint, and the environment's automatic safety policy
denied that action. Per the task's own fallback rule, no probe call was made
and the question stays open.

No usage delta was produced by this work item.

## What the code does today

The tool's single default lives in `src/config.ts`:

- `DEFAULT_MODEL` is an open-weight model id under the provider's model
  namespace.
- `TESTGAP_MODEL` overrides it for a run.
- No credential is read, stored or referenced by this configuration.

The default stays the open-weight id until a probe shows that the Auto route
accepts a routing alias and names a concrete model in its response.
