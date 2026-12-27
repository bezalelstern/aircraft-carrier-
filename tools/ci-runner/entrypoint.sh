#!/bin/bash
# Registers the runner at the first start, then waits for jobs.
set -e
cd /home/runner/actions-runner
if [ ! -f .runner ]; then
  ./config.sh --unattended --replace --name ford-ci \
    --url "${REPO_URL:-https://github.com/bezalelstern/aircraft-carrier-}" --token "${RUNNER_TOKEN:?no registration token}"
fi
unset RUNNER_TOKEN
exec ./run.sh
