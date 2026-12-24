// Records the walkthrough frame by frame with a virtual clock, so it is smooth on any machine.
// node tools/record.cjs <base-url> <out-dir> <part 0..3> [first frame to draw, so stretches can be recorded side by side] ; see docs/DEMO_GUIDE.md
const { chromium } = require('playwright'); const fs = require('fs');
const [base, out, part] = [process.argv[2], process.argv[3], +process.argv[4]]; const FROM = +(process.argv[5] ?? 0); const FPS = 24, W = 1280, H = 640;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5 }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.clock.install({ time: new Date('2026-12-24T18:00:00+05:30') });
  const dir = `${out}/p${part}`; fs.mkdirSync(dir, { recursive: true }); let n = 0, cap = '';
  const start = ['home', 'speak', 'circles', 'partner'][part];
  await p.goto(`${base}#/${start}`);
  for (let i = 0; i < 400 && !(await p.evaluate(() => '__world' in window)); i++) { await p.clock.runFor(50); await new Promise((r) => setTimeout(r, 25)); }
  await p.clock.pauseAt(new Date('2026-12-24T19:00:00+05:30')); // time now moves only when a frame is taken
  await p.evaluate(() => { const w = window.__world; w.start = () => {}; for (let i = 0; i < 8; i++) w.tick(3); w.frame(0.01); }); // from here we draw, not the page
  await p.addStyleTag({ content: `#cur{pointer-events:none;position:fixed;z-index:100;width:20px;height:20px;border-radius:50%;background:#f59b12;border:3px solid #06363a;translate:-50% -50%;left:70%;top:55%}*{transition:none!important;scrollbar-width:none!important}` });
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'cur'; d.setAttribute('data-ui', ''); document.body.append(d); });
  let cx = W * 0.7, cy = H * 0.6;
  const shot = async () => { await p.clock.runFor(1000 / FPS); if (n < FROM) { await p.evaluate((d) => window.__world.tick(d), 1 / FPS); n++; return; } await p.evaluate((d) => window.__world.frame(d), 1 / FPS); await p.screenshot({ path: `${dir}/${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 }); };
  // Captions go on their own strip under the page, so they never cover the site.
  const strip = await b.newPage({ viewport: { width: W, height: 80 }, deviceScaleFactor: 1.5 }); const caps = [];
  const say = async (t) => { cap = t; caps.push([n, t]); };
  const strips = async () => {
    await strip.goto(base); await strip.evaluate(() => document.fonts.load('600 26px "Anek Latin Variable"'));
    let list = '';
    for (let i = 0; i < caps.length; i++) {
      await strip.evaluate((t) => { document.body.innerHTML = '<div style="position:fixed;inset:0;background:#06363a;color:#fff1dc;display:grid;place-items:center;font-size:25px;font-weight:600;text-align:center;padding-top:5px"></div>'; document.body.firstChild.textContent = t; }, caps[i][1]);
      await strip.screenshot({ path: `${dir}/cap${i}.png` }); list += `file cap${i}.png
duration ${((caps[i + 1]?.[0] ?? n) - caps[i][0]) / FPS}
`;
    }
    fs.writeFileSync(`${dir}/caps.txt`, list + `file cap${caps.length - 1}.png
`);
  };
  const hold = async (s, f) => { const k = Math.round(s * FPS); for (let i = 0; i < k; i++) { if (f) await f((i + 1) / k); await shot(); } };
  const ease = (x) => x * x * (3 - 2 * x);
  const go = async (sel, s = 0.8) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(); const [x, y, x0, y0] = [r.x + r.width / 2, r.y + r.height / 2, cx, cy];
    await hold(s, (t) => { cx = x0 + (x - x0) * ease(t); cy = y0 + (y - y0) * ease(t); return p.evaluate(([a, b]) => { const c = document.getElementById('cur'); c.style.left = a + 'px'; c.style.top = b + 'px'; }, [cx, cy]); }); };
  const click = async (sel) => { await go(sel); await p.locator(sel).first().click(); };
  const scroll = async (i, s) => { const [a, z] = await p.evaluate((i) => { const e = document.querySelectorAll('section')[i]; return [scrollY, i ? Math.min(e.offsetTop + e.offsetHeight / 2 - innerHeight / 2, document.documentElement.scrollHeight - innerHeight) : 0]; }, i); await hold(s, (t) => p.evaluate((y) => scrollTo(0, y), a + (z - a) * ease(t))); };

  if (part === 0) {
    await p.addStyleTag({ content: '#cur{display:none}' }); // nothing is clicked in this part
    await say('InteractUp, reimagined as a stepwell: a place built for climbing up, together.'); await hold(4);
    await say('You start alone at the water.'); await scroll(1, 3.4); await hold(1.4);
    await say('As you climb, people arrive to listen and the day breaks.'); await scroll(2, 3.4); await hold(1.8);
    await say('Students, professionals, colleges and companies each have a way in.'); await scroll(3, 3); await hold(2.4);
    await say('At the rim, thirteen kites for thirteen InteractUp groups.'); await scroll(4, 3.2); await hold(1.8);
    await say('And at the top, the whole community in one view.'); await scroll(5, 3.4); await hold(2);
  }
  if (part === 1) {
    await say('The 30-second stage, here with the built-in sample speech.'); await hold(1.9); await click('text=Watch a sample');
    for (let i = 0; i < 96 && !(await p.getByText('Sample speech playing').count()); i++) await hold(1 / FPS);
    fs.writeFileSync(`${dir}/speech.txt`, String((n - 1) / FPS)); await hold(1);
    await say('The voice travels outward, ring by ring, through the water.'); await hold(8);
    await say('Loudness becomes height, pitch becomes colour, silence stays open water.'); await hold(9); await say('Pauses count too: they leave gaps you can see.');
    for (let i = 0; i < 260 && !(await p.locator('.score').count()); i++) { await hold(1 / FPS); await new Promise((r) => setTimeout(r, 5)); }
    await say('Pace, pauses, pitch range and filler words, measured in the browser, with specific advice.'); await hold(4.5);
    await say('Keep the voiceprint as a picture, or as a file for a 3D printer.'); await go('text=Save as picture'); await p.locator('text=Save as picture').click(); await hold(0.6); await p.locator('.card').scrollIntoViewIfNeeded().catch(() => {}); await hold(3);
  }
  if (part === 2) {
    await say('Three questions to find your group.'); await hold(1.2); for (const t of ['Undergraduate', 'Nerve on a stage', 'Every week']) { await click(`button:has-text("${t}")`); await hold(0.4); }
    await say('The matches fly closer, each with its reason and a real link to join.'); await hold(3.2); await hold(1.6, (t) => p.evaluate((t) => { const e = document.querySelector('.panel'); e.scrollTop = (e.scrollHeight - e.clientHeight) * t; }, ease(t))); await hold(2);
    await click('text=See all thirteen'); await say('Or browse every group.'); await hold(1); await click('.list button:has-text("Theatre")'); await hold(2);
  }
  if (part === 3) {
    await say('Colleges and companies build a brief. Every student added takes a place in the well.'); await hold(1.4); await go('input[type=range]');
    await hold(3, (t) => p.locator('input[type=range]').first().fill(String(60 + Math.round(ease(t) * 48) * 5)));
    await click('button:has-text("Campus chapter")'); await click('button:has-text("New Delhi immersion")'); await say('Immersions are priced from InteractUp’s published starting rate.'); await hold(2);
    await p.getByLabel('College', { exact: true }).fill('Example College'); await hold(0.3); await p.getByLabel('City').fill('Pune'); await hold(0.3); await p.getByLabel('Your name').fill('Asha'); await hold(0.3);
    await click('text=Write my brief'); await say('It becomes a ready WhatsApp message to the InteractUp team.'); await hold(3.5);
    await click('nav >> text=Community'); await say('Your voice goes up from here.'); await hold(4);
  }
  await strips(); console.log('part', part, 'frames', n); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
