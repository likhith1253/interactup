# Design research: The Stepwell

Research date: 24 December 2026. It was a short, time-boxed pass.

**How to read this.** Pages were opened as text through a fetch tool that returns a model-written extract. We did not watch any site run, so nothing here describes observed motion, feel or frame rate. "Documented" is what the source page says. "We adapt" is our own inference or intention, not a claim about the source or about what is already built.

## References

### Immersive sites and developers

**1. Bruno Simon, portfolio and folio-2025 source**
- https://bruno-simon.com/ and https://github.com/brunosimon/folio-2025
- Compelling because: the 3D world is the site itself, and the code, including Blender files, is MIT licensed.
- Documented: Three.js with TSL (WebGPU and WebGL), Rapier, Howler. The game loop has an explicit update order (inputs, physics, view, day cycles, lighting, water, instances, audio, render). The palette texture is muted at Blender export and assigned in code. Compression is a separate step after export, using ETC1S through glTF-Transform and KTX-Software. A quality setting turns off some effects.
- We adapt: one ordered update loop, materials assigned in code rather than in the GLB, compression as its own build step, and a visible quality setting.

**2. Ridgeline, Filip Zrnzevic (Codrops)**
- https://tympanus.net/codrops/?p=117733
- Compelling because: it is the closest match to our structure, with one live WebGL scene behind real page content, and it publishes before-and-after figures.
- Documented: a single WebGL context persists across navigation and only scene data changes. Scroll progress sits in a ref read by the render loop, so React does not re-render on scroll. `compileAsync` runs before the reveal, with a 1200 ms fallback, and removed a freeze of about one second. The shadow map is baked once because only the camera moves. Snow moved to the vertex shader. A `blur(9px)` overlay became an opacity fade. Unused MSAA was removed. The author reports the snow scene going from 37 to 60 fps. A profiler grouped frame rate by scroll depth.
- We adapt: almost all of this. It is our main engineering reference.

**3. Scroll-driven gallery on a Blender camera path, Gaspard Hedde (Codrops)**
- https://tympanus.net/codrops/2026/07/07/building-a-scroll-driven-3d-gallery-using-a-blender-camera-path-with-three-js-and-gsap/
- Compelling because: the camera path is authored in the modelling tool, against the real geometry.
- Documented: a Python script samples a Blender curve to JSON, remapping axes as (X, Z, -Y). `CatmullRomCurve3` rebuilds it. Input moves a target value and the camera eases to it over 1 s (`power3.out`). Pixel ratio is capped at 2.
- We adapt: the exported path and the split between target and eased value. Our path is open, from water to rim, and tied to native scroll position.

**4. 3D museum world, Andrew Woan (Codrops)**
- https://tympanus.net/codrops/2025/04/08/3d-world-in-the-browser-with-blender-and-three-js/ (the last ~10% of the page was not read)
- Compelling because: it covers the whole Blender-to-browser route, mistakes included.
- Documented: Cycles bakes at 4096 px in 32-bit float EXR, split into texture sets. Denoising was disabled because it caused black lines at seams. Static objects are joined; interactive ones stay separate. KTX (ETC1S) textures. The camera starts further back on narrow screens. Audio waits for an enter click, and camera input is disabled while a modal is open.
- We adapt: float bakes downsampled later, joined static masonry, a separate mobile framing, and a pause on camera input when a dialog is open.

**5. Skit Studio (Awwwards nominee, 21 July 2025)**
- https://www.awwwards.com/sites/skit-studio (listing opened, not the site)
- Compelling because: it uses a similar stack for a narrative studio site.
- Documented: WebGL, Three.js, GSAP and Blender. The listing does not explain implementation.
- We adapt: nothing technical. It is only evidence that this stack is common in the category, so the concept has to supply the distinction.

### Architecture

**6. Chand Baori, Abhaneri, Rajasthan (Wikipedia)**
- https://en.wikipedia.org/wiki/Chand_Baori
- Compelling because: it was both a water source and a gathering place, which is the idea behind the site.
- Documented: about 30 m deep, 3,500 narrow steps, 13 storeys, an inverted pyramid. Double flights on three sides form a diamond pattern; the fourth side holds a pillared pavilion. Air at the bottom is about 5-6 °C cooler. Dated to roughly 800-900 on style, with no inscription.
- We adapt: three stepped sides plus one pavilion side, which gives the camera a front and the speaking booth a home. Paired flights are the repeating module. Light should be cooler low down and warmer at the rim. The article's storey counts are inconsistent, so avoid quoting them in site copy.

**7. Rani ki Vav, Patan, Gujarat (Wikipedia)**
- https://en.wikipedia.org/wiki/Rani_ki_Vav
- Compelling because: it is described as an inverted temple, so descent carries meaning.
- Documented: seven levels, about 65 x 20 x 28 m, over 500 principal sculptures.
- We adapt: levels as chapters, with figures belonging to the architecture. We do not reproduce its religious sculpture.

**8. La Muralla Roja, Ricardo Bofill (Wikipedia)**
- https://en.wikipedia.org/wiki/La_Muralla_Roja
- Compelling because: colour explains how the building is organised.
- Documented: designed 1968, built by 1973, drawing on North African casbahs. Blue marks central courtyards, pink the secondary ones, violet the stairs and bridges.
- We adapt: colour by role. Pink is structure, teal is water and voice, marigold is people and actions. No fourth accent.

**9. Luis Barragán (Wikipedia)**
- https://en.wikipedia.org/wiki/Luis_Barrag%C3%A1n
- Compelling because: he gets drama from few elements.
- Documented: dramatic natural and artificial light, often with hidden sources, and a proposal that the Salk plaza contain only a water feature. The article says little about his colour.
- We adapt: hide lamp sources in niches so only their glow is seen, and keep large plain surfaces where HTML text sits.

### Baked lighting

**10. Zippy Town, forum user gateian (three.js forum)**
- https://discourse.threejs.org/t/title-zippy-town-a-toy-city-with-live-traffic-day-night-lighting-and-a-scroll-driven-camera/94955
- Compelling because: it combines baked time-of-day lighting with a scroll camera.
- Documented: separate day and night Cycles lightmaps blended in a custom ShaderMaterial, at a runtime cost the author calls "almost nothing". Light is also baked into samples along roads so moving cars brighten and darken. The download fell from about 25 MB to 5 MB.
- We adapt: the blending principle, but one texture with three light contributions instead of a texture per time of day. Baked samples per seat can light the crowd the same way.

**11. Corona kitchen in three.js, Dim Kuzmenko, Maverick Frame**
- https://maverickframe.com/blog/baked-lighting-three-js/
- Compelling because: it is a build log that records failures.
- Documented: full bakes on a second UV set with unlit materials, a flipped V axis to correct, no LUT, bloom or vignette in the bake, maps misassigned by number-only names, and double decompression when gzip was served with a Content-Encoding header. Baked shadows do not follow moving objects. The author says real frame rate was not measured.
- We adapt: check UV2 orientation with a test grid first, name maps exactly, and keep grading out of the bake.

**12. MeshStandardMaterial documentation, three.js**
- https://threejs.org/docs/pages/MeshStandardMaterial.html
- Documented: `lightMap` needs a colour space set (usually linear), and `Texture.channel` selects the UV set. The material costs more than Lambert or Phong.
- We adapt: treat the mask as linear data on UV channel 1, in a cheaper custom material.

### Crowd, sound and type

**13. One Draw Call, Massive Crowd, red-reddington (three.js forum)**
- https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928
- Compelling because: variety comes from data, not from extra meshes.
- Documented: one merged geometry in one InstancedMesh, a per-vertex ID separating head, body and legs, packed instance attributes, vertex-shader LOD, and less frequent updates for distant figures. The author reports under 2 ms GPU time at up to 100,000 people on their own machine, which is not evidence for Iris Xe.
- We adapt: merged low-poly figure, body-part ID, and packed ring, seat, phase and colour attributes. All motion runs in the vertex shader.

**14. Audio-reactive shaders, Torin Blankensmith (Codrops)**
- https://tympanus.net/codrops/2023/02/07/audio-reactive-shaders-with-three-js-and-shader-park/
- Documented: one low frequency bin is normalised, scaled by 0.81, raised to the power 8, and smoothed as 0.2 new + 0.8 old. The author notes the values were tuned to one song.
- We adapt: the normalise, shape, smooth, uniform chain. Speech needs time-domain RMS, a noise floor and a gentler curve, because a power of 8 would hide quiet speakers.

**15. Spectrogram with Web Audio and three.js, 0b5vr**
- https://scrapbox.io/0b5vr/WebAudio%E3%81%A8Three.js%E3%81%A7Spectrogram%E3%81%A4%E3%81%8F%E3%82%8B (Japanese)
- Compelling because: it shows how to make a spectrum readable, not merely present.
- Documented: `getFloatFrequencyData`, log2 frequency remapping with interpolation, decibel range normalised to 0-1, `smoothingTimeConstant` at 0, and a scrolling history kept in ping-pong render targets.
- We adapt: the log mapping and decibel normalisation for the voiceprint. Our recording is finite, so each frame can write one row of a DataTexture and no ping-pong is needed.

**16. Variable Time, Pointer with Céline Hurka**
- https://variabletime.pointer.click/
- Compelling because: it treats sound as a designed control for type.
- Documented: volume, pitch or clarity drives any parameter, with chosen input range, output range and smoothing. Movement can be recorded to keyframes.
- We adapt: volume drives Anek's width axis with explicit input range, output range and smoothing. (Dropped after review: moving words were hard to read, so a line under the topic moves instead.)

**17. Anek, Ek Type**
- https://github.com/EkType/Anek
- Compelling because: ten scripts share one weight-and-width system, drawn by Indian designers.
- Documented: condensed "capsular" forms to wide, open ones; extremes for headlines, middle styles for text; SIL Open Font License 1.1.
- We adapt: condensed for a quiet voice, wide for a loud one. Credit Ek Type and keep the licence with any self-hosted files.

### Performance and platform documentation

**18. WebGL best practices, MDN**
- https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
- Documented: render to a smaller back buffer and upscale, batch draw calls, move work to the vertex shader, use compressed textures and mipmaps, avoid synchronous readback, compile shaders in parallel.

**19. Variable fonts, web.dev**
- https://web.dev/articles/variable-fonts
- Documented: `font-stretch` is the standard width control, animating axes can cause performance problems, and off-screen animation should be paused.

Also opened: [AnalyserNode on MDN](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode), [Needle's lightmapping guide](https://engine.needle.tools/docs/blender/lightmapping) (suggests day and night bakes without documenting a method), and a [3D spectrogram terrain by Ray-Marcher](https://discourse.threejs.org/t/3d-audio-spectrogram-visualiser-to-analyse-device-or-browser-tab-audio/93129) (gives few construction details).

## Lessons

**Camera.** Author the path against real geometry, then ease towards a target. Rising is the whole story here, so avoid rolls and orbits that weaken it. Keep separate framings for narrow screens. For reduced motion, cut between fixed viewpoints.

**Materials and lighting.** Static architecture should not pay for live global illumination. Bakes cannot follow moving things, so the crowd needs its own light samples and cheap contact shadows. Colour works best when each hue has one job.

**Transitions.** Keep one scene and one context and change state inside it. Compile and upload before the reveal. Time of day can mark chapters because it only changes shader uniforms.

**Mixing 3D with HTML.** Text, forms and navigation stay in the DOM for accessibility and search. Scroll state lives outside React state. Reserve plain wall areas behind copy, and avoid CSS blur over the canvas. Microphone and audio start from a clear user action, with a non-microphone alternative.

**Performance.** On integrated graphics, assume pixels are the first limit and measure to confirm. Prefer removing invisible work to optimising it. Published figures above come from other machines and do not predict ours.

## Techniques we intend to use

These are intentions, not results.

1. **Three-channel lightmap.** `light = R * skyColour + G * sunColour + B * lampColour`, multiplied by albedo, with the three colours keyed to scroll. Bake to float, store as linear data on UV2. Each channel holds intensity only, so coloured bounce within a channel is lost. A fixed sun bounce also means the sun direction should not visibly swing.
2. **Careful mask compression.** ETC1S suits colour images but may bleed between unrelated channels. Compare it with UASTC or high-quality WebP, and look for banding.
3. **Ring-delayed voice wave.** Write smoothed RMS into a small circular buffer texture. Each figure and the water sample it at `now - ring * delay`, so one upload per frame drives everything.
4. **Instanced crowd.** One geometry, one draw call per detail level, vertex-shader motion, seat light sampled from the bake.
5. **Water.** Analytic ring ripples from the same buffer, with a cheap gradient or static reflection before considering a planar reflection pass.
6. **Voiceprint.** Log-spaced bands by time in a DataTexture, displacing a prebuilt grid. Use raw analysis for the print and smoothed RMS for the crowd.
7. **Voice-driven type.** Map RMS to Anek's width on one short headline in a fixed-size box to stop reflow. Update only when the value changes noticeably.
8. **Iris Xe budget (our starting targets).** DPR capped near 1.5 and lowered adaptively, under about 100 draw calls, no live shadow maps for the architecture, no full-screen blur, and rendering paused when hidden. Profile by scroll depth on the actual hardware.

## Access notes

Could not be read:
- **ricardobofill.com**, La Muralla Roja page: HTTP 503 on two attempts. Wikipedia was used instead.
- **UNESCO**, Rani-ki-Vav page: HTTP 403. Wikipedia was used instead.
- **Behance** search: HTTP 403.
- **Instagram** hashtag page: HTTP 429.
- **X**, a guessed Bruno Simon profile URL: HTTP 402.
- **Pinterest** search: returned only the site name.
- **Google Fonts Knowledge**, interactive variable font article: returned only its title.
- **The FWA** home page: opened, but the text named no projects or creators, so no FWA entry is included.

Not attempted: Dribbble, ArtStation, YouTube, Vimeo and the three.js showcase page.

Search snippets only, not opened and not relied on: The Lightmapper add-on wiki, the Voice Type component on 21st.dev, a Packt chapter on lightmaps, and a forum reference to the three.js `webgl_gpgpu_birds_gltf` example.

Limits: images and video were not viewed, so there is no first-hand visual analysis of any site or building. The architecture entries rest on Wikipedia and should be checked before factual claims go on the public site.
