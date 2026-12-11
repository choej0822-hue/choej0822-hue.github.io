/* 혼자놀자 장소 점검: which 30 places to check this run.
   usage: node src/pick_batch.js [YYYY-MM-DD]
   No saved state: the batch follows from the date, so every run (approved or not) moves on to the next places.
   Shops, food and activities change fastest, so they come round about every 10 weeks; museums and bookstores
   about every 13; palaces, parks, walks and viewpoints about every 25. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'honnolgak.html'), 'utf8');
const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const tmp = path.join(require('os').tmpdir(), 'honja_engine_' + process.pid + '.js');
fs.writeFileSync(tmp, js);
const { PLACES } = require(tmp);
fs.unlinkSync(tmp);

const day = process.argv[2] ? new Date(process.argv[2] + 'T12:00:00+09:00') : new Date();
/* runs are on the 1st and the 15th: number them so each run moves exactly one step */
const kst = new Date(day.getTime() + 9 * 3600e3);
const k = ((kst.getUTCFullYear() - 2026) * 12 + kst.getUTCMonth() - 11) * 2 + (kst.getUTCDate() >= 15 ? 1 : 0);
const real = PLACES.filter(p => !p.generic);
const groups = [
  { name: '가게·체험 (자주 바뀜)', n: 12, list: real.filter(p => p.cat === 'food' || p.cat === 'play') },
  { name: '전시·책 (가끔 바뀜)', n: 10, list: real.filter(p => p.cat === 'culture') },
  { name: '궁궐·공원·산책·전망 (잘 안 바뀜)', n: 8, list: real.filter(p => !['food', 'play', 'culture'].includes(p.cat)) },
];
const hoursText = p => JSON.stringify({ hours: p.hours || null, closed: p.closed || null, lastEntry: p.lastEntry || null, cost: p.cost });
console.log('run #' + k + ' for ' + day.toISOString().slice(0, 10));
for (const g of groups) {
  const L = g.list.slice().sort((a, b) => a.id.localeCompare(b.id));
  const start = ((k * g.n) % L.length + L.length) % L.length;
  console.log('\n## ' + g.name + ' — ' + g.n + '/' + L.length);
  for (let i = 0; i < g.n && i < L.length; i++) {
    const p = L[(start + i) % L.length];
    console.log('- ' + p.id + ' | ' + p.name + ' | ' + p.area + ' | info: ' + p.info + ' | data: ' + hoursText(p));
  }
}
