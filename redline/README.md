# Aurora 5　/　Selva Redline

[![Selva Redline • Sad Albert](media/cover.jpg)](https://thefuturrjfhejh.github.io/aurora-atelier/redline/)

[Drive online](https://thefuturrjfhejh.github.io/aurora-atelier/redline/Aurora.html) · [Download the single-file game](https://github.com/thefuturrjfhejh/aurora-atelier/releases/download/selva-redline-v1.0.0/Selva-Redline.html) · [Field guide](https://thefuturrjfhejh.github.io/aurora-atelier/redline/#guide) · [Credits](CREDITS.md)

### First drive

Use a desktop browser with WebGL 2 and hardware acceleration. Chrome and Edge are the intended browsers. The game starts on a wet bend at Selva Grande. Press **W** and ease right.

| Action | Keys |
| --- | --- |
| Throttle and steering | W, A, D or arrows |
| Brake and continue into reverse | Hold S or ↓ |
| Handbrake / handling | Space / E |
| Cycle camera / rally cockpit | C / Shift + C |
| Look behind in chase | Hold Q |
| World map / traffic | Tab / Y |
| Free drive / sprint / time trial | 1 / 2 / 3 |
| Forest crest / Riviera jump | 4 / 5 |
| Stratos barrel roll | Shift + 6, then hold W |
| Volare crash lineup | Shift + 0, then hold W |
| Highlight / replay | Enter / I |
| Repair / recover | K / R |
| Cycle weather | O |
| V8 Live or Original / mute | N / M |
| HUD / photo | H / P |

### Run and test

The game ships with the packed models, scenery and sound bank. From the repository root, serve the files locally with Python 3.

```sh
cd redline
python -m http.server 8000 --bind 127.0.0.1
```

Open [the local game](http://127.0.0.1:8000/Aurora.html). For a single offline file, run these commands inside `redline` with Node.js 24.

```sh
node bundle.cjs
node lab/verify.cjs
```

The output is `Play Selva Redline.html`. Verification compares the embedded scripts and assets against the source. The release download is the same file named `Selva-Redline.html`.

### Regression checks

```sh
node lab/check.cjs
node lab/modes.cjs
node lab/impact.cjs
node lab/roadtest.cjs
node lab/selva-grip.cjs
```

The [GitHub workflow](https://github.com/thefuturrjfhejh/aurora-atelier/actions/workflows/redline.yml) also boots the separate files and the offline build in Chrome on Linux. It checks throttle input, V8 sample loading and WebGL rendering. These checks use software rendering and do not measure laptop frame rates.

[Original Atelier](https://thefuturrjfhejh.github.io/aurora-atelier/) · [Release notes](https://github.com/thefuturrjfhejh/aurora-atelier/releases/tag/selva-redline-v1.0.0) · [Asset credits](CREDITS.md)
