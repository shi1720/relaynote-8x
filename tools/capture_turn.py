"""Capture assignment-only Codex lifecycle events without reading transcripts."""

import fcntl
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def capture(event):
    kind = event.get("hook_event_name")
    if kind not in {"UserPromptSubmit", "Stop"}:
        return
    if Path(event["cwd"]).resolve() != ROOT:
        return
    session = event["session_id"]
    if not re.fullmatch(r"[a-zA-Z0-9_-]+", session):
        raise ValueError("Unexpected session ID")
    is_prompt = kind == "UserPromptSubmit"
    content = event.get("prompt" if is_prompt else "last_assistant_message")
    if not isinstance(content, str):
        raise ValueError(f"{kind} did not include the message text")
    now = datetime.now(timezone.utc)
    stamp = now.isoformat(timespec="milliseconds").replace("+00:00", "Z")
    model = event["model"]
    logs = ROOT / ".agent-logs"
    logs.mkdir(exist_ok=True)
    with (ROOT / ".git" / "capture.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        path = next(logs.glob(f"*_{session}.md"), None)
        if path is None:
            path = logs / f"{now:%Y-%m-%d_%H-%M-%S}_{session}.md"
            short = session[:8]
            header = (
                f"---\nsession_id: {session}\ndate: {now.date()}\nauthor: shi1720\n"
                f"model: {model}\ntool: codex-cli\nproject: meeting-brief-8x\n"
                f"total_exchanges: 0\nfirst_prompt_time: {stamp}\n"
                f"last_prompt_time: {stamp}\n---\n\n"
                f"# Session Log - {now.date()}\n\nSession: `{short}` | "
                "Project: `meeting-brief-8x` | Author: `shi1720`\n\n---\n"
            )
        else:
            with path.open(newline="") as existing:
                header = existing.read()
        front, body = header[4:].split("\n---\n", 1)
        match = re.search(r"^total_exchanges: (\d+)$", front, re.M)
        count = int(match[1]) + int(is_prompt)
        if is_prompt:
            front = re.sub(r"^total_exchanges: \d+$", f"total_exchanges: {count}", front, flags=re.M)
            front = re.sub(r"^last_prompt_time: .+$", f"last_prompt_time: {stamp}", front, flags=re.M)
        entry = (
            f"\n\n[LOG_ENTRY type={'PROMPT' if is_prompt else 'RESPONSE'} "
            f"num={count} session={session[:8]}]\ntimestamp: {stamp}\nmodel: {model}\n\n{content}"
        )
        temp = path.with_suffix(".tmp")
        temp.write_bytes((f"---\n{front}\n---\n{body}{entry}").encode())
        temp.replace(path)


if __name__ == "__main__":
    capture(json.load(sys.stdin))
    print("{}")
