# Run the GitHub checks on your own computer

GitHub runs the workflow `Checks` on a computer of yours (a self-hosted runner). Such runs use no included minutes. The pull requests, the dashboard and the merge agent work as before.

Not proven: GitHub may refuse also self-hosted jobs while the account is at its spending limit. Step 5 shows it.

The runner executes the code of every branch of this repository, also code that agents wrote. Therefore it gets its own Linux that cannot see your Windows files.

## 1. A Linux only for the tests

In PowerShell, run as administrator:

```powershell
wsl --update
wsl --install Ubuntu-24.04 --name ford-ci
```

Windows may ask for a restart. Choose a user name and a password when Ubuntu asks.

## 2. Close the doors to Windows

In the Ubuntu window:

```sh
printf '[automount]\nenabled=false\n[interop]\nenabled=false\n' | sudo tee -a /etc/wsl.conf
```

Then in PowerShell: `wsl --terminate ford-ci`, and open it again with `wsl -d ford-ci --cd ~`.

## 3. Tools

```sh
sudo apt-get update
sudo apt-get install -y git curl ca-certificates gh
curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt-get install -y /tmp/chrome.deb
sudo mkdir -p /opt/hostedtoolcache && sudo chown "$USER" /opt/hostedtoolcache
```

## 4. The runner

On GitHub: the repository, Settings, Actions, Runners, New self-hosted runner, Linux, x64. Copy the commands of that page into the Ubuntu window, and press Enter at every question. The token on that page is a secret. Do not send it to a chat.

The last command, `./run.sh`, waits for jobs. Keep its window open. Start it later with:

```sh
cd ~/actions-runner && ./run.sh
```

## 5. Switch over

On GitHub: Settings, Secrets and variables, Actions, tab Variables, New repository variable. Name `CI_RUNNER`, value `self-hosted`.

Then open Actions, choose the newest run of the branch `ci/self-hosted`, and choose "Re-run all jobs". The window of step 4 should show the job `fast` within a minute. If GitHub shows the billing message again, this way does not work before the limit is renewed: delete the variable.

## While it runs

- The computer must be on and must not sleep (Windows: Settings, System, Power). A job that finds no machine waits, and fails after a day.
- One runner does one job at a time. All browser tests together can take an hour or more.
- The tests draw with software graphics, so the graphics card does not help them.
- A branch uses your computer after it has this version of `.github/workflows/checks.yml`, which means after it took in `main` once this is merged.

## Back to GitHub

Delete the variable `CI_RUNNER`.
