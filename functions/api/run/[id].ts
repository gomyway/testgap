interface Env {
  readonly GH_TOKEN?: string;
}

const DEMO_REPO = "gomyway/testgap-demo";
const COMMENT_MARKER = "<!-- testgap-action -->";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function gh(
  env: Env,
  path: string,
): Promise<Response> {
  return fetch(`https://api.github.com${path}`, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${env.GH_TOKEN ?? ""}`,
      "user-agent": "testgap-demo",
    },
  });
}

interface RunDetail {
  readonly status: string;
  readonly conclusion?: string;
  readonly html_url: string;
  readonly created_at: string;
  readonly run_started_at?: string;
}

interface Comment {
  readonly body?: string;
  readonly html_url?: string;
}

export const onRequestGet = async (context: {
  request: Request;
  env: Env;
  params: { id: string };
}): Promise<Response> => {
  const { request, env, params } = context;
  if (env.GH_TOKEN === undefined || env.GH_TOKEN.length === 0) {
    return json(
      { fallback: true, reason: "no key", recording: "/recordings/pr-867.json" },
      200,
    );
  }
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: "invalid run id" }, 400);
  }
  const pr = Number(new URL(request.url).searchParams.get("pr") ?? "0");

  const runResponse = await gh(env, `/repos/${DEMO_REPO}/actions/runs/${id}`);
  if (!runResponse.ok) {
    if (runResponse.status === 401 || runResponse.status === 403) {
      return json(
        { fallback: true, reason: "key rejected", recording: "/recordings/pr-867.json" },
        200,
      );
    }
    return json(
      { error: "could not read the run", status: runResponse.status },
      502,
    );
  }
  const run = (await runResponse.json()) as RunDetail;
  const started = Date.parse(run.run_started_at ?? run.created_at);
  const elapsedMs = Number.isNaN(started) ? null : Date.now() - started;

  if (run.status !== "completed") {
    return json({
      id,
      status: run.status,
      url: run.html_url,
      elapsedMs,
    });
  }

  let report: unknown = null;
  if (pr >= 1 && pr <= 3) {
    const commentsResponse = await gh(
      env,
      `/repos/${DEMO_REPO}/issues/${pr}/comments?per_page=100`,
    );
    if (commentsResponse.ok) {
      const comments = (await commentsResponse.json()) as readonly Comment[];
      const comment = comments.find((candidate) =>
        (candidate.body ?? "").startsWith(COMMENT_MARKER),
      );
      if (comment !== undefined) {
        const body = comment.body ?? "";
        const verified = /(\d+) verified/.exec(body);
        report = {
          verified: verified === null ? null : Number(verified[1]),
          mocked: body.includes("(mocked)"),
          body: body.replace(COMMENT_MARKER, "").trim(),
          url: comment.html_url ?? null,
        };
      }
    }
  }

  return json({
    id,
    status: "completed",
    conclusion: run.conclusion ?? null,
    url: run.html_url,
    elapsedMs,
    report,
  });
};
