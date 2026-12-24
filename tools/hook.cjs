// Draws the video's opening shot, frame by frame. node tools/hook.cjs <base-url> <out-dir> <first> <last>
const { chromium } = require('playwright'); const fs = require('fs');
const [base, out, a, z] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]]; const N = 168;
const src = fs.readFileSync(__dirname + '/../src/data/sample.ts', 'utf8'), arr = (k) => JSON.parse(src.match(new RegExp(k + ' = (\\[[^\\]]*\\])'))[1]);
const rms = arr('SAMPLE_RMS'), pitch = arr('SAMPLE_PITCH');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }); fs.mkdirSync(out, { recursive: true }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`${base}#/speak`); await p.waitForFunction(() => '__world' in window);
  await p.addStyleTag({ content: `body *{visibility:hidden!important}canvas,#k,#k *{visibility:visible!important}#k{position:fixed;inset:0;z-index:99;display:grid;align-content:end;padding:0 64px 44px;font:800 118px/.92 "Anek Latin Variable";font-variation-settings:'wdth' 125;color:#fff1dc;text-shadow:0 3px 0 #a11d33,0 0 40px #06363acc}` });
  await p.evaluate(() => { const w = window.__world; w.start = () => {}; cancelAnimationFrame(w.raf); for (let i = 0; i < 8; i++) w.tick(3); w.clearPrint(); const k = document.createElement('div'); k.id = 'k'; document.body.append(k); return document.fonts.load('800 118px "Anek Latin Variable"'); });
  for (let n = 0; n <= z; n++) {
    await p.evaluate(({ n, N, rms, pitch, draw }) => {
      const w = window.__world, t = n / 24, cells = 608, upto = Math.min(cells, Math.floor(cells * Math.pow(Math.min(1, t / 5), 1.3)));
      for (let i = window.__i ?? 0; i < upto; i++) { const j = Math.floor((i / cells) * rms.length), l = Math.min(1, Math.max(0, (rms[j] / 1000 - 0.006) / 0.16)) ** 0.55; w.setCell(i, l, Math.min(1, Math.max(0, (pitch[j] - 150) / 130))); }
      window.__i = upto; w.bus.level = t < 5.2 ? 0.45 + 0.45 * Math.abs(Math.sin(t * 5)) : 0.1; w.tick(1 / 24); if (!draw) return;
      const x = n / (N - 1), e = x * x * (3 - 2 * x), ang = 0.35 + e * 1.22, r = 4.6 + 13 * e, c = w.camera; c.clearViewOffset(); c.fov = 46; c.updateProjectionMatrix();
      c.position.set(Math.cos(ang) * r, 2.6 + 15 * Math.pow(e, 1.25), Math.sin(ang) * r); c.lookAt(0, 2.3 - 1.2 * e, 0);
      document.getElementById('k').innerHTML = t < 0.35 ? '' : t < 1.0 ? 'This' : t < 2.7 ? 'This is what<br>your voice' : t < 4.1 ? 'looks like.' : t < 5.1 ? '30 seconds.' : t < 6.05 ? 'One topic.' : 'No hiding.';
      w.renderer.render(w.scene, c);
    }, { n, N, rms, pitch, draw: n >= a });
    if (n >= a) await p.screenshot({ path: `${out}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  console.log('done', a, z); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
