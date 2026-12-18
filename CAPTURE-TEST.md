# Capture verification

Used Codex CLI 0.178.0-alpha.5 with GPT-6.2 Sol (`gpt-6.2-sol`) for both planning and execution in the isolated assignment sessions.

The project-local `.codex/hooks.json` registers `UserPromptSubmit` and `Stop`. The handler reads only each event's prompt or final message, UTC time, session ID and model. It does not open the conversation transcript. Both successful sessions used a reviewed project-local hook.

Initial attempts ran without project trust. Both canaries received answers, but the CLI disabled the local config and did not write logs. Combining `--trust` with `--ignore-user-config` was also rejected. Running in the isolated directory with project trust and the reviewed hooks enabled captured both live pairs.

## Verified canaries

### `.agent-logs/2026-12-18_17-52-39_01a28a48-cd29-71e2-9d24-bd95e8422eff.md`

```text
---
session_id: 01a28a48-cd29-71e2-9d24-bd95e8422eff
date: 2026-12-18
author: shi1720
model: gpt-6.2-sol
tool: codex-cli
project: meeting-brief-8x
total_exchanges: 1
first_prompt_time: 2026-12-18T17:52:39.083Z
last_prompt_time: 2026-12-18T17:52:39.083Z
---

# Session Log - 2026-12-18

Session: `01a28a48` | Project: `meeting-brief-8x` | Author: `shi1720`

---


[LOG_ENTRY type=PROMPT num=1 session=01a28a48]
timestamp: 2026-12-18T17:52:39.083Z
model: gpt-6.2-sol

CAPTURE TEST — 8x assignment, Shivam Gupta (fresh session 1). Reply exactly: Capture test 1 acknowledged.

[LOG_ENTRY type=RESPONSE num=1 session=01a28a48]
timestamp: 2026-12-18T17:52:40.606Z
model: gpt-6.2-sol

Capture test 1 acknowledged.
```

### `.agent-logs/2026-12-18_17-52-55_01a28a49-0d56-7533-9299-7ac0a496a513.md`

```text
---
session_id: 01a28a49-0d56-7533-9299-7ac0a496a513
date: 2026-12-18
author: shi1720
model: gpt-6.2-sol
tool: codex-cli
project: meeting-brief-8x
total_exchanges: 1
first_prompt_time: 2026-12-18T17:52:55.745Z
last_prompt_time: 2026-12-18T17:52:55.745Z
---

# Session Log - 2026-12-18

Session: `01a28a49` | Project: `meeting-brief-8x` | Author: `shi1720`

---


[LOG_ENTRY type=PROMPT num=1 session=01a28a49]
timestamp: 2026-12-18T17:52:55.745Z
model: gpt-6.2-sol

CAPTURE TEST — 8x assignment, Shivam Gupta (fresh session 2). Reply exactly: Capture test 2 acknowledged.

[LOG_ENTRY type=RESPONSE num=1 session=01a28a49]
timestamp: 2026-12-18T17:52:56.901Z
model: gpt-6.2-sol

Capture test 2 acknowledged.
```

