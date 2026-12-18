"""Prepare the public speech-only edition of ICSI Bmr019 for Relaynote."""

import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / ".git" / "seed-input" / "icsi.zip"
OUTPUT = ROOT / "public" / "media" / "icsi-bmr019.json"
# Omit explicit contact information and first-person domestic, financial, and
# medical details. Speech in technical contexts remains verbatim.
PRIVATE = re.compile(
    r"[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:\d[ .()-]*){7,}\b"
    r"|\b(?:my|your|our)\s+(?:home\s+address|phone\s+number|social\s+security|"
    r"password|salary|bank\s+account|medical\s+(?:records?|history)|diagnosis|"
    r"divorce|husband|wife|girlfriend|boyfriend|kids?|children|daughter|son)\b"
    r"|\b(?:credit\s+card\s+number|street\s+address|porn\w*|suicid\w*)\b",
    re.IGNORECASE,
)
SPEECH_MARKUP = {"Emphasis", "Pronounce", "Uncertain"}


def words(segment):
    parts = [segment.text or ""]
    for element in segment:
        if element.tag in SPEECH_MARKUP:
            parts.append("".join(element.itertext()))
        parts.append(element.tail or "")
    speech = re.sub(r"\s+", " ", " ".join(parts)).strip()
    return re.sub(r"\s+([,.;!?])", r"\1", speech)


def main():
    with ZipFile(SOURCE) as archive:
        transcript = ET.fromstring(archive.read("transcripts/Bmr019.mrt")).find("Transcript")
    speakers = {}
    turns = []
    for index, segment in enumerate(transcript, start=1):
        participant = segment.get("Participant")
        if not participant:
            continue
        speaker = speakers.setdefault(participant, f"Speaker {chr(65 + len(speakers))}")
        speech = words(segment)
        if not re.search(r"[a-zA-Z0-9]", speech) or PRIVATE.search(speech):
            continue
        turns.append([f"t{index}", speaker, float(segment.get("StartTime")),
                      float(segment.get("EndTime")), speech])
    turns.sort(key=lambda turn: turn[2])
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(turns, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Exported {len(turns):,} spoken turns, {len(speakers)} speakers, {OUTPUT.stat().st_size:,} bytes.")


if __name__ == "__main__":
    main()
