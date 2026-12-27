# Project dashboard

Private page: [Ford project dashboard](https://claude.ai/artifact/BwHwA2q5vrgzXKFhLuyFG2), artifact slug `588ffc67-8e9e-42b9-80ce-cacdc1774d3f`. Source: `apps/dashboard`. It shows the live flight deck, all tasks, every model with its versions, the reviews that wait for Bezalel and the merges.

**Every merge into main waits for Bezalel's approval in the dashboard**, documents and tests included. Only the merge agent merges. A working chat never writes to `decisions` or `merges`.

## What a working chat reports

Use the claude-artifacts tools `db_get`, `db_list` and `db_write` with the slug above. A document that exists needs `ifVersion` from the latest read. Times are milliseconds since 1970. All text is short, plain English.

| When | Write |
| --- | --- |
| Before the work | Read `tasks/<number>` and the open `notes` of the model. Stop if another chat runs the task, or if a running task lists the same files in `writes` |
| Start | `tasks/<number>`: `state: "running"`, `seen`, `note`, `branch`, `round`, `writes` (folders or files), `progress` 0 to 100 |
| At each step, at least every 20 minutes | `tasks/<number>`: `seen`, `note`, `progress`. After 30 minutes without a report the task shows no sign of life |
| Stuck | `state: "blocked"` and the reason in `note` |
| Finished | The branch is pushed, then a review as below, and `state: "review"`, `seen` |
| Something worth telling | `events/<time in base 36>`: `{at, text}`, one sentence |

Work without a task number gets a new document such as `tasks/r-s52` with `title`, `needed` (First story, Living ship or Extra), `who: "Claude"` and `waits: []`.

A task waits as long as a task number in its `waits` is not done. The page works that out itself.

## Topics and agents

The board is ordered by topic. Each topic has sub-topics, and each sub-topic has an agent with a model and an effort that Bezalel sets in the page. `agents/<id>`: `topic`, `topicOrder`, `name`, `order`, `stages`, `brief`, `areas`, `model` (`fable`, `opus`, `sonnet`, `haiku`), `effort` (`low`, `medium`, `high`, `xhigh`, `max`). Only Bezalel changes `model`, `effort` and `brief`.

A task belongs to the agent in its field `agent`, otherwise to the agent that lists its `stage`. A new task gets `agent`.

`runs/<id>` is one start of an agent: `agent`, `task`, `title`, `note`, `model`, `effort`, `at`, `state` (`asked`, `running`, `done`, `stopped`), `seen`, and `stop: true` when Bezalel asks it to stop. The starter is described in [topic-agent.md](../apps/dashboard/topic-agent.md). The model and the effort count for the work itself, which runs in one subagent. The starter runs on its own model.

## The flight deck in the installed app

Some views, such as the page installed as an app, do not run one artifact inside another. The page then shows its own copy of the flight deck from `deck/`. After every update of the flight deck page, publish the same files under `deck/` in this artifact (`publish_files`, mode `patch`) and set `system/environment.deck` to the commit. Until then the page says that its copy is behind. Reviews show a button that opens the version in its own window.

## The Map screen

`map/index.html` in this artifact is the deck map of `apps/deck`. After a change there, run `node tools/deck-page.mjs` and publish `Ocean/dist/Ford-Deck-Map.html` as `map/index.html` (`publish_files`, mode `patch`).

## A review

`reviews/<short id>`:

```json
{
  "title": "Crash crane, round Q02",
  "kind": "model",
  "branch": "feature/crash-crane", "commit": "<all 40 characters>", "files": 12,
  "at": 1798120000000, "status": "open", "tasks": ["401"],
  "changes": ["What is new, one point each", "What to look at", "What is still missing"],
  "checks": [{"name": "Tests on GitHub", "state": "passed", "detail": "optional"}],
  "model": "crane", "now": "Q02", "old": "Q01",
  "contains": [], "conflicts": [], "paths": ["Simulation/Web/crane.js"]
}
```

- `contains`, `conflicts` and `paths` come from `node tools/chain.mjs` on the pushed branch, after `git fetch origin '+refs/heads/*:refs/remotes/origin/*'`. Copy them as printed, and `commit` too. They are needed for every review.

- `state` of a check is `passed`, `failed` or `open`. Say in `detail` what did not run on GitHub. A failed check blocks the approval.
- Open a pull request first, so that the browser tests are done before the review.
- A newer commit needs a new `commit` in the review, and a new approval.
- `kind: "model"` compares two rounds of one document in `models`. Add the web GLB to the page under `models/` and the rig JSON under `rigs/` with `publish_files` in patch mode, then add the round to `models/<id>.rounds` with `state: "review"`.
- `kind: "scene"` compares two builds of the viewer, for sea, sound and behaviour. `now` and `old` are `{name, url}`. Build with `node Ocean/experience.mjs`, split with `tools/split-page.mjs` and create a private artifact from the files.
- `kind: "files"` is for documents and tools. `link` is the pull request.

A round in `models`: `id`, `file`, `bytes`, `triangles`, `draws`, `summary`, `state` (`main`, `review` or `old`), and for aircraft `rig`. `paint` is a second GLB that holds the materials, as for the air wing. The model has `name`, `order`, `kind` (`ship`, `aircraft`, `tractors`, or `page` for a model with a page of its own, as the people in `crew/index.html` from `node Crew/build.mjs`) and `rounds`, newest first. A new kind of rig needs code in `apps/dashboard/rigs.js`.

## Chains of rounds

A round that stands on another round that is not merged contains it. The page then shows one card for the whole chain, and its approval covers every round in it: `decisions.covers` lists them as `{review, branch, commit}`. An older version of a round inside a chain blocks the approval.

- Start from `main` when the task allows it. Stand on an open round only when the task needs it.
- Before the start, compare the files of the task with `paths` of every open review and with `writes` of every running task. If they meet and the task does not need that round, wait. The page does not start an agent whose `areas` (folders or files in `agents/<id>`) meet them.
- A review in `conflicts` with `main` cannot be approved. The page offers to let an agent update it. While another review that is in conflict with it is being merged, it waits.
- After each merge the merge agent runs `tools/chain.mjs` for every open review and writes the three fields again, and `commit` stays as it was.
- An update of a branch changes its commit, so it needs a new `commit` in the review and a new approval.

## If it was sent back

`decisions` holds a document with `action: "return"` and the reason in `note`. Notes on parts are in `notes`, with model, round and part.

## Merge agent

A scheduled task without a schedule, "Ford merge agent". The page starts it after an approval. Its rules are in its own prompt: the approved commit and the rounds it covers, one merge at a time, green tests, no force push, no conflict solved by itself. It then updates the flight deck page and the task.

## Change the page

Edit `apps/dashboard`, test, then publish the changed files to the same artifact in patch mode.

```sh
python3 apps/dashboard/test.py SEED.json SITE_DIR SHOTS_DIR
```

`SEED.json` is a copy of the collections, `SITE_DIR` holds `models/` and `rigs/`. It also tests every view without embedded pages. `THREE` can name another folder of three.js. The test uses a stand-in for the project data and software WebGL. The page is laid out for a computer. The phone layout only stacks the parts.
