# Data and privacy

[← Back to the main README](../README.md)

Yesterlog is local-first. It has no hosted account system, application backend,
AI proxy, or telemetry pipeline.

## At a glance

| Connection | Purpose | When data leaves the device |
| --- | --- | --- |
| Jira Cloud | Tickets, activity, worklogs, and intentional worklog writes | When testing, syncing, searching, or changing a Jira worklog |
| Bitbucket Cloud | Optional commits and pull-request review activity | When testing or syncing the configured repositories |
| Ollama | Optional AI drafting | Never leaves the device; requests go to the configured localhost endpoint |
| Claude CLI | Optional AI drafting | Only after an explicit AI action, under your existing Anthropic CLI authentication |
| Codex CLI | Optional AI drafting | Only after an explicit AI action, under your existing OpenAI CLI authentication |
| GitHub Releases | Update metadata and downloads | When checking for or downloading an update |

## Local storage

Jira and Bitbucket credentials, synced history, settings, and drafts are stored
in local IndexedDB. Yesterlog does not relay those credentials through a
Yesterlog-operated server.

Yesterlog can also hand its logins to the phone companion, which is in early
testing. This is off until you turn on "Phone companion" in Settings › Labs, and
happens only when you show the code in Settings › Phone, scan it and type the key:
the Jira site, email, token, weekly target and working days then go to that phone
over the local network, encrypted. If Bitbucket is connected, its email, token,
workspace and repositories go along, unless you switch off "Include Bitbucket"
there. The phone keeps them in its Keychain or Keystore and then talks to Jira and
Bitbucket directly.

IndexedDB stores:

- `settings`
- `weekOverrides`
- `syncResults`
- `jiraActivityResults`
- `jiraWorklogs`
- `favorites`
- `personalNotes`
- `workspaceNotes`
- `noteNotebooks`
- `bitbucketReviewResults`
- `recurringEvents`
- `recurringOccurrences`
- `reconstructDrafts`
- `reconstructAiDrafts`
- `recapDrafts`
- `savedRecaps`
- `worklogAllocationPreferences`

API calls are made by the Electron main process over IPC rather than directly
from renderer components.

## Jira data flow

Yesterlog syncs Jira **work log items**, not issue discussion comments. Worklog
notes are read from `worklogs[*].comment` as Atlassian Document Format and
flattened locally.

It identifies the authenticated account with:

```text
GET /rest/api/3/myself
```

It searches for candidate issues with Monday-local date bounds:

```jql
worklogAuthor = currentUser()
AND worklogDate >= "<week-start>"
AND worklogDate <= "<week-end>"
ORDER BY updated DESC
```

It then fetches worklogs for each issue:

```text
GET /rest/api/3/issue/{issueIdOrKey}/worklog?startedAfter=<ms>&startedBefore=<ms>
```

Yesterlog filters the result again by authenticated account ID and the local
`[weekStart, weekEndExclusive)` window. It uses `started` as the timestamp and
`timeSpentSeconds` for totals.

### Jira writes

The intentional Add Time flow creates a worklog:

```text
POST /rest/api/3/issue/{issueIdOrKey}/worklog
```

The request contains `started`, `timeSpentSeconds`, and an optional ADF
`comment`. Editing and deletion target the selected Jira worklog item.

Yesterlog does not use the issue-comments endpoint for worklog notes.

## Bitbucket data flow

The optional Bitbucket connection is read-only. Yesterlog reads configured
repositories to find:

- your pull-request review activity;
- activity on your own pull requests;
- your commits associated with pull requests and branches.

This evidence can appear in Review, Reconstruct, Today suggestions, and Recap.
Nothing is written to Bitbucket.

## Optional AI

Reconstruct and Recap always have deterministic local behavior. AI is optional
and off by default.

### Ollama

Ollama requests go through the Electron main process to the configured local
endpoint, normally `http://localhost:11434`. No cloud API key is required.

### Claude CLI and Codex CLI

These providers use CLI authentication already present on the machine.
Yesterlog does not read or store those credentials.

Before a prompt is sent, Yesterlog applies best-effort redaction to known Jira
keys, repository identifiers, and other supplied literals. Redaction reduces
exposure but is not a formal anonymization guarantee. The resulting prompt is
handled under the selected provider's terms.

No cloud request occurs merely because a view was opened. Cloud AI is called
only after an explicit action such as drafting Reconstruct copy or rewriting a
Recap version.

## Personal notes and saved drafts

Personal notes never sync to Jira or Bitbucket. The Notes section (scratchpad,
notebooks, and ticket notes) was removed from the app. Anything saved there is
not deleted: it stays in the local database and is included in full backups.

Reconstruct placements, durations, and AI drafts are cached per day. Recap
drafts, version histories, trusted CV outcomes, and brag-doc snapshots remain
local.

Import and export actions occur only when you choose them. Full JSON backups
include all locally saved history, notes, drafts and preferences, but
exclude Jira/Bitbucket API tokens and CLI authentication. These files are not
encrypted; store them privately. Restoring replaces local data after confirmation,
clears API tokens and CLI paths, and disables AI. It makes no Jira writes.
Reconnect Jira after restoring; Bitbucket and AI are configured separately.

For setup instructions, see [Getting started](./getting-started.md).
