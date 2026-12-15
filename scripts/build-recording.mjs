// Turns a CLI JSON report into a demo recording.
//
// usage: node scripts/build-recording.mjs <report.json> <pr-number>
//
// Set TESTGAP_RECORDING_SOURCE=live when the report came from a real run; the
// default labels the recording as mocked.

import { readFileSync } from "node:fs";

const [reportPath, prArg] = process.argv.slice(2);
if (reportPath === undefined || prArg === undefined) {
  console.error("usage: build-recording.mjs <report.json> <pr-number>");
  process.exit(2);
}

const report = JSON.parse(readFileSync(reportPath, "utf8"));
const pr = Number(prArg);
if (!Number.isInteger(pr) || pr <= 0) {
  console.error("pr-number must be a positive integer");
  process.exit(2);
}

const summary = report.summary;
const parts = [
  `${summary.generated} generated`,
  `${summary.passOnHead} pass on head`,
  `${summary.verified} verified`,
  `${summary.dropped} dropped`,
];
if (summary.failedBaseline > 0) {
  parts.push(`${summary.failedBaseline} failed baseline`);
}
if (summary.mocked) {
  parts.push("(mocked)");
}

const recording = {
  format: "testgap-recording",
  recordedAt: new Date().toISOString(),
  source:
    process.env["TESTGAP_RECORDING_SOURCE"] === "live" ? "live" : "mocked",
  pr,
  repository: "gomyway/testgap-demo",
  summary: parts.join(", "),
  model: (report.models && report.models[0]) || null,
  runLog: report.runLog || null,
  verifiedTests: report.verifiedTests || [],
  droppedTests: report.droppedTests || [],
  headResults: report.headResults || [],
  mutantVerdicts: report.mutantVerdicts || [],
};

process.stdout.write(`${JSON.stringify(recording, null, 2)}\n`);
