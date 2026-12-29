# Project dashboard plan (proposal)

24 December 2026. Planned at Bezalel's request, by Claude. **Bezalel approved the start of the build on 24 December, 16:50. Desktop first, iPhone later.**

## State, 24 December 2026, 17:15

First version built: [Ford project dashboard](https://claude.ai/artifact/BwHwA2q5vrgzXKFhLuyFG2), slug `588ffc67-8e9e-42b9-80ce-cacdc1774d3f`. Source: `apps/dashboard` and `Docs/Dashboard.md` on branch `feature/dashboard`, commit fc11543. That branch waits for approval in the dashboard and is the first test of the merge agent.

- Built: main screen with the embedded flight deck and tasks, review screen, comparison (side by side, slider, flicker), moving parts, notes on parts, model library with 6 models and 13 versions, merges with undo, summary since the last visit, warning when two tasks write the same files.
- Merge agent: scheduled task "Ford merge agent" without a schedule. Its runs go ahead without asking. There is no hourly run: the dashboard shows when a start failed and offers to try again.
- The flight deck without I12, to compare the sound: https://claude.ai/artifact/4sq1Ct4aq4fE21AQ3i8fZb
- Tested with stand-in data in software graphics only. **Not proven yet:** the embedded flight deck and its sound inside the page, and speed on Bezalel's computer.
- Not built: automatic pictures of differences, showing a single model inside the flight deck from the dashboard, people in the library, the iPhone layout.

## Topics and agents, 24 December 2026, 18:50

Asked for by Bezalel: tasks by topic, and a separate agent for each sub-topic with a model and an effort he sets.

- In the page now: 4 topics (Simulation, Design, Sound, Quality and release) with 13 agents. Each has model, effort, instructions, its tasks, Start and Stop. All begin with Opus and high effort, chosen by Claude as a start.
- Source: branch `feature/dashboard-topics`, commit 2135358, pull request #8. It contains fc11543, so it replaces that review. Rules: `Docs/Dashboard.md` there.
- **Automatic start is switched on** since 24 December, 19:36, with Bezalel's permission: scheduled task "Ford topic agent" (`trig_014EX5RCxyUgtKvfJVSvSqvM`, text in `apps/dashboard/topic-agent.md`). It runs only when he presses Start. Proven at 19:37: a test run with Sonnet answered as Sonnet 5.6. The effort was passed on, but a run cannot prove it.
- **Installed app:** the page installed as an app showed no flight deck, because artifacts did not run inside the artifact there. The page now falls back to its own copy in `deck/`. Bezalel confirmed on 24 December that the ship shows in the app again. The merge agent also updates that copy since 19:36 (step F of its text). No merge has run with that step yet.
- The merge agent works from the page: it merged pull request #6 after an approval.

## Merges without surprises, 24 December 2026, 20:20

After I14 to I17 and F03 blocked each other, Bezalel agreed to five changes. Branch `feature/merge-flow`, commit 9610e72, pull request #14, review `merge-flow`. It contains `release/i17-f03` with I14 to I17 and replaces it: all 11 browser tests passed there in about 11 minutes, while the old run would have taken 50. F03 is on `main` since 20:32. I12 and I18 need an update after it, because the claims moved from `config/rounds.json` to `config/rounds/`.

1. A chain of rounds is one card, and one approval covers it (`decisions.covers`). In the page and in the text of the merge agent now.
2. An approval that cannot work is blocked with the reason: conflict with `main`, an older version of a round inside, or a review it conflicts with is being merged. In the page now. Rules: `apps/dashboard/flow.js`.
3. One claim file for each round in `config/rounds/`, space between the lines of `config/versions.json`, no versions in shared headings.
4. The browser tests on GitHub run on up to four machines at the same time.
5. An agent has `areas` (files) and does not start while an open review or a running task changes them.

**For every review:** run `node tools/chain.mjs` and copy `contains`, `conflicts` and `paths` into it. Without these fields the page cannot see chains and conflicts. After each merge the merge agent renews them.

The merge agent runs on Sonnet since 19:47 (Bezalel left the choice to Claude).

## What Bezalel asked for

- One dashboard: the full environment on part of the screen, task management beside it (running now, waiting).
- When a task finishes, for example a model: show it, operate it, compare it with the previous version, approve the merge.
- One dedicated agent does the merges. The result then goes straight into the environment.
- Pick any model, look at it alone and see how it moves.
- More ideas welcome.

## Screens (proposed)

| Screen | Content |
| --- | --- |
| Main | Environment (about two thirds), tasks beside it: waiting for Bezalel, running, waiting (with the reason), done. On a phone the environment is on top and the tasks below |
| Review | New and previous version, with one camera and one set of motion controls for both. Modes: side by side, slider, flicker. Below: what changed, checks, triangles, draw calls, file size. Buttons: approve, send back with a note |
| Model library | Every model alone, its moving parts from `Motion.json` and the rig files, its rounds |
| Merges | Queue, current step, history, undo |

Two kinds of review: a model is compared as two GLB files in one light scene. A change of sea, sound or behaviour is reviewed in a full preview build of its branch, one version loaded at a time, because one build is about 47 MB.

## How it works (proposed)

- A private artifact page. It embeds the existing page "Ford Flight Deck Control", so that viewer is not rebuilt.
- Task state lives in the page's database (`db`). Working chats write to it: started, progress, ready for review, blocked. No update for 30 minutes shows as "no sign of life".
- The 78 tasks of the living ship checklist are imported once. After that the dashboard is the only place for task status, and the Sheet is an archive. Round IDs stay in `config/rounds.json`.
- Approve stores the decision with the exact commit, then starts the merge agent: a scheduled task that the page fires through the Claude Code Remote connector (`fire_trigger`). An hourly run picks up anything missed.

## Merge agent rules (proposed)

1. Merges only a commit that Bezalel approved in the dashboard. A newer commit on the branch needs a new approval.
2. One merge at a time. Two ship rounds from the same parent never merge: the second goes back to be rebuilt on the new parent.
3. Browser tests (13 to 26 min) run before the review, so approval is not followed by a long wait. If `main` moved since, the affected tests run again.
4. Checks must be green. GitHub does not enforce this on the current plan, so the agent does.
5. After the merge: build, update the private environment page, mark the task done, open the tasks that waited for it.
6. On a conflict or failed check: stop, explain on the card, change nothing in `main`. Never force push.
7. Undo is a revert commit, and it also goes through the checks.

## Stages

| Stage | Result | Done when |
| --- | --- | --- |
| 0. Proof | Test page: a button starts an agent, the agent writes back, the environment runs embedded | All three work on Bezalel's computer and phone |
| 1. Main screen | Environment and live tasks | Two chats report to it without a collision |
| 2. Review | Model comparison and approval | One real model reviewed. F02 against F01 is a good test |
| 3. Merge agent | Approval to updated environment | One real round goes through, and one deliberate conflict is stopped |
| 4. Library and extras | Single models, history, extras below | |

## Extra ideas

- Notes pinned to a part of the model, sent back to the working agent.
- Automatic pictures from fixed cameras, old against new, with the changed areas marked.
- History slider for each model, from the Timelapse rounds.
- Collision warning when two tasks write the same files.
- Sound comparison, old against new. I12 waits for exactly this.
- "Since your last visit" summary.

## Not verified yet

- Starting the merge agent from the page, and whether its runs stop to ask for approval. Stage 0 answers both. Without it, the hourly run still works.
- Speed on a real phone or graphics card.
- Sound inside the embedded environment.

## Decided by Bezalel, 24 December 2026

For now every merge waits for his approval, documentation and tests included. He may change this later.
