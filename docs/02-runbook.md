# Runbook: setup, schedule, demo, fallbacks

## Repo setup, once

1. Create `Badri-Rajendran/pulse-guard`, public.
2. Repo → Settings → Variables → `REFLEX_BOT_LOGIN` = the exact login shown in
   Reflex → Organization → Integrations → GitHub. Do not guess it. Every loop
   guard and every provenance check keys off this string.
3. Create labels `depsafe` (green) and `dbsafe` (blue).
4. Copy both workflows into `.github/workflows/`.
5. Ruleset on `main`: require pull request, require status check **`gate`**.
   The check name is the job id, not the workflow name. Getting this wrong is
   the single most common way this setup silently does nothing.
6. Connect the GitHub integration in Reflex to this repo.
7. Store `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` as Reflex org secrets for the
   approval email. Never put them in the blueprint.

---

## Schedule against the 11:00-18:00 build window

| Time | Task | Cut if late |
|---|---|---|
| 11:00-11:20 | Repo, labels, ruleset, workflows, `REFLEX_BOT_LOGIN` | never |
| 11:20-12:00 | **Blueprint build starts.** Kick this off FIRST - it builds while you do other things | never |
| 11:30-12:15 | Phase 1 via the Codex prompt, in parallel with the blueprint build | never |
| 12:15-12:30 | Verify Phase 1 green, push to main | never |
| 12:30-13:00 | Both personas created, one manual session each on a hand-made broken branch | never |
| 13:00-13:30 | Seed the demo PR, keep it draft | never |
| 13:30-14:30 | Automation: trigger, filter, two parallel agent nodes, verdict parse, label | never |
| 14:30-15:00 | **First full end-to-end run.** Detection plus labels only | never |
| 15:00-16:00 | Fix loop: fix branch, Inbox approval gate, rebase-merge, re-label | cut to detection-only |
| 16:00-16:30 | Approval email via SMTP | cut |
| 16:30-17:00 | Axon: verify events land, screenshot the cost view | cut |
| 17:00-17:30 | **Record a clean full run.** Non-negotiable | never |
| 17:30-18:00 | Rehearse the live demo twice, reset the PR, submit | never |

**The 15:00 checkpoint decides your project.** If detection plus parallel labels
is not green end to end by 15:00, cut the fix loop and demo detection and gating
only. That still exercises devboxes, blueprints, personas, automations, Gateway,
and Axon - six surfaces, and a working demo beats an ambitious broken one every
single time.

---

## Demo script, 4 minutes

**0:00 Frame the problem.** Show the PR diff. "One line in requirements.txt, one
migration file. Both look fine. Both are broken, and CI catches neither, because
the migration applies cleanly and the dependency only fails at runtime."

**0:30 One gesture.** Click "Ready for review." Say nothing else. Let the click
be the whole input.

**0:45 Show the fan-out.** Two Reflex sessions side by side, both streaming. "Two
devboxes, hardware isolated, booted from a prebuilt blueprint. One only knows
about dependencies, one only knows about schemas. Neither can see the other's
filesystem."

**1:30 The dependency finding.** Point at the real ImportError traceback.

**2:00 The migration finding - your best moment.** "The migration applied
cleanly. It even backfilled the data. Static analysis would call this safe.
This agent has a live database and a running app, so it hits the endpoint and
gets `no such column: comments.body`. That is a bug you cannot find without
actually executing the thing."

**2:45 Human in the loop.** Show both Inbox cards. Approve. "Agents propose,
humans decide. And the agent pushed to GitHub without ever holding the token -
the Gateway injected it."

**3:15 The gate closes.** Labels go green, merge-gate flips green, merge button
unlocks. Then apply `depsafe` by hand on a second PR and show it get stripped
with a comment. "The label is evidence, not an opinion."

**3:45 Axon.** Every tool call, every approval, live cost for the whole run.

---

## Fallbacks, decided in advance so you are not deciding on stage

| Failure | Fallback |
|---|---|
| Automation does not fire | Launch both personas manually from the Reflex UI. Same two devboxes, same output, one extra click. Rehearse this path. |
| An agent hangs past 3 min | Cut to the recording. Keep it open in a tab, already scrubbed to 0:00. |
| Verdict JSON fails to parse | Fail closed is correct behaviour - say so out loud, show the PR comment, move on. It reads as rigour, not as a bug. |
| Rebase conflicts | Approve only the deps lane live, show the db lane from the recording. |
| Wifi dies | The recording. Have it downloaded locally, not streaming. |

---

## What to say when a judge asks "why two sandboxes instead of one agent?"

Three reasons, in this order:

1. **Prompt focus.** A single agent auditing both lanes splits attention and
   misses the subtle one. The migration break is subtle - it only shows up under
   execution - and it is exactly what a distracted agent drops.
2. **Blast radius.** The deps lane deliberately rebuilds the venv from an
   untrusted `requirements.txt`. If that wrecks the environment, it wrecks its
   own box and nothing else. The migration lane keeps a clean interpreter.
3. **Wall clock.** They run in parallel, so the PR is audited in the time of the
   slower lane, not the sum. That is the whole reason the execution layer has to
   be devboxes rather than one CI runner.
