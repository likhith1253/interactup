# InteractUp: the stepwell

A reimagined website for [InteractUp](https://interactup.in/), built for Round 1 of the [InteractUp Nexus National Hackathon](https://unstop.com/hackathons/interactup-nexus-national-hackathon-interactup-1828645).

InteractUp helps young people find a voice and move up. So the site is a stepwell, India's upside-down amphitheatre. You start alone at the water, climb into a crowd, and your own voice travels up the steps.

![The home page](docs/screenshots/home.jpg)

| Speaking stage | Voiceprint and advice |
|---|---|
| ![Stage](docs/screenshots/speak.jpg) | ![Result](docs/screenshots/result.jpg) |
| **Find your circle** | **Partner brief** |
| ![Circles](docs/screenshots/circles.jpg) | ![Partner](docs/screenshots/partner.jpg) |

## What it does

- **The climb.** Scrolling carries one camera from the water to the rim, from lamplight to morning, as the crowd arrives.
- **The 30-second stage.** Speak on a surprise topic. The crowd, water and lamps react ring by ring. You get pace, pauses, pitch range, filler words and specific advice, in English or Hindi.
- **The voiceprint.** Your speech rises from the water as blocks. Save it as a picture or an STL file for 3D printing, or hear your take echo in the well.
- **Find your circle.** Three questions match you to three of the thirteen groups, with reasons and InteractUp's real joining links.
- **Partner briefs.** Colleges and companies set out what they need, see the team take its seats, and send it to InteractUp on WhatsApp.

It works with a keyboard, on phones, with reduced motion, and without WebGL (over a still picture).

## Run it

Needs Node 20.19 or newer.

```bash
npm install
```
```bash
npm run dev
```

## Deploy

The build is static. On [Vercel](https://vercel.com/new), import this repository and press Deploy; `vercel.json` has the settings. The microphone needs https, which Vercel provides. Any static host works: run `npm run build` and upload `dist/`.

## Check it

```bash
npm run typecheck && npm run lint && npm test
```
```bash
npm run build && npx playwright install chromium && npm run e2e
```

## Rebuild the 3D assets (optional)

```bash
pip install bpy numpy pillow && ./blender/build_all.sh
```

Takes about four minutes on four CPU cores.

## Where things are

| Path | Contents |
|---|---|
| `src/world` | The 3D scene: camera, light, crowd, water, kites, voiceprint |
| `src/lib` | Speech analysis, matching, briefs, exports |
| `src/pages` | The five pages |
| `blender` | Scripts that model the well and figures and bake the light |
| `tests` | Unit and browser tests |
| `docs` | [Requirements](docs/HACKATHON_REQUIREMENTS.md), [research](docs/DESIGN_RESEARCH.md), [art direction](docs/ART_DIRECTION.md), [architecture](docs/ARCHITECTURE.md), [status](docs/IMPLEMENTATION_STATUS.md), [demo guide](docs/DEMO_GUIDE.md) |

Member counts, group descriptions and prices come from the public interactup.in site as read on 24 December 2026. Typeface: Anek Latin (SIL Open Font License).
