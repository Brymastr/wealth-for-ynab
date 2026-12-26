# Source

This skill is unslop by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)).

- Repository: https://github.com/heydamir/unslop
- Copied from commit `86c7e48a902b3ebab404a79489efdf16ae068773` (Dec 26, 2026), folder `skills/unslop`
- License: CC BY 4.0, full text in [LICENSE](LICENSE). Keep this credit in any copy or adaptation.

## What was copied

`SKILL.md`, every file in `references/` and the reference images in `references/refs/`, unchanged.

## What was left out

- `scripts/` (`snapshot.mjs`, `story.mjs`, `story-letters.mjs`, `story-path.mjs`). These are Node scripts that drive Playwright and ffmpeg to snapshot a live site and to render the optional "story video". This repo already has the code for its screens, so the snapshot step isn't needed, and the video is optional. `SKILL.md` still mentions them; those two steps won't run until the scripts are added.
- `agents/openai.yaml`, which is only for Codex.

To update, copy `skills/unslop` from the upstream repository again and keep this file.
