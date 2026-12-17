# Known limitations

A generated test can be wrong for the code it targets; TestGap drops any test
that fails on the unchanged head, and the run reports how many were kept.
