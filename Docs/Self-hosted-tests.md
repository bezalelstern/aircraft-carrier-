# Run the GitHub checks on your own computer

GitHub runs the workflow `Checks` on a computer of yours (a self-hosted runner). Such runs use no included minutes. The pull requests, the dashboard and the merge agent work as before.

Not proven: GitHub may refuse also self-hosted jobs while the account is at its spending limit. "Switch over" below shows it.

The runner executes the code of every branch of this repository, also code that agents wrote. Therefore it gets its own Linux that cannot see your Windows files.

## With Docker Desktop (the short way)

Copy the folder `tools/ci-runner` to your computer and double-click `start.cmd`. It builds the test machine, opens the GitHub page for the registration token and starts the runner in a container named `ford-ci`. The container has no folder of your computer. It starts again when Docker Desktop starts. The token is a secret: paste it into that window only.

Then continue at "Switch over". Remove the runner with `docker rm -f ford-ci` and in GitHub under Settings, Actions, Runners.

## Switch over

On GitHub: Settings, Secrets and variables, Actions, tab Variables, New repository variable. Name `CI_RUNNER`, value `self-hosted`.

Then open Actions, choose the newest run of the branch `ci/self-hosted`, and choose "Re-run all jobs". `docker logs -f ford-ci` should show the job `fast` within a minute. If GitHub shows the billing message again, this way does not work before the limit is renewed: delete the variable.

## While it runs

- Docker Desktop must run. The computer must be on and must not sleep (Windows: Settings, System, Power). A job that finds no machine waits, and fails after a day.
- One runner does one job at a time. All browser tests together can take an hour or more.
- The tests draw with software graphics, so the graphics card does not help them.
- A branch uses your computer after it has this version of `.github/workflows/checks.yml`, which means after it took in `main` once this is merged.

## Back to GitHub

Delete the variable `CI_RUNNER`.
