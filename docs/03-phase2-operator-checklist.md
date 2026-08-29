# Phase 2 Operator Checklist

Use this after Phase 1 is committed and pushed. The local environment does not
have `gh`, so all GitHub and Reflex setup below is written for the web UI.

## 1. GitHub Repository Setup

- [ ] Confirm the remote repository is `Badri-Rajendran/pulse-guard`.

  ```bash
  git remote -v
  git status --short
  ```

- [ ] In GitHub, open `Badri-Rajendran/pulse-guard` -> Settings -> Secrets and variables -> Actions -> Variables.
- [ ] Add repository variable `REFLEX_BOT_LOGIN` with the exact bot login from Reflex -> Organization -> Integrations -> GitHub.
- [ ] Do not guess `REFLEX_BOT_LOGIN`; the automation loop guard and label provenance check both depend on the exact value.
- [ ] Create label `depsafe` with a green color.
- [ ] Create label `dbsafe` with a blue color.
- [ ] Confirm workflows are present in GitHub:
  - `.github/workflows/merge-gate.yml`
  - `.github/workflows/invalidate-labels.yml`
- [ ] Create a ruleset for `main`.
- [ ] Require pull requests before merging.
- [ ] Require status check `gate`.
- [ ] Confirm the required check name is exactly `gate`, the job id, not the workflow name.
- [ ] Validate from the GitHub PR UI that a PR without both labels is blocked by `gate`.

## 2. Reflex GitHub Integration

- [ ] In Reflex, open Organization -> Integrations -> GitHub.
- [ ] Connect the integration to `Badri-Rajendran/pulse-guard`.
- [ ] Copy the exact GitHub bot login shown there.
- [ ] Confirm that exact login matches GitHub repository variable `REFLEX_BOT_LOGIN`.
- [ ] Confirm Reflex can read PRs and write PR comments/labels for `Badri-Rajendran/pulse-guard`.

## 3. `pulse-ci` Blueprint

- [ ] In Reflex, open Blueprints -> New Blueprint -> Start from scratch.
- [ ] Set Name to `pulse-ci`.
- [ ] Set Repository to `Badri-Rajendran/pulse-guard`.
- [ ] Paste the contents of `blueprint/Dockerfile` as the Dockerfile.
- [ ] Confirm `blueprint/warm-package.json` is included next to the Dockerfile in the build context.
- [ ] Set Install command to:

  ```bash
  bash blueprint/install.sh
  ```

- [ ] Set Devbox size to `Medium`.
- [ ] Set User mode to `standard sandbox user`.
- [ ] Set Auto-suspend to `10 minutes`.
- [ ] Build the blueprint.
- [ ] Launch one throwaway session from `pulse-ci`.
- [ ] Run this verification command inside the session:

  ```bash
  cd /workspace/pulse-guard && ls .venv && ls frontend/node_modules | head && \
    .venv/bin/pytest -q && alembic --version
  ```

- [ ] Do not wire automation until all four checks pass.

## 4. Personas

- [ ] Create persona `depsafe-auditor`.
- [ ] Use `personas/depsafe-auditor.md` as the source.
- [ ] Set Agent to `Codex`.
- [ ] Set Blueprint to `pulse-ci`.
- [ ] Set Devbox size to `Medium`.
- [ ] Enable GitHub MCP/tools.
- [ ] Confirm the persona stays in the dependency lane and emits a final fenced JSON verdict.
- [ ] Create persona `dbsafe-auditor`.
- [ ] Use `personas/dbsafe-auditor.md` as the source.
- [ ] Set Agent to `Codex`.
- [ ] Set Blueprint to `pulse-ci`.
- [ ] Set Devbox size to `Medium`.
- [ ] Enable GitHub MCP/tools.
- [ ] Confirm the persona stays in the schema lane and emits a final fenced JSON verdict.
- [ ] Manually run `depsafe-auditor` once against a branch that changes `backend/requirements.txt`.
- [ ] Manually run `dbsafe-auditor` once against a branch with a new Alembic revision.
- [ ] Verify each manual run ends with valid JSON containing `lane`, `status`, `applicable`, `findings`, `fix_branch`, `verification`, and `summary`.

## 5. Automation Wiring

- [ ] Create Reflex automation `pr-change-audit`.
- [ ] Use `automation/graph.md` as the source of truth.
- [ ] Set trigger to GitHub PR events for `Badri-Rajendran/pulse-guard`.
- [ ] Add filter conditions:
  - `action == "ready_for_review"`
  - `baseBranch == "main"`
  - `sender != "<REFLEX_BOT_LOGIN>"`
  - `prAuthor != "<REFLEX_BOT_LOGIN>"`
- [ ] Launch two agent nodes in parallel:
  - `depsafe-auditor` on blueprint `pulse-ci`
  - `dbsafe-auditor` on blueprint `pulse-ci`
- [ ] Use this task prompt for the deps lane:

  ```text
  Audit pull request #{{trigger.prNumber}} on {{trigger.repoSlug}}.
  Base branch: {{trigger.baseBranch}}. Follow your standing procedure exactly.
  Emit your JSON verdict block as the last thing in your final message.
  ```

- [ ] Use the same prompt for the db lane.
- [ ] Capture each lane's `agentId` for later `agent_control` actions.
- [ ] Parse the last fenced JSON block from each agent final response.
- [ ] If JSON parsing fails, add no label and stop that lane.
- [ ] Route `verdict.status == "safe"` directly to labeling.
- [ ] Route `verdict.status == "fixed"` to Inbox approval, then prompt the same agent to rebase and push.
- [ ] Route `verdict.status == "broken"` to a PR comment with findings and add no label.
- [ ] Cap each lane at one fix iteration.
- [ ] Label action must add, not replace, labels:
  - deps lane adds `depsafe`
  - db lane adds `dbsafe`
- [ ] If Reflex only exposes `github.update_issue` with a `labels` array, verify it preserves existing labels before relying on it.
- [ ] Complete each agent with `agent_control.complete` after its lane finishes.

## 6. SMTP Secrets And Approval Email

- [ ] In Reflex org secrets, add `SMTP_HOST`.
- [ ] In Reflex org secrets, add `SMTP_USER`.
- [ ] In Reflex org secrets, add `SMTP_PASS`.
- [ ] Do not put SMTP secrets in the blueprint or repository.
- [ ] Add an email notification to the approval gate.
- [ ] Set subject to:

  ```text
  [Reflex] {{lane}} fix awaiting your approval - PR #{{prNumber}}
  ```

- [ ] Include the lane summary, `verdict.fix_branch`, verification result, and an Inbox deep link.
- [ ] Confirm email is notification-only; the Inbox approval is the control surface.

## 7. Axon And Recording Rehearsal

- [ ] Seed or reuse the demo PR.
- [ ] Keep the PR as draft until the rehearsal begins.
- [ ] Start recording before clicking Ready for review.
- [ ] Click Ready for review once.
- [ ] Confirm both Reflex sessions launch in parallel.
- [ ] Confirm deps lane finds the Werkzeug import failure when applicable.
- [ ] Confirm db lane proves the migrated database/runtime endpoint failure when applicable.
- [ ] Confirm Inbox approval cards appear for `fixed` verdicts.
- [ ] Approve fixes from the Inbox.
- [ ] Confirm fix branches rebase onto the PR branch and push.
- [ ] Confirm `depsafe` and `dbsafe` labels are applied by the Reflex bot.
- [ ] Confirm GitHub `gate` turns green only after both labels are present.
- [ ] On a separate PR, manually apply `depsafe` and confirm `invalidate-labels.yml` strips the forged label and comments.
- [ ] Open Axon and confirm tool calls, approvals, and cost events are visible.
- [ ] Record one clean full run from Ready for review through the merge gate turning green.
- [ ] Keep a local copy of the recording for the demo fallback.

## 8. Cut Line

- [ ] By 15:00, detection plus parallel labels must work end to end.
- [ ] If not, cut the fix loop and demo detection, human-visible findings, Reflex sessions, label provenance, merge gating, Gateway token handling, and Axon.
