// TestGap demo page.
//
// Two modes, chosen in ./config.js:
//
// - "recorded" (default): replays a stored run from ./recordings. The page
//   makes no GitHub request and shows a banner naming the recording time and
//   whether that recording came from a real or a mocked run.
// - "live": opens the repository's workflow dispatch page and follows the
//   newest matching run through the public GitHub API. When that read fails
//   with an access or rate limit, the page falls back to the recording and
//   says why.
//
// The page is static and holds no credentials.

import {
  CANONICAL_RECORDING_URL,
  DEFAULT_REPLAY_PR,
  canonicalBannerText,
  classifyRunResponse,
  fallbackReason,
  recordingModelLabel,
} from "./fallback.js";

const DEMO_REPO = "gomyway/testgap-demo";
const WORKFLOW_FILE = "testgap.yml";
const COMMENT_MARKER = "<!-- testgap-action -->";
const API = "https://api.github.com";
const POLL_MS = 5000;
const FALLBACK_STATUSES = new Set([401, 403, 429]);

const config = window.TestGapConfig || {};
const MODE = config.mode === "live" ? "live" : "recorded";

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
const banner = document.getElementById("banner");
const bannerText = document.getElementById("banner-text");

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

function showRunLink(url, label) {
  runLink.href = url;
  runLink.textContent = label || "Open the Actions run";
  runLinkRow.classList.remove("hidden");
}

function hideBanner() {
  banner.classList.add("hidden");
}

function showBanner(recording, reason) {
  const source =
    recording.source === "mocked" ? "mocked run" : "LIVE run";
  const when =
    typeof recording.recordedAt === "string"
      ? recording.recordedAt.replace("T", " ").replace("Z", " UTC")
      : "unknown time";
  const suffix = reason ? ` · ${reason}` : "";
  bannerText.textContent = `recorded ${when} — ${source}${suffix}`;
  banner.classList.remove("hidden");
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
    const error = new Error(`GitHub API answered ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function renderRecording(recording) {
  results.classList.remove("hidden");
  resultsTitle.textContent = `Recorded report — demo PR ${recording.pr}`;
  resultsSummary.textContent = recording.summary || "";
  resultsBody.textContent = "";
  resultsBody.classList.add("hidden");

  const container = document.getElementById("recorded-report");
  container.textContent = "";
  container.classList.remove("hidden");

  if (recording.note) {
    container.appendChild(element("p", "muted", recording.note));
  }

  if (recording.verifiedTests.length > 0) {
    container.appendChild(element("h3", null, "Verified tests"));
    for (const test of recording.verifiedTests) {
      const card = element("div", "test-card");
      card.appendChild(element("h3", null, test.functionId));
      card.appendChild(
        element(
          "p",
          "muted",
          `Kept ${test.testFile}: caught ${test.caught.length} of ${test.mutantsTotal} mutants.`,
        ),
      );
      const list = element("ul");
      for (const mutant of test.caught) {
        list.appendChild(
          element(
            "li",
            null,
            `${mutant.id} (${mutant.description}) at ${test.file}:${mutant.line}`,
          ),
        );
      }
      card.appendChild(list);
      const code = element("pre", "report", test.code);
      card.appendChild(code);
      container.appendChild(card);
    }
  }

  if (recording.mutantVerdicts.length > 0) {
    container.appendChild(element("h3", null, "Mutation verdicts"));
    const list = element("ul");
    for (const verdict of recording.mutantVerdicts) {
      list.appendChild(
        element(
          "li",
          null,
          `${verdict.state} ${verdict.mutantId} (${verdict.description}) at line ${verdict.line}`,
        ),
      );
    }
    container.appendChild(list);
  }

  if (recording.headResults.length > 0) {
    container.appendChild(element("h3", null, "Head results"));
    const list = element("ul");
    for (const result of recording.headResults) {
      list.appendChild(
        element(
          "li",
          null,
          `${String(result.status).toUpperCase()} ${result.file} > ${result.name}`,
        ),
      );
    }
    container.appendChild(list);
  }

  if (recording.droppedTests.length > 0) {
    container.appendChild(element("h3", null, "Dropped tests"));
    const list = element("ul");
    for (const dropped of recording.droppedTests) {
      const where = dropped.testFile || "no file";
      list.appendChild(
        element(
          "li",
          null,
          `${where} (${dropped.functionId}): ${dropped.reason}`,
        ),
      );
    }
    container.appendChild(list);
  }

  const modelLabel = recordingModelLabel(recording);
  container.appendChild(element("p", "muted", modelLabel.text));

  if (recording.runLog) {
    container.appendChild(
      element(
        "p",
        "muted",
        `Run log: ${JSON.stringify(recording.runLog)}`,
      ),
    );
  }
}

async function playRecording(prNumber, reason) {
  stopTimers();
  statusElapsed.textContent = "";
  setStatus("Playing the recording", "recorded", "Loading the stored run.");
  let recording;
  try {
    const response = await fetch(`./recordings/pr-${prNumber}.json`);
    if (!response.ok) {
      throw new Error(
        `no recording for demo PR ${prNumber} (HTTP ${response.status})`,
      );
    }
    recording = await response.json();
  } catch (error) {
    hideBanner();
    setStatus("No recording available", "error", error.message);
    return;
  }
  showBanner(recording, reason);
  setStatus(
    `Recorded run — demo PR ${recording.pr}`,
    "recorded",
    "This is a stored recording, not a live run.",
  );
  renderRecording(recording);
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
    results.classList.remove("hidden");
    resultsTitle.textContent = "Report";
    resultsSummary.textContent = "";
    resultsBody.textContent = report.body.replace(COMMENT_MARKER, "").trim();
  } catch (error) {
    results.classList.remove("hidden");
    resultsTitle.textContent = "Report";
    resultsSummary.textContent = `Could not load the report: ${error.message}`;
    resultsBody.textContent = "";
  }
}

async function playCanonicalFallback(reason) {
  stopTimers();
  statusElapsed.textContent = "";
  try {
    const response = await fetch(CANONICAL_RECORDING_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const recording = await response.json();
    banner.classList.remove("hidden");
    bannerText.textContent = canonicalBannerText(recording, reason);
    setStatus(
      "Recorded run",
      "recorded",
      reason === "no key"
        ? "No model key is configured, so the canonical saved run is playing."
        : "The model key was rejected, so the canonical saved run is playing.",
    );
    renderRecording(recording);
  } catch (error) {
    hideBanner();
    setStatus("No recording available", "error", error.message);
  }
}

async function startLiveRun(prNumber) {
  stopTimers();
  hideBanner();
  results.classList.add("hidden");
  statusElapsed.textContent = "";
  if (config.liveBackend !== true) {
    await playCanonicalFallback(fallbackReason({ keyPresent: false }));
    return;
  }
  setStatus(
    "Starting a live run",
    "starting",
    "Asking the demo backend to dispatch the workflow.",
  );
  let response;
  try {
    response = await fetch("./api/run", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pr: prNumber }),
    });
  } catch {
    await playCanonicalFallback(fallbackReason({ keyPresent: false }));
    return;
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const decision = classifyRunResponse(response.status, payload);
  if (decision.fallback) {
    await playCanonicalFallback(decision.reason);
    return;
  }
  const since = Date.now();
  setStatus(
    "Opening the workflow dispatch page",
    "starting",
    "Choose the pull request in the new tab, then keep this page open.",
  );
  window.open(`https://github.com/${DEMO_REPO}/actions/workflows/${WORKFLOW_FILE}`, "_blank", "noopener");
  const attempt = () => {
    pollForRun(prNumber, since).catch((error) => {
      if (FALLBACK_STATUSES.has(error.status)) {
        playCanonicalFallback(fallbackReason({ keyPresent: true, status: error.status }));
        return;
      }
      setStatus("Waiting for the run", "retrying", error.message);
    });
  };
  poller = setInterval(attempt, POLL_MS);
  attempt();
}

function runDemo(prNumber) {
  if (MODE !== "live") {
    playRecording(prNumber);
    return;
  }
  startLiveRun(prNumber).catch((error) => {
    setStatus("Could not start the run", "error", error.message);
  });
}

async function analyzeOnly(owner, repo, number) {
  stopTimers();
  hideBanner();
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
    showRunLink(pull.html_url, "Open the pull request");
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
  runDemo(selected === null ? DEFAULT_REPLAY_PR : Number(selected.value));
});

// Default replay: with no mode chosen, show the canonical LIVE ky PR 867
// recording under its recorded-run banner.
if (MODE !== "live") {
  playRecording(DEFAULT_REPLAY_PR);
}
