// performance.now() is my game clock. It stands still while a run is held (pause, hidden tab, sigil pick,
// Kanade's cutscene), so cooldowns, buffs, charges and attack timers of both sides stop together.
// _uiNow() only stops for a pause or a hidden tab, so screens drawn over a held battle keep animating.
// _realNow() is the browser's own clock, for anything compared with requestAnimationFrame timestamps.
(function () {
    const realNow = performance.now.bind(performance);

    function makeClock() {
        let lost = 0, heldAt = null;
        return {
            now: () => (heldAt === null ? realNow() : heldAt) - lost,
            hold(held) {
                if (held) {
                    if (heldAt === null) heldAt = realNow();
                } else if (heldAt !== null) {
                    lost += realNow() - heldAt;
                    heldAt = null;
                }
            }
        };
    }

    const game = makeClock(), ui = makeClock();
    window._realNow = realNow;
    window._uiNow = ui.now;
    let drawOffset = 0;
    performance.now = () => game.now() + drawOffset;

    // For a figure that has to keep moving over a held battle: it is drawn with the game clock shifted by ms.
    window._drawWithClockOffset = function (ms, draw) {
        drawOffset = ms;
        try { draw(); } finally { drawOffset = 0; }
    };

    window._syncGameClock = function () {
        const playing = typeof gameState !== 'undefined' && gameState === 'playing';
        const paused = playing && (gamePaused || document.hidden);
        ui.hold(paused);
        game.hold(paused || (playing && !!(window._sigilPicker || window._kanadeCutscene || window._zenithActive)));
    };

    // No frames run in a hidden tab, so the hold has to start from the event itself.
    document.addEventListener('visibilitychange', () => window._syncGameClock());
})();
