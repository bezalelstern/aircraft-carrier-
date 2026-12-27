# A test machine for the workflow Checks, see Docs/Self-hosted-tests.md.
FROM ubuntu:24.04
ENV LANG=C.UTF-8 DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y ca-certificates curl git gh jq lsb-release python3 python3-venv unzip xz-utils zstd fonts-dejavu fonts-noto-core \
 && curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
 && apt-get install -y /tmp/chrome.deb \
 && rm /tmp/chrome.deb
RUN useradd -m runner && mkdir -p /opt/hostedtoolcache /home/runner/actions-runner
WORKDIR /home/runner/actions-runner
# The newest runner. It also updates itself later.
RUN version=$(curl -fsSL -o /dev/null -w '%{url_effective}' https://github.com/actions/runner/releases/latest | sed 's#.*/v##') \
 && curl -fsSL "https://github.com/actions/runner/releases/download/v$version/actions-runner-linux-x64-$version.tar.gz" | tar xz \
 && ./bin/installdependencies.sh \
 && chown -R runner /opt/hostedtoolcache /home/runner
COPY entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh && chmod 755 /entrypoint.sh
USER runner
ENTRYPOINT ["/entrypoint.sh"]
