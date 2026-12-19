/* 혼자놀자: quick safety check before any update goes up. usage: node src/smoke.js
   Checks the place data is well formed and that a few hundred random courses still follow the rules. Exit code 1 on any problem. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'honnolgak.html'), 'utf8');
const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tmp = path.join(require('os').tmpdir(), 'honja_smoke_' + process.pid + '.js');
fs.writeFileSync(tmp, js);
let E;
try { E = require(tmp); } catch (e) { console.error('SCRIPT ERROR', e); process.exit(1); } finally { fs.unlinkSync(tmp); }
const { PLACES, SOLO_TAGS, OPT, DEFAULTS, buildCourse, resolveOpts, hoursOn, breakOn } = E;
const SOLO = Object.fromEntries((SOLO_TAGS || []).map(t => [t.id, t]));
const bad = [];
const ids = new Set();
const isRange = r => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] >= 0 && r[1] <= 1440 && r[0] < r[1];
for (const p of PLACES) {
  if (ids.has(p.id)) bad.push('duplicate id ' + p.id); ids.add(p.id);
  if (!/^[a-z0-9_]+$/.test(p.id)) bad.push('id chars ' + p.id);
  for (const k of ['name', 'short', 'area', 'cat', 'info', 'tip', 'q']) if (typeof p[k] !== 'string' || !p[k]) bad.push(p.id + ' missing ' + k);
  for (const k of ['stay', 'min', 'cost', 'lv']) if (!Number.isFinite(p[k])) bad.push(p.id + ' bad ' + k);
  if (!(p.lv >= 1 && p.lv <= 5)) bad.push(p.id + ' lv');
  if (!p.generic && !(p.lat > 37.4 && p.lat < 37.72 && p.lon > 126.74 && p.lon < 127.22)) bad.push(p.id + ' outside Seoul');
  const H = p.hours;
  if (H) {
    for (const k of ['s', 'w', 'sWe', 'wWe']) if (H[k] && !isRange(H[k])) bad.push(p.id + ' hours.' + k);
    if (!H.s && !H.seasons) bad.push(p.id + ' hours without s');
    if (H.dow) for (const d of Object.keys(H.dow)) if (!/^[0-6]$/.test(d) || !isRange(H.dow[d])) bad.push(p.id + ' hours.dow ' + d);
    if (H.m && !(H.m.length === 2 && H.m.every(x => x >= 1 && x <= 12))) bad.push(p.id + ' hours.m');
    if (H.b && !isRange(H.b)) bad.push(p.id + ' hours.b');
    if (H.bDow) for (const d of Object.keys(H.bDow)) if (!/^[0-6]$/.test(d) || (H.bDow[d] !== null && !isRange(H.bDow[d]))) bad.push(p.id + ' hours.bDow ' + d);
    if (H.seasons) for (const s of H.seasons) if (!(s.length === 4 && s[0] >= 1 && s[1] <= 12 && isRange([s[2], s[3]]))) bad.push(p.id + ' seasons');
  }
  if (p.solo) {
    if (!Array.isArray(p.solo)) bad.push(p.id + ' solo not a list');
    else for (const t of p.solo) { if (!SOLO[t]) bad.push(p.id + ' unknown solo tag ' + t); else if (SOLO[t].food && p.cat !== 'food') bad.push(p.id + ' food-only solo tag ' + t); }
    if (p.solo.includes && p.solo.includes('single') && p.solo.includes('two')) bad.push(p.id + ' solo single+two');
  }
  if (p.picks) for (const k of p.picks) if (!k || typeof k.n !== 'string' || !k.n || typeof k.d !== 'string' || !k.d) bad.push(p.id + ' bad pick');
  if (p.closed) for (const c of p.closed) if (!(c.d >= 0 && c.d <= 6) || (c.n && !c.n.every(x => x >= 1 && x <= 5))) bad.push(p.id + ' closed');
  for (let d = 0; d < 7; d++) { const h = hoursOn(p, new Date(2026, 11, 6 + d)); if (h && !isRange(h)) bad.push(p.id + ' hoursOn day ' + d); }
}
/* neighborhood picks on '동네 어디서나' places */
for (const p of PLACES) if (p.nearPicks) {
  if (!p.generic) bad.push(p.id + ' nearPicks on a fixed place');
  for (const [k, list] of Object.entries(p.nearPicks))
    if (!Array.isArray(list) || !list.length || list.some(x => !x || typeof x.n !== 'string' || typeof x.d !== 'string')) bad.push(p.id + ' nearPicks ' + k);
}
/* this week's pop-ups (events.json at the site root) */
const evPath = path.join(__dirname, '..', 'events.json');
if (fs.existsSync(evPath)) {
  let ev = null;
  try { ev = JSON.parse(fs.readFileSync(evPath, 'utf8')); } catch (e) { bad.push('events.json is not valid JSON: ' + e.message); }
  if (ev) {
    const D = /^\d{4}-\d{2}-\d{2}$/, seen = new Set();
    if (!D.test(ev.updated || '')) bad.push('events.json updated date');
    for (const it of ev.items || []) {
      const tag = 'event ' + (it.id || '?');
      if (!it.id || seen.has(it.id)) bad.push(tag + ' id missing or repeated'); seen.add(it.id);
      for (const k of ['area', 'kind', 'name', 'start', 'end', 'q', 'src']) if (typeof it[k] !== 'string' || !it[k]) bad.push(tag + ' missing ' + k);
      if (!['성수', '홍대', '더현대', '한남'].includes(it.area)) bad.push(tag + ' area ' + it.area);
      if (!['팝업', '전시'].includes(it.kind)) bad.push(tag + ' kind ' + it.kind);
      if (!D.test(it.start || '') || !D.test(it.end || '') || it.start > it.end) bad.push(tag + ' dates');
      for (const k of ['url', 'src']) if (it[k] && !/^https:\/\//.test(it[k])) bad.push(tag + ' ' + k + ' not https');
    }
  }
}
let rs = 7; const R = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648;
let courses = 0, empty = 0;
for (let i = 0; i < 400; i++) {
  const st = Object.assign({}, DEFAULTS);
  for (const k of ['dur', 'budget', 'mood', 'lv', 'start', 'move', 'pace', 'until', 'day', 'when', 'rain']) st[k] = OPT[k][Math.floor(R() * OPT[k].length)].id;
  const now = new Date(2026, 11, 1 + Math.floor(R() * 60), 7 + Math.floor(R() * 15), 0);
  let c;
  try { c = buildCourse(resolveOpts(Object.assign({}, st, { avoid: [] }), now, Math.floor(R() * 1e6))); }
  catch (e) { bad.push('buildCourse threw: ' + e.message); break; }
  courses++; if (!c.stops.length) { empty++; continue; }
  for (const s of c.stops) {
    const h = hoursOn(s.p, c.o.date);
    if (!h) bad.push('closed place in course: ' + s.p.id);
    else if (s.begin < h[0] || s.end > h[1] + 1) bad.push('outside hours: ' + s.p.id + ' ' + s.begin + '-' + s.end + ' vs ' + h);
    const b = breakOn(s.p, c.o.date);
    if (b && s.begin < b[1] && s.end > b[0] + 1) bad.push('during break: ' + s.p.id + ' ' + s.begin + '-' + s.end + ' vs ' + b);
    if ((s.travel.mode === 'walk' && s.travel.min > 25) || s.travel.min > 45) bad.push('long leg to ' + s.p.id);
    if (s.end > 1390) bad.push('too late ' + s.p.id);
  }
  const r = buildCourse(Object.assign({}, c.o, { fixed: c.stops.map(s => s.p.id), fixedAll: true }));
  if (r.stops.map(s => s.p.id + s.begin).join() !== c.stops.map(s => s.p.id + s.begin).join()) bad.push('share link replay differs');
}
console.log('places ' + PLACES.length + ', courses ' + courses + ' (' + empty + ' empty)');
if (bad.length) { console.log('PROBLEMS (' + bad.length + '):\n' + [...new Set(bad)].slice(0, 40).join('\n')); process.exit(1); }
console.log('OK');
