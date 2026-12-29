// The steps that follow training
//   node ci.cjs pick <dirOfPolicies>      compares every island's policy on unseen games with no sigil, keeps the best
//   node ci.cjs dragon <hand|trained> <seed>   one long game with the sigil plan
//   node ci.cjs report <dirOfResults>     writes the table
const fs = require('node:fs'), path = require('node:path');
const env = require('./env.cjs');
const [step, a, b] = process.argv.slice(2);
const here = f => path.join(__dirname, f);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const median = list => { const s = list.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const summary = text => { console.log(text); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n'); };

(async () => {
    if (step === 'pick') {
        const cands = [{ name: 'hand', theta: env.BASE }, ...walk(a).filter(f => f.endsWith('policy.json')).map(f => ({ name: path.basename(path.dirname(f)), theta: JSON.parse(fs.readFileSync(f, 'utf8')).theta }))];
        const seeds = [5001, 5002, 5003, 5004], maxSec = Number(process.env.TRAIN_MAXSEC || 900);
        const srv = await env.startServer();
        const res = await env.runAll(srv.url, cands.flatMap(c => seeds.map(seed => ({ theta: c.theta, seed, plan: [], maxSec, wallSec: Number(process.env.WALL_SEC || 600) }))), Number(process.env.PAR || 4));
        await srv.close();
        const rows = cands.map((c, i) => {
            const mine = res.slice(i * seeds.length, (i + 1) * seeds.length);
            return { ...c, waves: mine.map(r => r.wave), s: mine.reduce((t, r) => t + r.sec + r.wave * 60 + r.lives * 5, 0) / mine.length };
        }).sort((x, y) => y.s - x.s);
        fs.writeFileSync(here('policy.json'), JSON.stringify({ names: env.PARAMS.map(p => p[0]), theta: rows[0].theta, from: rows[0].name }, null, 1));
        summary('## Không sigil, 4 trận mới cho mỗi bộ số\n\n| Bộ số | Màn đi tới |\n|---|---|\n' + rows.map(r => `| ${r.name} | ${r.waves.join(', ')} |`).join('\n'));
    } else if (step === 'dragon') {
        const theta = a === 'hand' ? env.BASE : JSON.parse(fs.readFileSync(here('policy.json'), 'utf8')).theta;
        const srv = await env.startServer();
        const r = await env.run(srv.url, { theta, seed: Number(b), maxSec: Number(process.env.DRAGON_MAXSEC || 5400), wallSec: Number(process.env.WALL_SEC || 3600) });
        await srv.close();
        fs.writeFileSync(here(`dragon-${a}-${b}.json`), JSON.stringify({ who: a, seed: Number(b), ...r }));
        console.log(JSON.stringify(r));
    } else if (step === 'report') {
        const res = walk(a).filter(f => /dragon-\w+-\d+\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(f, 'utf8'))).sort((x, y) => x.who.localeCompare(y.who) || x.seed - y.seed);
        const end = r => r.over ? 'chết' : r.fail ? 'dừng giữa chừng' : 'còn sống khi hết giờ';
        summary('\n## Thìn, thêm Nhân Mã sau màn 6, Song Ngư sau màn 10\n\n| Máy lái | Seed | Màn | Phút chơi | Mạng còn | Rồng chết | Kết thúc |\n|---|---|---|---|---|---|---|\n'
            + res.map(r => `| ${r.who} | ${r.seed} | ${r.wave} | ${Math.round(r.sec / 60)} | ${r.lives} | ${r.dragonDeaths ?? 'không rõ'} | ${end(r)} |`).join('\n'));
        for (const who of [...new Set(res.map(r => r.who))]) {
            const w = res.filter(r => r.who === who).map(r => r.wave);
            summary(`\n**${who}**: màn trung vị ${median(w)}, xa nhất ${Math.max(...w)}`);
        }
    }
    process.exit(0);
})();
