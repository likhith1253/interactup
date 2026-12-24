# Demo guide

About three minutes. Use Chrome on a laptop, sound on, microphone allowed beforehand.

1. **Home.** Hold on the first view for a few seconds, then scroll slowly. Point out one speaker, then people arriving, then daylight, then the view from above.
2. **Speak.** Press *Start speaking* and talk for 30 seconds. Go quiet once, then loud: the pause leaves open water and the loud part climbs the rings. No microphone? *Watch a sample* runs the same path with a labelled sample.
3. **Result.** Read one piece of advice aloud. Press *Hear it echo*, then *Save as picture*.
4. **Find your circle.** Answer three questions; three kites fly closer. Click a kite in the sky.
5. **Partner.** Drag the student slider and watch seats fill. Pick *New Delhi immersion*, fill the form, open the WhatsApp message.
6. **Phone.** Show the home page and the stage on a phone.

## Re-recording the captioned video

```bash
npm run build && npx vite preview --port 4173
```
```bash
for i in 0 1 2 3; do node tools/record.cjs http://localhost:4173/ out $i & done; wait
```
Then join the frames with ffmpeg (24 frames a second, with the caption strips from `caps.txt` stacked underneath). A live screen recording with your own voice is stronger if you have time.
