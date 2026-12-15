interface Env {
  readonly GH_TOKEN?: string;
}

const DEMO_REPO = "gomyway/testgap-demo";
const WORKFLOW_FILE = "testgap.yml";
const DEMO_PRS = [1, 2, 3];
const CANONICAL_RECORDING = "/recordings/pr-867.json";

function fallback(reason: "no key" | "key rejected"): Response {
  return json(
    { fallback: true, reason, recording: CANONICAL_RECORDING },
    200,
  );
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function gh(
  env: Env,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${env.GH_TOKEN ?? ""}`,
      "user-agent": "testgap-demo",
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

interface WorkflowRun {
  readonly id: number;
  readonly status: string;
  readonly html_url: string;
  readonly created_at: string;
}

interface RunsResponse {
  readonly workflow_runs?: readonly WorkflowRun[];
}

export const onRequestPost = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const { request, env } = context;
  if (env.GH_TOKEN === undefined || env.GH_TOKEN.length === 0) {
    return fallback("no key");
  }

  let body: { pr?: unknown };
  try {
    body = (await request.json()) as { pr?: unknown };
  } catch {
    return json({ error: "invalid JSON body" }, 400);
  }
  const pr = Number(body.pr);
  if (!DEMO_PRS.includes(pr)) {
    return json(
      { error: "pr must be one of the demo pull requests (1, 2 or 3)" },
      400,
    );
  }

  const activeResponse = await gh(
    env,
    `/repos/${DEMO_REPO}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=10`,
  );
  if (!activeResponse.ok) {
    if (activeResponse.status === 401 || activeResponse.status === 403) {
      return fallback("key rejected");
    }
    return json(
      { error: "could not read workflow runs", status: activeResponse.status },
      502,
    );
  }
  const activeRuns = (await activeResponse.json()) as RunsResponse;
  const active = (activeRuns.workflow_runs ?? []).find(
    (run) => run.status !== "completed",
  );
  if (active !== undefined) {
    return json(
      {
        error: "a run is already in progress",
        id: active.id,
        url: active.html_url,
      },
      409,
    );
  }

  const dispatched = await gh(
    env,
    `/repos/${DEMO_REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
    {
      method: "POST",
      body: JSON.stringify({ ref: "main", inputs: { pr: String(pr) } }),
    },
  );
  if (!dispatched.ok) {
    if (dispatched.status === 401 || dispatched.status === 403) {
      return fallback("key rejected");
    }
    return json(
      { error: "could not dispatch the workflow", status: dispatched.status },
      502,
    );
  }

  const since = Date.now();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const again = await gh(
      env,
      `/repos/${DEMO_REPO}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=5`,
    );
    if (!again.ok) {
      continue;
    }
    const list = (await again.json()) as RunsResponse;
    const run = (list.workflow_runs ?? []).find(
      (candidate) => Date.parse(candidate.created_at) >= since - 15_000,
    );
    if (run !== undefined) {
      return json(
        { id: run.id, url: run.html_url, pr, mocked: true },
        202,
      );
    }
  }
  return json({ error: "the run was dispatched but has not appeared yet", pr }, 202);
};
