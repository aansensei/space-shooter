// Cross-entropy search over the pilot weights. Training runs carry no sigil, so every mistake costs a life
// node train.cjs [generations] [population] [parallel]
// ISLAND gives an independent search its own seeds, BUDGET_MIN ends it before a time limit, TRAIN_MAXSEC caps one game
const fs = require('node:fs'), path = require('node:path');
const env = require('./env.cjs');
const gens = Number(process.argv[2] || 10), pop = Number(process.argv[3] || 32), par = Number(process.argv[4] || 10);
const names = env.PARAMS.map(p => p[0]), lo = env.PARAMS.map(p => p[2]), hi = env.PARAMS.map(p => p[3]);
const island = Number(process.env.ISLAND || 0), budgetMs = Number(process.env.BUDGET_MIN || 0) * 60000, maxSec = Number(process.env.TRAIN_MAXSEC || 900), wallSec = Number(process.env.WALL_SEC || 420);
let rs = 12345 + island * 7919;
const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
// search happens in 0..1 per weight
const toTheta = u => u.map((v, i) => lo[i] + Math.min(1, Math.max(0, v)) * (hi[i] - lo[i]));
const score = r => r.sec + r.wave * 60 + r.lives * 5;

(async () => {
    const srv = await env.startServer();
    const startFile = path.join(__dirname, 'start.json');
    const from = fs.existsSync(startFile) ? JSON.parse(fs.readFileSync(startFile, 'utf8')).theta : env.BASE;
    let mean = from.map((v, i) => (v - lo[i]) / (hi[i] - lo[i])), dev = mean.map(() => 0.18);
    const began = Date.now();
    let lastGen = 0;
    const log = [];
    for (let g = 0; g < gens; g++) {
        // a generation that would overrun the budget is not started
        if (budgetMs && g > 0 && Date.now() - began + lastGen * 1.2 > budgetMs) break;
        const seeds = [101 + g * 2 + island * 1000, 102 + g * 2 + island * 1000];
        // the current mean competes as a candidate too, so each generation shows where it stands
        const cands = [mean.slice(), ...Array.from({ length: pop - 1 }, () => mean.map((m, i) => Math.min(1, Math.max(0, m + dev[i] * gauss()))))];
        const jobs = cands.flatMap(u => seeds.map(seed => ({ theta: toTheta(u), seed, plan: [], maxSec, wallSec })));
        const t = Date.now(), res = await env.runAll(srv.url, jobs, par);
        lastGen = Date.now() - t;
        const scored = cands.map((u, c) => {
            const mine = res.slice(c * seeds.length, (c + 1) * seeds.length);
            return { u, s: mine.reduce((a, r) => a + score(r), 0) / mine.length, wave: mine.map(r => r.wave), fail: mine.filter(r => r.fail).length };
        });
        const meanScore = scored[0];
        scored.sort((a, b) => b.s - a.s);
        const elite = scored.slice(0, Math.max(4, Math.round(pop / 4)));
        mean = mean.map((_, i) => elite.reduce((a, e) => a + e.u[i], 0) / elite.length);
        dev = dev.map((_, i) => Math.max(0.04, Math.sqrt(elite.reduce((a, e) => a + (e.u[i] - mean[i]) ** 2, 0) / elite.length)));
        const row = { gen: g + 1, best: Math.round(scored[0].s), bestWaves: scored[0].wave, meanCandidate: Math.round(meanScore.s), meanWaves: meanScore.wave,
            population: Math.round(scored.reduce((a, e) => a + e.s, 0) / scored.length), fails: scored.reduce((a, e) => a + e.fail, 0), sec: Math.round((Date.now() - t) / 1000) };
        log.push(row);
        console.log(JSON.stringify(row));
        fs.writeFileSync(path.join(__dirname, 'policy.json'), JSON.stringify({ names, theta: toTheta(mean), log }, null, 1));
    }
    await srv.close(); process.exit(0);
})();
