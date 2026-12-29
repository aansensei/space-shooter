// Cross-entropy search over the pilot weights. VARIANT picks what gets rewarded, see variants.cjs
// node train.cjs [generations] [population] [parallel]
// ISLAND gives an independent search its own seeds, BUDGET_MIN ends it before a time limit, CAP shortens games for a smoke test
const fs = require('node:fs'), path = require('node:path');
const env = require('./env.cjs');
const { VARIANTS, average } = require('./variants.cjs');
const gens = Number(process.argv[2] || 10), pop = Number(process.argv[3] || 32), par = Number(process.argv[4] || 10);
const names = env.PARAMS.map(p => p[0]), lo = env.PARAMS.map(p => p[2]), hi = env.PARAMS.map(p => p[3]);
const island = Number(process.env.ISLAND || 0), budgetMs = Number(process.env.BUDGET_MIN || 0) * 60000, variant = process.env.VARIANT || 'lai', wallSec = Number(process.env.WALL_SEC || 420);
const { startLives, plan, score, maxSec: variantSec } = VARIANTS[variant];
const maxSec = Number(process.env.CAP || variantSec), order = Object.keys(VARIANTS).indexOf(variant);
let rs = 12345 + island * 7919 + order * 104729;
const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
// search happens in 0..1 per weight
const toTheta = u => u.map((v, i) => lo[i] + Math.min(1, Math.max(0, v)) * (hi[i] - lo[i]));

(async () => {
    const srv = await env.startServer();
    const startFile = path.join(__dirname, 'start.json');
    const from = fs.existsSync(startFile) ? JSON.parse(fs.readFileSync(startFile, 'utf8')).theta : env.BASE;
    let mean = from.map((v, i) => (v - lo[i]) / (hi[i] - lo[i])), dev = mean.map(() => 0.22);
    const began = Date.now();
    let lastGen = 0;
    const log = [];
    for (let g = 0; g < gens; g++) {
        // a generation that would overrun the budget is not started
        if (budgetMs && g > 0 && Date.now() - began + lastGen * 1.2 > budgetMs) break;
        // three games a candidate, fresh ones each generation, so luck weighs less
        const seeds = [0, 1, 2].map(k => 101 + k + g * 3 + island * 1000);
        // the current mean competes as a candidate too, so each generation shows where it stands
        const cands = [mean.slice(), ...Array.from({ length: pop - 1 }, () => mean.map((m, i) => Math.min(1, Math.max(0, m + dev[i] * gauss()))))];
        const jobs = cands.flatMap(u => seeds.map(seed => ({ theta: toTheta(u), seed, plan, startLives, maxSec, wallSec })));
        const t = Date.now(), res = await env.runAll(srv.url, jobs, par);
        lastGen = Date.now() - t;
        // a broken setup stops the job instead of training on nothing
        if (res.every(r => r.fail)) throw new Error('every game failed: ' + res[0].fail);
        const scored = cands.map((u, c) => {
            const mine = res.slice(c * seeds.length, (c + 1) * seeds.length);
            return { u, s: average(mine, score), wave: mine.map(r => r.wave), fail: mine.filter(r => r.fail).length };
        });
        const meanScore = scored[0];
        scored.sort((a, b) => b.s - a.s);
        const elite = scored.slice(0, Math.max(4, Math.round(pop / 5)));
        // better ranks pull harder, and part of the old mean stays so one lucky generation cannot drag it away
        const w = elite.map((_, k) => Math.log(elite.length + 0.5) - Math.log(k + 1)), sum = w.reduce((a, x) => a + x, 0);
        const next = mean.map((_, i) => elite.reduce((a, e, k) => a + e.u[i] * w[k], 0) / sum);
        const floor = Math.max(0.03, 0.08 * Math.pow(0.93, g));
        dev = dev.map((d, i) => Math.max(floor, 0.3 * d + 0.7 * Math.sqrt(elite.reduce((a, e, k) => a + (e.u[i] - mean[i]) ** 2 * w[k], 0) / sum)));
        mean = next.map((v, i) => 0.3 * mean[i] + 0.7 * v);
        const row = { gen: g + 1, best: Math.round(scored[0].s), bestWaves: scored[0].wave, meanCandidate: Math.round(meanScore.s), meanWaves: meanScore.wave,
            population: Math.round(scored.reduce((a, e) => a + e.s, 0) / scored.length), fails: scored.reduce((a, e) => a + e.fail, 0), sec: Math.round((Date.now() - t) / 1000) };
        log.push(row);
        console.log(JSON.stringify(row));
        fs.writeFileSync(path.join(__dirname, 'policy.json'), JSON.stringify({ variant, names, theta: toTheta(mean), log }, null, 1));
    }
    await srv.close(); process.exit(0);
})();
