# No GitHub tests until 1 January 2027

Written 27 December 2026, at Bezalel's request. **Applies to every chat and agent that works on the ship.**

## What happened

The GitHub account reached its spending limit. Since 27 December, 02:25, GitHub starts no test: each job ends after two seconds with the message "The job was not started because recent account payments have failed or your spending limit needs to be increased". This is not an error in the code. Bezalel expects the tests back on 1 January 2027. The exact renewal date is on the page Billing & plans.

Pushing, branches, pull requests and the dashboard work as before. GitHub itself does not block a merge.

## What to do until then

1. Push, claim rounds and open pull requests as usual. A red check that ran for about two seconds is this limit, not your change. Do not start it again.
2. Test in the working chat, before the review:

   ```sh
   npm ci --prefix Ocean
   node tools/rounds.mjs check origin/main
   node Ocean/experience.mjs
   node --test tests/*.test.mjs
   for f in Ocean/*.test.mjs Landing/Source/test.mjs Simulation/Source/test.mjs; do node "$f" || echo "FAILED $f"; done
   (cd Timelapse && python3 -c "import sys; sys.path.insert(0,'Scripts'); from film import timeline; timeline()")
   node tools/affected.mjs origin/main   # names the browser tests
   CHROMIUM=/usr/bin/google-chrome python3 tests/NAME.py   # each of them
   ```

3. While you work, run only the tests that belong to the change. Run the full list once, on the commit that goes to review. Start it as one job in the background and look at it seldom: the tests cost no tokens, but every look does.
4. In the review in the dashboard, write two checks:
   - `Tests in the working chat`: `passed` or `failed`, with the names of the tests and "software graphics".
   - `Tests on GitHub`: `open`, with the detail "off until 1 January, spending limit". Do not write `failed`, because that blocks the approval.
5. A new commit after the tests needs the affected tests again.

## Merges

The merge agent stops on every check that is not green, so **an approval given now will not be merged.** Its rules have not been changed. Bezalel can decide that tests in the working chat are enough until 1 January. Without that decision, the merges wait.

## When the tests are back

1. Start the checks of the open pull requests again: "Re-run all jobs" on the pull request, or an update from `main`. Open on 27 December: 24, 25, 26 and 27.
2. Set `Tests on GitHub` in each open review to the real result, then try stopped approvals again.
3. Delete this document, or mark it as finished.

## A way around it: tests on Bezalel's computer

Branch `ci/self-hosted` (27 December, not merged, no review yet): with the repository variable `CI_RUNNER` = `self-hosted`, the checks run on his own computer (Docker container `ford-ci`, files in `tools/ci-runner`). Instructions: `Docs/Self-hosted-tests.md` on that branch. Bezalel added the variable on 27 December, and GitHub queued a self-hosted job despite the spending limit. The runner `ford-ci` is installed and works: the job `fast` passed on it on 27 December (about 6 minutes). Browser tests have not run on it yet. Pull request 31, review `ci-self-hosted` in the dashboard, waits for his approval. After that merge, try S52 and the crew library again.

Later on 27 December: pull request 31 is merged. S52 was stopped by the Node test on sharing tests between machines; it is fixed in commit 9590662, and Bezalel approves it again when its browser tests pass. The benchmark test is fixed in commit 3f9d3fd (marked skip ci, its checks run at the merge). Both change `tests/tools.test.mjs` in the same way, so they do not collide.

**Too slow for browser tests, 27 December, 15:38.** On his computer the test `quality` did not finish in 82 minutes, and the group was cut off at its 90 minute limit. The same commit passed it in 2 minutes in the working chat. The cause is not known. Until it is found, use his computer only for the job `fast`, and run the browser tests in the working chat: all 17 took about 22 minutes. S52 was merged this way at 16:11, at his request (main 4498494). Cancel browser runs that wait in his queue, because they block everything behind them.

## So that it does not happen again

Counted from the job times, December used about 2,080 minutes, 1,150 of them on 24 December. Pull requests used about 1,470 and plain pushes about 610. The free plan includes about 2,000 minutes a month for private repositories.

Ideas, not decided: browser tests only for pull requests that are ready and not for drafts, and one push at the end of a round in place of many small ones.
