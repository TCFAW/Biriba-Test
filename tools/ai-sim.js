// Computer-vs-computer rounds, to measure the levels against each other.
// usage: node tools/ai-sim.js <levelA> <levelB> [rounds]   e.g. node tools/ai-sim.js pro hard 400
// Every deal is played twice with the teams swapped, so luck of the cards cancels out.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(process.env.BIRIBA_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');
const grab = (start, end) => html.slice(html.indexOf(start), html.indexOf(end) + end.length);
const ctx = { module: undefined, console };
vm.createContext(ctx);
vm.runInContext(grab('/* Biriba rules engine', "module.exports = B;").replace('const B =', 'var B ='), ctx);
vm.runInContext(grab('/* Computer players for Biriba.', "module.exports = AI;").replace('const AI =', 'var AI ='), ctx);
const { B, AI } = ctx;
const [a = 'pro', b = 'hard', N = '400'] = process.argv.slice(2);
let diff = 0, wins = [0, 0], n = +N;
for (let i = 0; i < n; i++) {
  const swap = i % 2, rnd = AI.rng(1000 + (i >> 1)), lv = s => ((s % 2) ^ swap ? b : a);
  let G = B.newGame('SIM', 'x'); G.packetChoiceEnabled = true; G.dealer = (i >> 1) % 4;
  for (let s = 0; s < 4; s++) G.seats[s] = { id: 'b' + s, name: 'b' + s, bot: lv(s) };
  G = B.apply(G, 0, { k: 'start', rnd }).G;
  for (let k = 0; k < 2000 && G.status === 'playing'; k++) {
    const st = AI.turn(G, G.r.turn, lv(G.r.turn), rnd);
    if (!st.length) break;
    G = st[st.length - 1];
  }
  if (!G.r.res) continue;
  const A = G.r.res.teams[swap].total, Bt = G.r.res.teams[1 - swap].total;
  diff += A - Bt; if (A > Bt) wins[0]++; else if (Bt > A) wins[1]++;
}
console.log(`${a} vs ${b}: ${n} rounds, ${a} averages ${(diff / n).toFixed(0)} points more per round, round wins ${wins[0]}-${wins[1]}`);
