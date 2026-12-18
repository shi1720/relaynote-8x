"""Generate the fictional Relaynote recording using local voices and FFmpeg."""

import array
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public" / "media"
DATA = ROOT / "src" / "data"
SAMPLE_RATE = 24000
GAP_SECONDS = 0.24
FALLBACK_VOICES = {
    "Samantha": ("en-us+f2", "168", "52"),
    "Daniel": ("en-gb+m3", "171", "42"),
    "Karen": ("en-us+f4", "161", "60"),
    "Moira": ("en-gb-scotland+f3", "166", "46"),
}


def run(*args):
    return subprocess.check_output(args)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=("say", "espeak"), default="say")
    engine = parser.parse_args().engine
    MEDIA.mkdir(parents=True, exist_ok=True)
    script = json.loads((DATA / "launch-script.json").read_text())
    turns = []
    samples = bytearray()
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        clip = Path(tmp) / ("voice.aiff" if engine == "say" else "voice.wav")
        for index, (speaker, voice, speech) in enumerate(script, start=1):
            if engine == "say":
                run("say", "-v", voice, "-r", "183", "-o", str(clip), speech)
            else:
                variant, rate, pitch = FALLBACK_VOICES[voice]
                run("espeak-ng", "-v", variant, "-s", rate, "-p", pitch, "-w", str(clip), speech)
            pcm = run("ffmpeg", "-loglevel", "error", "-i", str(clip),
                      "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "-")
            if len(pcm) < SAMPLE_RATE or not any(pcm):
                raise RuntimeError(f"{engine} produced no usable speech for turn {index}")
            start = len(samples) / (2 * SAMPLE_RATE)
            samples.extend(pcm)
            end = len(samples) / (2 * SAMPLE_RATE)
            turns.append(dict(id=f"t{index}", speaker=speaker, text=speech,
                              start=round(start, 3), end=round(end, 3)))
            if index < len(script):
                samples.extend(b"\0\0" * round(SAMPLE_RATE * GAP_SECONDS))
            clip.unlink()

    output = MEDIA / "launch-review.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SAMPLE_RATE),
         "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "48k", str(output)],
        input=samples, check=True,
    )
    duration = float(run("ffprobe", "-v", "error", "-show_entries", "format=duration",
                         "-of", "csv=p=0", str(output)))
    signal = array.array("h")
    signal.frombytes(samples)
    if sys.byteorder != "little":
        signal.byteswap()
    peaks = []
    for index in range(104):
        window = signal[index * len(signal) // 104:(index + 1) * len(signal) // 104]
        peaks.append(round(max(map(abs, window)) / 32768, 3))
    (DATA / "launch-recording.json").write_text(json.dumps(
        dict(duration=round(duration, 3), peaks=peaks, turns=turns), ensure_ascii=False, indent=2
    ) + "\n")
    print(f"Generated {len(turns)} timed turns, {duration:.2f} seconds, {output.stat().st_size:,} bytes.")


if __name__ == "__main__":
    main()
