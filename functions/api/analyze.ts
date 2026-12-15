interface Env {
  readonly GH_TOKEN?: string;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const PR_URL = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/([1-9][0-9]*)\/?$/;

interface ChangedFile {
  readonly filename: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
}

function isSourceFile(path: string): boolean {
  return /\.(ts|tsx|mts|cts)$/.test(path) && !/\.(test|spec)\./.test(path);
}

async function analyze(url: string, env: Env): Promise<Response> {
  const match = PR_URL.exec(url);
  if (match === null) {
    return json(
      { error: "url must be a public pull request URL" },
      400,
    );
  }
  const [, owner, repo, number] = match;
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": "testgap-demo",
  };
  if (env.GH_TOKEN !== undefined && env.GH_TOKEN.length > 0) {
    headers["authorization"] = `Bearer ${env.GH_TOKEN}`;
  }

  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/pulls/${number}/files?per_page=100`,
    { headers },
  );
  if (!response.ok) {
    return json(
      { error: "could not read the pull request files", status: response.status },
      502,
    );
  }
  const files = (await response.json()) as readonly ChangedFile[];
  const sourceFiles = files.filter((file) => isSourceFile(file.filename));
  return json({
    owner,
    repo,
    pr: Number(number),
    changedFiles: files.length,
    sourceFiles: sourceFiles.map((file) => ({
      path: file.filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
    })),
  });
}

export const onRequestGet = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const url = new URL(context.request.url).searchParams.get("url") ?? "";
  return analyze(url, context.env);
};

export const onRequestPost = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  let body: { url?: unknown };
  try {
    body = (await context.request.json()) as { url?: unknown };
  } catch {
    return json({ error: "invalid JSON body" }, 400);
  }
  return analyze(typeof body.url === "string" ? body.url : "", context.env);
};
