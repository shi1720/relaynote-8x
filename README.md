# Relaynote

Relaynote is a static post-meeting workspace built with Vite and React. It opens on the fictional **Product launch review**. Switch between Executive and Product recaps, play or seek the recorded demo, and open the transcript source from a decision, follow-up, or highlight.

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

The GitHub Pages release is published from the root of the `gh-pages` branch, with the contents of `dist/` and a `.nojekyll` file. Vite uses a relative base for the media and transcript assets. A link such as `/relaynote-8x/?clip=launch-review.t4` loads the same entry point and needs no server rewrite. [Intended live site](https://shi1720.github.io/relaynote-8x/)

## Review, find, and share

- Search meeting titles and spoken text across the library with **Ctrl+K** or **⌘K**. Spoken-text results open the exact turn and seek its recording where available. The ICSI transcript is paginated in the meeting view and searchable in full.
- Follow-up completion and transcript bookmarks survive a reload in the same browser. Bookmarked turns appear in Highlights. The layout and controls support keyboard navigation, including arrow keys between meeting views and the playback range control.
- Share a seeded turn from Transcript or Highlights. The URL contains only a seeded meeting and turn ID. The receiver sees the speaker, duration, and transcript with playback bounded to that turn when audio exists. Anyone with the link can open the moment on the hosted site. The underlying demo recording is a public static file.
- Import pasted text or a `.txt` file. Each turn begins with a speaker name, with an optional `MM:SS` or `HH:MM:SS` timestamp. A fractional part with up to three digits is supported. A line without a new speaker continues the previous turn.

```text
[00:00] Morgan: Decision: ship the pilot first.
[00:18] Riley: I'll send the support note on Monday.
Morgan: Open question: which teams join the next cohort?
```

Import recaps are deterministic and extractive. For example, the Executive recap above quotes Morgan's decision, and the Product recap quotes Riley's commitment and Morgan's question. The source links point to those turns. Untimed lines stay untimed, and the parser leaves action ownership blank when the wording does not identify the speaker as the owner. Imports, bookmarks, and follow-up state live in the browser's local storage. Imports do not produce public clip links.

## Data and audio

| Meeting | Provenance |
| --- | --- |
| Product launch review | Original fictional script in `src/data/launch-script.json` with four eSpeak NG voices. The generator calculates each turn boundary and waveform from the assembled PCM and verifies the encoded duration with `ffprobe`. The MP3 is approximately 89 seconds and 533 KB. |
| Design handoff | Original fictional transcript with sample timestamps. Transcript only. |
| Speech recognition research | Berkeley ICSI Meeting Corpus session Bmr019, drawn from the staged MRT. The published edition has 1,652 spoken turns across almost an hour, with nine generic speaker labels and original timing. It excludes participant metadata, participant codes, markup annotations, non-speech-only turns, and lines matching the extraction script's explicit private-content patterns. Transcript only because the staged preview's alignment could not be verified. |

Bmr019 is adapted from the [Berkeley ICSI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/icsi/download/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The adaptation changes speaker labels and filters the source as described above.

The build includes the attributions for its inline [Lucide icons](public/NOTICE.md).

Run `python3 tools/generate-launch-audio.py` to regenerate the shipped demo asset with eSpeak NG, FFmpeg, and ffprobe. Run `python3 tools/extract-icsi.py` when the assignment's staged archive is available. The raw corpus and preview recordings are not part of the site.

## Product recon and scope

The assignment recon reviewed Fathom's official overview and Help Center for replay, recap templates, highlights, clip sharing, and search. Fathom sign-up requires a Google or Microsoft work account. A first-party connected calendar and live recording were not completed during recon. [Fathom product overview](https://fathom.video/) · [Fathom Help Center](https://help.fathom.video/)

Relaynote uses seeded recordings and text files as its inputs. The import and recap functions run locally in `src/model.js` using word-pattern rules and verbatim excerpts. There is no backend capture, calendar integration, live transcription, LLM call, or secret configuration. The demo recording is synthetic and the app does not transcribe uploaded audio.

`npm test` exercises import and extraction, timestamp and clip URL parsing, search across the full corpus, local persistence, and published asset integrity. The production build was verified.

Independent Chrome smoke checks verified switching recap templates, jumping to a source at 23.272 seconds, audio playback, opening a shared clip, finding a long-call source at 32:41, and importing a local transcript with recap templates and confirming it persisted after reload. Chrome reported zero console errors during those checks.
