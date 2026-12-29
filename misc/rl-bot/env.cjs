// Runs one Endless game on a virtual clock, steered by a pilot whose weights are the policy being learned
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
// a local install on this checkout, or the global one on a Windows desktop
const { chromium } = require(require.resolve('playwright', { paths: [root, path.join(process.env.APPDATA || root, 'npm/node_modules')] }));
const startServer = require('./server.cjs');
// CHROME_PATH picks a browser, otherwise the one Playwright installed is used
const CHROME = process.env.CHROME_PATH || undefined;

// name, hand tuned value, lowest, highest
const PARAMS = [
    ['dangerW', 10, 1, 40], ['aimW', 0.0035, 0, 0.012], ['travelW', 0.0006, 0, 0.004], ['margin', 28, 4, 80],
    ['marginPerLoss', 3, 0, 10], ['urgency', 14, 4, 50], ['bossBias', 220, 0, 450], ['centerW', 0, 0, 0.002],
    ['shiftAt', 0.9, 0.2, 4], ['teleportAt', 3, 0.8, 5], ['minForD', 1, 1, 6], ['minForF', 1, 1, 6]
];
const BASE = PARAMS.map(p => p[1]);
const PLAN = [{ afterWave: 0, sigil: 'thin' }, { afterWave: 6, sigil: 'sagittarius' }, { afterWave: 10, sigil: 'pisces' }];

async function launch(url) {
    const browser = await chromium.launch({ headless: true, executablePath: CHROME });
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' })).newPage();
    const errs = [], marks = [];
    page.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    // wave reports survive even if the page dies before the run returns
    page.on('console', m => { if (m.text().startsWith('WAVE ')) marks.push(JSON.parse(m.text().slice(5))); });
    await page.addInitScript(() => {
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = f => window.__sim ? 0 : raf(f);
        localStorage.setItem('kanadeIntroSeen', 'true');
        localStorage.setItem('kanadeSkipCutscene', 'true');
    });
    await page.route(/\.(mp3|ogg|wav|m4a|mp4|webm)(\?|$)/, r => r.abort());
    await page.goto(url + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window._titleReady, null, { timeout: 60000, polling: 100 });
    await page.click('#click-to-start');
    await page.waitForFunction(() => typeof debugStartSession === 'function' && typeof _autoplayTick === 'function', null, { timeout: 30000, polling: 100 });
    return { browser, page, errs, marks };
}

function episode({ theta, names, plan, seed, maxSec, live, speed, startLives }) {
    return (async () => {
        const P = Object.fromEntries(names.map((n, i) => [n, theta[i]]));
        if (!live) { window.__sim = true; await new Promise(r => setTimeout(r, 60)); window.AudioMgr = null; }
        selectPlatform('pc');
        let now = live ? performance.now() : 100000;
        const q = []; let id = 1e6;
        if (!live) {
            performance.now = () => now;
            window.setTimeout = (f, ms, ...a) => { q.push({ id: ++id, at: now + (ms || 0), f, a }); return id; };
            const oc = window.clearTimeout; window.clearTimeout = i => { const k = q.findIndex(x => x.id === i); if (k >= 0) q.splice(k, 1); else oc(i); };
            let s = seed >>> 0; Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
        }
        // a real Endless run. the sigil gates stay closed because the plan below grants them
        window._debugSessionActive = false; window._debugSkipSigilPick = true; window._gameMode = window._runGameMode = 'endless';
        window._debugAutoplay = false; window._debugAutoshotOff = false; window._debugPlayerInvuln = false;
        // the mode setup inside startGame would clear the skip flag and open the starport hub, so it sits this run out
        const prep = window._prepareGameMode; window._prepareGameMode = undefined;
        startGame();
        window._prepareGameMode = prep;
        const baseLives = startLives || START_LIVES;
        lives = baseLives;
        window._sigilPicker = null; window._sigilPool = []; window._playerSigils = [];
        _wavePhase = 'rest'; _waveRestTimer = 0;
        if (!live) for (const k of ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage']) ctx[k] = () => {};

        let releaseShiftAt = 0, shiftMode = null, skillsAt = 0, goalPrev = null, lastTick = 0;
        const danger = (threats, goalX, step, margin) => {
            const startX = player.x, dir = goalX > startX ? 1 : -1, total = Math.abs(goalX - startX), py = player.y, hr = player.hitRadius;
            let sum = 0;
            for (let f = 0; f <= AUTOPLAY_HORIZON; f += AUTOPLAY_SAMPLE) {
                const px = startX + dir * Math.min(total, step * f), urgency = 1 / (1 + f / P.urgency);
                for (const t of threats) {
                    let d2; const band = t.radius + hr + margin;
                    if (t.seg) { if (Math.abs(f - t.fireAt) > AUTOPLAY_SAMPLE) continue; d2 = _autoplaySegDist2(px, py, t.seg); }
                    else { const fly = Math.max(0, f - (t.t0 || 0)), dx = px - (t.x + t.vx * fly), dy = py - (t.y + t.vy * fly); d2 = dx * dx + dy * dy; }
                    if (d2 >= band * band) continue;
                    const depth = 1 - Math.sqrt(d2) / band;
                    sum += depth * depth * urgency * (t.radius + hr + 4 > Math.sqrt(d2) ? 4 : 1);
                }
            }
            return sum;
        };
        const aim = () => {
            let best = null, score = Infinity;
            for (const e of enemies) {
                if (e.hp <= 0 || e.inCoronation || !e.type || e.type.startsWith('enemy_bullet') || e.type === 'abyssal_chain' || e.type === 'veilshroud_echo' || e.y > player.y - 20) continue;
                const d = Math.hypot(e.x - player.x, (player.y - e.y) * 0.5) - (e.size > 90 ? P.bossBias : 0);
                if (d < score) { score = d; best = e; }
            }
            return best ? best.x : null;
        };
        const pilot = () => {
            if (gameState !== 'playing' || gamePaused) return;
            const frames = lastTick ? Math.max(1, Math.min(12, (now - lastTick) / 16.667)) : 1; lastTick = now;
            const lost = Math.max(0, baseLives - lives), margin = P.margin + lost * P.marginPerLoss;
            if (now - skillsAt >= 150) {
                skillsAt = now;
                const foes = enemies.filter(e => !e.type.startsWith('enemy_bullet') && e.type !== 'abyssal_chain' && e.type !== 'veilshroud_echo' && !e.inCoronation).length;
                activateSkillA(); activateSkillS();
                if (foes >= Math.round(P.minForD)) activateSkillD();
                if (foes >= Math.round(P.minForF)) activateSkillF();
                activateSkillG();
                if ((window._tidalSurgeReady || window._leoFateReady || window._muiReady || window._thinReady || window._capricornReady) && !player._silenced) _releaseReadySpaceSigil();
            }
            const step = player.speed * (window._phoneMoveMult || 1);
            if (releaseShiftAt === 0) {
                const threats = _autoplayScanThreats(frames), minX = player.width / 2, maxX = canvas.width - player.width / 2;
                const aimX = aim(), reach = step * AUTOPLAY_HORIZON * 0.75, lo = Math.max(minX, player.x - reach), hi = Math.min(maxX, player.x + reach);
                let goal = player.x, best = Infinity, bestDanger = Infinity;
                for (let i = 0; i < AUTOPLAY_CANDIDATES; i++) {
                    const cx = i === 0 ? player.x : lo + (hi - lo) * ((i - 1) / (AUTOPLAY_CANDIDATES - 2));
                    const d = danger(threats, cx, step, margin);
                    const cost = d * P.dangerW + (aimX === null ? 0 : Math.min(Math.abs(cx - aimX), 500) * P.aimW) + Math.abs(cx - player.x) * P.travelW
                        + Math.abs(cx - canvas.width / 2) * P.centerW + (goalPrev !== null && Math.abs(cx - goalPrev) < 30 ? -0.05 : 0);
                    if (cost < best) { best = cost; bestDanger = d; goal = cx; }
                }
                goalPrev = goal;
                const dir = Math.abs(goal - player.x) > step * 0.9 ? (goal > player.x ? 1 : -1) : 0;
                keys.left = dir < 0; keys.right = dir > 0;
                if (bestDanger > P.shiftAt && !skillShiftActive && now - lastSkillShift >= skillShiftCooldown && !player._silenced) {
                    const critical = bestDanger > P.teleportAt || lives <= 3;
                    keys.left = false; keys.right = false; skillShiftActive = true; window._shiftActive = true; skillShiftChargeStart = now;
                    shiftMode = critical ? 'teleport' : 'clear'; releaseShiftAt = now + (critical ? 2900 : 1800);
                }
            } else if (now >= releaseShiftAt) {
                releaseShiftAt = 0;
                if (skillShiftActive) {
                    if (shiftMode === 'teleport') {
                        const threats = _autoplayScanThreats(frames), far = canvas.width / 2, keep = player.x;
                        const l = Math.max(player.width / 2, keep - far), r = Math.min(canvas.width - player.width / 2, keep + far);
                        player.x = l; const dl = danger(threats, l, step, 40); player.x = r; const dr = danger(threats, r, step, 40); player.x = keep;
                        executeShiftTeleport(dl <= dr ? 'left' : 'right');
                    } else cancelSkillShift();
                }
            }
        };

        if (live) {
            // the game runs its own loop here. this only steers, grants the sigil plan and restarts after a loss
            const box = document.body.appendChild(document.createElement('div'));
            box.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:rgba(0,0,0,.72);color:#fff;font:600 14px system-ui,sans-serif;padding:6px 14px;border-radius:8px;white-space:nowrap';
            let have = [], last = 0, gen = 0, deadAt = 0;
            const load = async () => { try { const p = await (await fetch('misc/rl-bot/policy.json?' + Date.now())).json(); p.names.forEach((n, i) => { P[n] = p.theta[i]; }); gen = p.log.length; } catch (e) {} };
            const reset = () => { window._sigilPool = []; window._sigilPicker = null; window._playerSigils = []; _wavePhase = 'rest'; _waveRestTimer = 0; have = []; releaseShiftAt = 0; lastTick = 0; goalPrev = null; skillsAt = 0; };
            await load();
            if (speed > 1) debugSetSpeed(speed);
            const frame = () => {
                now = performance.now();
                if (window._sigilPicker) window._sigilPicker = null;
                for (const step of plan) if (!have.includes(step.sigil) && (step.afterWave === 0 || _waveNumber > step.afterWave)) { _grantSigilOnly(step.sigil); have.push(step.sigil); }
                if (lives <= 0) {
                    deadAt = deadAt || now;
                    if (now - deadAt > 6000) { deadAt = 0; load().then(() => { startGame(); reset(); }); deadAt = now + 1e9; }
                } else { deadAt = 0; if (now - last >= 100 / (speed || 1)) { pilot(); last = now; } }
                box.textContent = 'Bot tự lái, bản train thế hệ ' + gen + ' | màn ' + _waveNumber + ' | mạng ' + lives + ' | ' + have.join(' + ') + (speed > 1 ? ' | x' + speed : '');
                requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
            return { started: true };
        }
        const granted = [], marks = [];
        let dragonDeaths = 0, dragonPhase = 'off', nextTick = now, wave = 0, frames = 0, livesLost = 0, prevLives = null, over = false, kills0 = 0;
        const t0 = now, wall = Date.now();
        while (now - t0 < maxSec * 1000) {
            now += 1000 / 60; frames++;
            for (let i = 0; i < q.length;) { if (q[i].at <= now) { const j = q.splice(i, 1)[0]; try { j.f(...j.a); } catch (e) {} } else i++; }
            // the sigil plan replaces whatever the picker offers
            if (window._sigilPicker) window._sigilPicker = null;
            for (const step of plan) if (!granted.includes(step.sigil) && (step.afterWave === 0 || _waveNumber > step.afterWave)) { _grantSigilOnly(step.sigil); granted.push(step.sigil); }
            if (gameState !== 'playing') { if (lives <= 0 || /over|dead|end/i.test(gameState)) { over = true; break; } gameState = 'playing'; }
            if (now >= nextTick) { pilot(); nextTick = now + 100; }
            update(1000 / 60);
            const ph = window._thinView ? window._thinView.phase : 'off';
            if (ph === 'nova' && dragonPhase !== 'nova') dragonDeaths++;
            dragonPhase = ph;
            if (prevLives !== null && lives < prevLives) livesLost += prevLives - lives;
            prevLives = lives;
            if (_waveNumber !== wave) { wave = _waveNumber; marks.push([wave, Math.round((now - t0) / 1000), lives]); console.log('WAVE ' + JSON.stringify([wave, Math.round((now - t0) / 1000), lives, dragonDeaths])); }
            if (lives <= 0) { over = true; break; }
        }
        return { dragonDeaths, wave, sec: Math.round((now - t0) / 1000), lives, livesLost, over, granted, marks, state: gameState, kills: window._matchStats.killsTotal, wall: Math.round((Date.now() - wall) / 1000) };
    })();
}

async function run(url, job) {
    let handle;
    try {
        handle = await launch(url);
        let timer;
        const limit = new Promise((_, no) => { timer = setTimeout(() => no(new Error('wall time limit')), (job.wallSec || 600) * 1000); });
        const r = await Promise.race([handle.page.evaluate(episode, { names: PARAMS.map(p => p[0]), plan: PLAN, ...job }), limit]).finally(() => clearTimeout(timer));
        if (handle.errs.length) r.errs = [...new Set(handle.errs)].slice(0, 3);
        return r;
    } catch (e) {
        const last = handle && handle.marks[handle.marks.length - 1];
        return { fail: String(e.message).slice(0, 200), wave: last ? last[0] : 0, sec: last ? last[1] : 0, lives: last ? last[2] : 0, dragonDeaths: last ? last[3] : 0, livesLost: 0, kills: 0 };
    }
    finally { if (handle) await handle.browser.close().catch(() => {}); }
}

async function runAll(url, jobs, parallel, onDone) {
    const out = new Array(jobs.length); let next = 0;
    await Promise.all(Array.from({ length: parallel }, async () => {
        while (next < jobs.length) { const i = next++; out[i] = await run(url, jobs[i]); if (onDone) onDone(i, out[i]); }
    }));
    return out;
}

module.exports = { PARAMS, BASE, PLAN, episode, run, runAll, startServer: () => startServer(root) };

if (require.main === module) (async () => {
    const srv = await module.exports.startServer();
    const r = await run(srv.url, { theta: BASE, seed: 7, maxSec: Number(process.argv[2] || 120) });
    console.log(JSON.stringify(r));
    await srv.close(); process.exit(0);
})();
