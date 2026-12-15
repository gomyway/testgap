// TestGap demo page.
//
// The page is static and holds no credentials: every request goes to the
// public, unauthenticated GitHub API. Triggering a run means opening the
// repository's workflow dispatch page in a new tab; the page then follows the
// newest matching run and renders the report comment once the run finishes.
// Demo runs are mock-backed and make no inference call.

const DEMO_REPO = "gomyway/testgap-demo";
const WORKFLOW_FILE = "testgap.yml";
const COMMENT_MARKER = "<!-- testgap-action -->";
const API = "https://api.github.com";
const POLL_MS = 5000;

const form = document.getElementById("run-form");
const prUrlInput = document.getElementById("pr-url");
const statusTitle = document.getElementById("status-title");
const statusState = document.getElementById("status-state");
const statusElapsed = document.getElementById("status-elapsed");
const statusDetail = document.getElementById("status-detail");
const runLinkRow = document.getElementById("run-link-row");
const runLink = document.getElementById("run-link");
const results = document.getElementById("results");
const resultsTitle = document.getElementById("results-title");
const resultsSummary = document.getElementById("results-summary");
const resultsBody = document.getElementById("results-body");

let timer = null;
let poller = null;

function stopTimers() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  if (poller !== null) {
    clearInterval(poller);
    poller = null;
  }
}

function formatElapsed(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}m ${String(rest).padStart(2, "0")}s`;
}

function setStatus(title, state, detail) {
  statusTitle.textContent = title;
  statusState.textContent = state;
  statusDetail.textContent = detail;
}

function showRunLink(url) {
  runLink.href = url;
  runLinkRow.classList.remove("hidden");
}

function startElapsed(fromIso) {
  const started = fromIso === undefined ? Date.now() : Date.parse(fromIso);
  const tick = () => {
    statusElapsed.textContent = `elapsed ${formatElapsed(Date.now() - started)}`;
  };
  tick();
  timer = setInterval(tick, 1000);
}

function parsePullRequestUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "github.com") {
    return null;
  }
  const match = /^\/([^/]+)\/([^/]+)\/pull\/([1-9][0-9]*)\/?$/.exec(
    url.pathname,
  );
  if (match === null) {
    return null;
  }
  return { owner: match[1], repo: match[2], number: Number(match[3]) };
}

async function getJson(path) {
  const response = await fetch(`${API}${path}`, {
    headers: { accept: "application/vnd.github+json" },
  });
  if (!response.ok) {
    throw new Error(`GitHub API answered ${response.status}`);
  }
  return response.json();
}

function dispatchPage(repo) {
  return `https://github.com/${repo}/actions/workflows/${WORKFLOW_FILE}`;
}

function renderReport(body) {
  results.classList.remove("hidden");
  resultsTitle.textContent = "Report";
  const lines = body.split("\n");
  const headingIndex = lines.findIndex((line) => line.startsWith("### TestGap"));
  const summary =
    headingIndex >= 0
      ? lines.slice(headingIndex + 1).find((line) => line.trim().length > 0)
      : undefined;
  resultsSummary.textContent = summary === undefined ? "" : summary.trim();
  resultsBody.textContent = body.replace(COMMENT_MARKER, "").trim();
}

async function showReport(prNumber) {
  try {
    const comments = await getJson(
      `/repos/${DEMO_REPO}/issues/${prNumber}/comments?per_page=100`,
    );
    const report = comments.find((comment) =>
      (comment.body || "").startsWith(COMMENT_MARKER),
    );
    if (report === undefined) {
      results.classList.remove("hidden");
      resultsTitle.textContent = "Report";
      resultsSummary.textContent =
        "No TestGap report comment is visible for this pull request yet.";
      resultsBody.textContent = "";
      return;
    }
    renderReport(report.body);
  } catch (error) {
    results.classList.remove("hidden");
    resultsTitle.textContent = "Report";
    resultsSummary.textContent = `Could not load the report: ${error.message}`;
    resultsBody.textContent = "";
  }
}

async function pollForRun(prNumber, since) {
  const runs = await getJson(
    `/repos/${DEMO_REPO}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=10`,
  );
  const candidates = (runs.workflow_runs || []).filter(
    (run) => Date.parse(run.created_at) >= since - 10_000,
  );
  const run = candidates[0];
  if (run === undefined) {
    setStatus(
      "Waiting for the run",
      "no run found yet",
      "Press Run again if the workflow dispatch page did not open, then choose the pull request there.",
    );
    return;
  }
  showRunLink(run.html_url);
  const state = run.status === "completed" ? run.conclusion : run.status;
  setStatus(
    "TestGap run",
    String(state || "queued"),
    "The page follows the newest matching workflow run. Results appear here when it completes.",
  );
  startElapsed(run.run_started_at || run.created_at);
  if (run.status === "completed") {
    stopTimers();
    await showReport(prNumber);
  }
}

function runDemo(prNumber) {
  stopTimers();
  results.classList.add("hidden");
  const since = Date.now();
  setStatus(
    "Opening the workflow dispatch page",
    "starting",
    "Choose the pull request in the new tab, then keep this page open.",
  );
  statusElapsed.textContent = "";
  window.open(dispatchPage(DEMO_REPO), "_blank", "noopener");
  poller = setInterval(() => {
    pollForRun(prNumber, since).catch((error) => {
      setStatus("Waiting for the run", "retrying", error.message);
    });
  }, POLL_MS);
  pollForRun(prNumber, since).catch((error) => {
    setStatus("Waiting for the run", "retrying", error.message);
  });
}

async function analyzeOnly(owner, repo, number) {
  stopTimers();
  results.classList.add("hidden");
  statusElapsed.textContent = "";
  setStatus("Reading the pull request", "analysis only", "Loading public metadata.");
  try {
    const pull = await getJson(`/repos/${owner}/${repo}/pulls/${number}`);
    setStatus(
      `PR #${pull.number}: ${pull.title}`,
      pull.state,
      `Analysis only: ${pull.changed_files} file(s) changed, +${pull.additions} / -${pull.deletions}. This page cannot start runs in other repositories; the TestGap workflow runs in the demo repository.`,
    );
    runLinkRow.classList.remove("hidden");
    runLink.href = pull.html_url;
    runLink.textContent = "Open the pull request";
  } catch (error) {
    setStatus("Could not read the pull request", "error", error.message);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const pasted = prUrlInput.value.trim();
  if (pasted.length > 0) {
    const parsed = parsePullRequestUrl(pasted);
    if (parsed === null) {
      setStatus(
        "Unrecognised pull request URL",
        "error",
        "Paste a public pull request URL of the form https://github.com/owner/repo/pull/123.",
      );
      return;
    }
    if (`${parsed.owner}/${parsed.repo}` === DEMO_REPO) {
      runDemo(parsed.number);
    } else {
      analyzeOnly(parsed.owner, parsed.repo, parsed.number).catch((error) => {
        setStatus("Could not read the pull request", "error", error.message);
      });
    }
    return;
  }
  const selected = form.querySelector('input[name="demo"]:checked');
  runDemo(selected === null ? 1 : Number(selected.value));
});
