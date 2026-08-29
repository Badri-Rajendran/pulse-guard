# Reflex automation: `pr-change-audit`

Reflex can generate the graph from a description. Paste the block at the bottom
into the "describe your automation" box first, then correct the nodes by hand
against this spec. Building it by description is faster and it is also a nice
thing to show a judge.

---

## Node graph

```
[1] trigger: github_pr
      |
[2] filter: gate
      |
      +-------------------------------+
      |                               |
[3a] agent: depsafe-auditor      [3b] agent: dbsafe-auditor     <- PARALLEL
      |                               |
[4a] parse verdict               [4b] parse verdict
      |                               |
[5a] branch on status            [5b] branch on status
      |                               |
   safe ---> [7a] label          safe ---> [7b] label
   fixed --> [6a] approval gate   fixed --> [6b] approval gate
      |          + email                |        + email
      |          approve                |        approve
      |            |                    |          |
      |      agent_control.prompt       |    agent_control.prompt
      |      "rebase and merge"         |    "rebase and merge"
      |            |                    |          |
      +------> [7a] label depsafe       +----> [7b] label dbsafe
      |                               |
[8a] agent_control.complete      [8b] agent_control.complete
```

Both lanes are fully independent. Neither waits for the other. That is the whole
visual argument of the demo, so make sure your screen layout shows both sessions
side by side.

---

## [1] Trigger

`github_pr`, repository `Badri-Rajendran/pulse-guard`.

## [2] Filter

All must hold or the automation does not start:

| Condition | Reason |
|---|---|
| `action == "ready_for_review"` | the one gesture that starts everything |
| `baseBranch == "main"` | ignore stacked PRs |
| `sender != "<reflex-bot-login>"` | **the loop guard** - without this, the agent's own fix push re-enters the automation and you get an infinite audit loop on stage |
| `prAuthor != "<reflex-bot-login>"` | belt and braces |

Find the exact bot login in Organization → Integrations → GitHub before you
wire this. Guessing it is how the loop guard silently fails.

## [3a] / [3b] Agent nodes, launched in parallel

| | 3a | 3b |
|---|---|---|
| Persona | `depsafe-auditor` | `dbsafe-auditor` |
| Blueprint | `pulse-ci` | `pulse-ci` |
| Size | Medium | Medium |

Task prompt for both, with the lane word swapped:

> Audit pull request #{{trigger.prNumber}} on {{trigger.repoSlug}}.
> Base branch: {{trigger.baseBranch}}. Follow your standing procedure exactly.
> Emit your JSON verdict block as the last thing in your final message.

Capture `agentId` from each - the later `agent_control` actions need it.

## [4] Parse verdict

Extract the last fenced json block from the agent's final response
(`agent_control.getResponse`). Store as `verdict`. If parsing fails, route
straight to the failure path and apply **no** label. Fail closed, always.

## [5] Branch on `verdict.status`

| status | route |
|---|---|
| `safe` | straight to label |
| `fixed` | approval gate |
| `broken` | comment on the PR with the findings, no label, stop |

## [6] Approval gate + email

Inbox card body:

> **{{lane}} lane found a breaking change in PR #{{prNumber}}**
> {{verdict.summary}}
> Fix pushed to `{{verdict.fix_branch}}`.
> Verification: {{verdict.verification}}
> Approve to rebase this onto the PR branch and apply the `{{label}}` label.

Email goes out in the same step. Reflex has no first-party email integration, so
send it yourself: an SMTP action using a Gateway-held secret
(`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`), to `{{trigger.prAuthor}}`'s address,
subject `[Reflex] {{lane}} fix awaiting your approval - PR #{{prNumber}}`, body
as above plus a deep link to the Inbox card.

**Approval is the source of truth in the Inbox. The email is a notification, not
a control surface.** Do not build reply-to-approve - inbound mail parsing is an
hour you do not have, and it will be the thing that breaks on stage.

Cap the loop at 1 iteration. You committed to one fix attempt per lane.

On approve, `agent_control.prompt` the same agent (its devbox still holds the
verified tree):

> Approved. Merge your fix into the PR branch:
> `git fetch origin && git rebase origin/{{headBranch}} && git push origin HEAD:{{headBranch}}`
> If the push is rejected as non-fast-forward, fetch and rebase once more, then
> push again. If it is rejected a second time, stop and report.
> Re-run your full verification on the rebased tree and confirm it still passes.

That retry is what makes two lanes racing to the same branch safe. Whichever
lane lands first wins; the other rebases on top of it. No lock, no coordinator.

## [7] Apply the label

Use an additive label action. The lane must add `depsafe` or `dbsafe` without
replacing any existing labels, because the two parallel lanes can finish in
either order. A replacement-style `labels: [...]` update can erase the other
lane's label and keep the merge gate closed.

Preferred action, if Reflex exposes one:
- `github.add_label`
- `issue_number: {{trigger.prNumber}}`
- `label: "depsafe"` (or `"dbsafe"`)

If the only available action is `github.update_issue`, first read the PR's
current labels and submit the union of existing labels plus this lane's label:
- `issue_number: {{trigger.prNumber}}`
- `labels: {{existingLabels + [label]}}`

The Gateway injects the GitHub token. **The agent never sees it.** Say this out
loud during the demo - it is the Gateway's entire value proposition in one
sentence.

## Retrigger after new commits

The `invalidate-audit-labels` workflow removes `depsafe` and `dbsafe` on a
human `synchronize` push. The automation trigger above is `ready_for_review`, so
do not rely on GitHub's reviewer "re-request review" button to launch a fresh
audit. To rerun after stale labels are removed, either convert the PR to draft
and then mark it ready for review again, or manually rerun the Reflex automation
against the current PR head.

## [8] Complete

`agent_control.complete` shuts the devbox down and archives the run.

---

## Description to paste into Reflex

> When a GitHub pull request on Badri-Rajendran/pulse-guard is marked ready for review, targets
> main, and was not sent by our bot: launch two agents in parallel, one using the
> depsafe-auditor persona and one using the dbsafe-auditor persona, both on the
> pulse-ci blueprint, each told to audit that PR number. When each finishes, read
> the JSON verdict at the end of its final message. If status is safe, add the
> depsafe or dbsafe label to the PR using an additive label action that preserves
> all existing labels. If status is fixed, pause for human approval in the inbox
> and email the PR author, then on approval tell that same agent to rebase its
> fix onto the PR branch and push, then add the label additively. If status is
> broken, comment the findings on the PR and add no label. Complete each agent
> when its lane is done. Cap any loop at one iteration.
