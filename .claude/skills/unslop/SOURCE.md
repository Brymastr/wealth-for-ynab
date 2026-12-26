# Source

This skill is unslop by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)).

- Repository: https://github.com/heydamir/unslop
- Copied from commit `86c7e48a902b3ebab404a79489efdf16ae068773` (Dec 26, 2026), folder `skills/unslop`
- License: CC BY 4.0, full text in [LICENSE](LICENSE). Keep this credit in any copy or adaptation.

## What was copied

`SKILL.md`, every file in `references/`, the reference images in `references/refs/`, and the Node scripts in `scripts/`, all unchanged.

## Scripts and what they need

- `scripts/snapshot.mjs` saves a live site (or a local HTML file) as one static HTML file plus a screenshot, for the audit when there's no code.
- `scripts/story.mjs` (with `story-letters.mjs` and `story-path.mjs`) renders the optional "story video": it serves the story file from a local server on 127.0.0.1, steps through it in Chromium and joins the frames with ffmpeg.

Neither script installs anything. They need, in the folder you run them from:

```bash
npm install -D playwright
npx playwright install chromium
```

and, for the video, `ffmpeg` on your PATH. These are not added to any `package.json` in this repo. The repo's `.gitignore` ignores folders named `scripts`, so it now has a rule that keeps this one.

## What was left out

`agents/openai.yaml`, which is only for Codex.

To update, copy `skills/unslop` from the upstream repository again and keep this file.
