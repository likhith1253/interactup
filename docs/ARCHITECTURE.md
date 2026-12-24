# Architecture

A static single-page app. No server, no database, no accounts, no keys.

```
React pages ──calls──▶ World (three.js class) ◀── models + lightmap from blender/
     │                      ▲
     ├─ lib/capture  mic → loudness + pitch every 40 ms ─┘
     ├─ lib/speech   frames + transcript → report
     ├─ lib/match, brief, stl, card, log
     └─ WhatsApp / Google Forms links that InteractUp already uses
```

## Decisions

| Decision | Reason |
|---|---|
| Vite, React, TypeScript | Small, typed, builds to static files that any host serves |
| Plain three.js, not React Three Fiber | One long-lived scene with its own loop. React never re-renders on scroll or on audio |
| No animation library | Exponential easing towards a target covers every move and survives interruption |
| Hash routes | Work on any static host without rewrite rules |
| No backend | InteractUp already receives people through WhatsApp and Google Forms. A form that saved to our own database would strand those messages |
| Relative asset paths | The same build runs at a domain root or in a sub-folder |

## Rendering

- `World.ts` owns the canvas for the whole visit. Pages call `setScene`, `setClimb`, `setPicks`, `setHeadcount`.
- **Lighting.** `materials.ts` recombines the baked channels: `sky × R + bounce × G + lamps × B`, plus one live sun with a shadow map. The sun moves with the time of day; its bounce was baked for one position, which is an approximation. The shadow map is redrawn only when the sun or crowd changes.
- **Crowd.** Up to about 800 people in five instanced meshes; breathing, leaning in, nods and arrival happen in the vertex shader. Nobody leaves their seat.
- **Voice.** `VoiceBus.ts` keeps a short history of loudness. Ring *n* reads it *n* × 0.13 s in the past. Stone, crowd and water all read the same twelve numbers.
- **Budget for integrated graphics.** Pixel ratio capped at 1.5 and lowered after sustained slow frames; phones get half the crowd, a smaller lightmap, reflection and shadow map; hidden tabs stop drawing. About 40 draw calls or fewer.
- **Fallback.** Without WebGL 2, or if loading fails, the pages run over a still picture. With "reduce motion" on, drift and easing stop.

## Speech analysis

Runs in the browser. Pauses come from loudness against the speaker's own level; pitch from autocorrelation (70 to 420 Hz); pace and filler words only if the browser provides a transcript. When it does not, those two scores are left out, not guessed. Scores are practice hints built from simple rules, not a validated assessment. They can be read in `src/lib/speech.ts`.

**Privacy.** Audio is never uploaded by this site. Browser speech recognition may use the browser maker's server (Google, for Chrome), and the page says so. Practice history is in `localStorage` only.
