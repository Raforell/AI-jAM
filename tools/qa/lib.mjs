// QA harness. open({mute,w,h,q,manual,opt}) -> {page, snap, sheet, errs, close}. Uses a private copy of the build.
import { createRequire } from 'module'; import { execSync } from 'child_process'; import fs from 'fs';
const { chromium } = createRequire('/')(execSync('npm root -g').toString().trim() + '/playwright');
export const Q = '/tmp/claude-0/s/320383684667/scratchpad/qa';
export async function open({ mute = true, w = 960, h = 540, q = 1, manual = true, prompts = 0, init = '', opt = {} } = {}) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
  const page = await b.newPage({ viewport: { width: w, height: h } }); const errs = [];
  page.on('pageerror', e => errs.push((e.stack || e.message).slice(0, 700)));
  page.on('console', m => m.type() === 'error' && errs.push('console ' + m.text().slice(0, 300)));
  await page.addInitScript(`${manual ? 'window.MANUAL=true;window.BOT=true;' : ''}localStorage.getItem('dyeknight-opt')||localStorage.setItem('dyeknight-opt',JSON.stringify(${JSON.stringify({ quality: q, prompts, ...opt })}));${init}`);
  await page.goto('file://' + Q + (mute ? '/mute' : '/game') + '/index.html'); await page.waitForTimeout(manual ? 300 : 2500);
  await page.evaluate(() => { window.press = k => G.input.press(k); window.rel = k => G.input.release(k); window.adv = (s, f) => { const N = Math.round(s * 60); for (let i = 0; i < N; i++) { f && f(i); G.step(1 / 60); G.blood.flush(); } }; });
  await page.evaluate(fs.readFileSync('/home/user/AI-jAM/tools/bot.js', 'utf8'));
  let n = 0, files = []; const dir = fs.mkdtempSync(Q + '/s-');
  const snap = async (l = '') => { if (manual) await page.evaluate(() => G.draw()); const f = `${dir}/${String(n++).padStart(3, '0')}${l}.png`; await page.screenshot({ path: f }); files.push(f); return f; };
  const sheet = (out, cols = 3) => { execSync(`python3 /home/user/AI-jAM/tools/sheet.py ${Q}/${out} ${cols} ${files.join(' ')}`); files = []; return `${Q}/${out}`; };
  return { page, snap, sheet, errs, dir, close: () => b.close() };
}
