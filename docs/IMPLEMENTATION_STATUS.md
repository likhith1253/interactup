# Implementation status

Last updated 24 December 2026.

## Done

Home climb, speaking stage (live microphone, sample, English and Hindi), report, echo, picture and STL export, practice streak, group matching and kite picking, college and company briefs, community page, phone layouts, reduced motion, no-WebGL fallback.

## Tested

- 31 unit tests: pitch detection, pauses, fillers, scoring limits, all 75 quiz answers, brief text and link encoding, streaks, STL format, crowd and voice timing.
- 15 browser tests on the production build, two of them on a phone profile. The speaking test feeds a voice-like audio file through Chromium's fake microphone.
- Type check and lint are clean. An axe-core audit (WCAG 2.1 A and AA) finds no violations on any page at desktop or phone size.
- Forty page changes leave the number of GPU geometries, textures and programs unchanged.

## Not tested

- **Frame rate on real hardware.** All testing used a software renderer in the cloud. The budget was designed for Intel Iris Xe but has not been measured on it.
- **Live transcription.** It needs Chrome's online service, which the test browser lacks. Try it once in Chrome before the demo.
- Safari and Firefox. Firefox has no speech recognition, so pace and filler scores are left out there by design.
- A full screen-reader pass.

## Known limits

- Sun bounce is baked for one sun position, so the glow in shadow does not follow the moving sun exactly.
- The crowd has about 800 seats; it stands for the 6,000+ members and does not count them.
- The filler list treats words such as "like" as fillers even when used properly.
- Streak Arena, certificate checks, the gallery and announcements stay on interactup.in and are linked, because they depend on InteractUp's own accounts and data.

## Next, if InteractUp adopts it

Connect live announcements and events, bring certificate checks in, add more languages, and let a chapter host a shared stage.
- The sample speech (`public/sample.mp3`) and the video narration are synthetic voices made with Kokoro 82M (Apache 2.0). The sample's score is measured from that audio, not from a person.
