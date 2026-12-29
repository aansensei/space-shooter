// What each training variant rewards. r = result of one game: wave, sec, lives, livesLost, kills, dragonDeaths, over
// startLives below the game's own makes a careless pilot die inside the time cap, so scores keep separating
const env = require('./env.cjs');
const VARIANTS = {
    // stays alive: every lost life and every defeat costs points
    song: { startLives: 4, maxSec: 900, plan: [], score: r => r.sec + r.wave * 60 + r.lives * 20 - r.livesLost * 45 - (r.over ? 300 : 0) },
    // clears fast: waves reached and kills inside a fixed time
    nhanh: { startLives: 6, maxSec: 900, plan: [], score: r => r.wave * 150 + r.kills + r.sec * 0.2 - r.livesLost * 20 },
    // both at once, over a longer game
    lai: { startLives: 5, maxSec: 1200, plan: [], score: r => r.sec + r.wave * 90 + r.kills * 0.5 + r.lives * 10 - r.livesLost * 30 - (r.over ? 200 : 0) },
    // learns beside the sigil plan, where keeping the dragon alive matters too
    rong: { startLives: 5, maxSec: 1800, plan: env.PLAN, score: r => r.wave * 150 + r.sec * 0.1 - r.livesLost * 40 - r.dragonDeaths * 30 }
};
// one common measure for comparing variants, played without sigils
const YARDSTICK = { startLives: 4, maxSec: 1500, plan: [], score: r => r.wave * 100 + r.sec * 0.2 + r.kills * 0.2 - r.livesLost * 20 };
// a game that stopped on an error or the wall clock carries partial numbers, so it is left out of the average
const average = (runs, score) => {
    const whole = runs.filter(r => !r.fail);
    return whole.length ? whole.reduce((t, r) => t + score(r), 0) / whole.length : -1e9;
};
module.exports = { VARIANTS, YARDSTICK, average };
