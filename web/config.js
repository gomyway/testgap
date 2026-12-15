// Demo page configuration.
//
// mode "recorded" replays the stored run recordings in ./recordings and makes
// no network request at all. mode "live" follows real workflow runs through
// the public GitHub API and falls back to a recording automatically when no
// run can be read (access or rate limits).
window.TestGapConfig = { mode: "recorded" };
