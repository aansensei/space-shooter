// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// render/skill-buttons.js — extracted from render.js (on-screen skill button UI).
// drawSkillButton (singular) is confirmed dead code (no caller) — kept as-is,
// not deleted, per repo convention of not removing unrelated dead code.

function drawSkillButton(x, y, key, color, cooldown, lastActivation, activeCondition, chargePercent = -1, r = btnRadius) {
    ctx.save();
    const now = performance.now();
    let isReady = false, remaining = 0;
    const fontSize = Math.max(10, Math.floor(r * 0.75));
    const cdFontSize = Math.max(9, Math.floor(r * 0.65));

    if (chargePercent !== -1) {
        isReady = chargePercent >= 100;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = isReady ? color : '#333'; ctx.fill();

        if (chargePercent > 0 && chargePercent < 100) {
            ctx.save();
            ctx.beginPath(); ctx.moveTo(x, y);
            ctx.arc(x, y, r, Math.PI / 2, Math.PI / 2 + (2 * Math.PI * (chargePercent / 100)), false);
            ctx.closePath();
            const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
            grad.addColorStop(0, 'white'); grad.addColorStop(1, color);
            ctx.fillStyle = grad; ctx.globalAlpha = 0.7; ctx.fill();
            ctx.restore();
        }

        ctx.strokeStyle = isReady ? 'white' : '#666'; ctx.lineWidth = 2; ctx.stroke();

        if (isReady) {
            ctx.save();
            if (!_mobPerf) ctx.shadowColor = 'white'; if (!_mobPerf) ctx.shadowBlur = 16;
            ctx.strokeStyle = color; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(x, y, r + 4 + Math.sin(now / 150) * 2, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }

        ctx.fillStyle = 'white'; ctx.font = `bold ${fontSize}px Arial`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(key, x, y);
        if (!isReady) { ctx.font = `bold ${cdFontSize}px Arial`; ctx.fillText(Math.floor(chargePercent) + '%', x, y + 1); }

    } else {
        remaining = Math.max(0, (cooldown - (now - lastActivation)) / 1e3);
        isReady = remaining <= 0 && !activeCondition;

        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = isReady ? color : '#333'; ctx.fill();
        ctx.strokeStyle = isReady ? 'white' : '#666'; ctx.lineWidth = 2; ctx.stroke();

        if (remaining > 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.beginPath(); ctx.moveTo(x, y);
            ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - remaining * 1e3 / cooldown));
            ctx.closePath(); ctx.fill();
        }

        ctx.fillStyle = 'white'; ctx.font = `bold ${fontSize}px Arial`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(key, x, y);
        if (remaining > 0) { ctx.font = `bold ${cdFontSize}px Arial`; ctx.fillText(Math.ceil(remaining), x, y + 1); }
    }
    // Silence overlay: red X when player is silenced
    if (typeof player !== 'undefined' && player._silenced) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,30,30,0.9)';
        ctx.lineWidth = Math.max(2, r * 0.25);
        ctx.lineCap = 'round';
        const d = r * 0.65;
        ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

const _skillButtonRgb = Object.create(null);
function drawSkillButtons() {
    if (window._runGameMode === 'showdown') return;
    if (window._hudHidden) return;
    if (window._tutHudAllHidden && window._tutHudAllHidden()) return;
    const now = performance.now();
    const skillAReady = (now - lastSkillA >= _skillACooldown()) && skillAOrbs.length < maxSkillAOrbs;

    const pW = 124, pH = 22;
    const rowGap = 4, padX = 6, padY = 6, marginL = 4, marginB = 14;
    const divH = 1, divGap = 4;
    const panelH = padY * 2 + 6 * pH + 5 * rowGap + divGap * 2 + divH + pH;
    const panelW = padX * 2 + pW;
    const panelX = marginL, panelY = canvas.height - marginB - panelH;
    const pillX = panelX + padX;

    function _hexRgb(hex) {
        if (_skillButtonRgb[hex]) return _skillButtonRgb[hex];
        const n = parseInt(hex.replace('#', ''), 16);
        return (_skillButtonRgb[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
    }

    ctx.save();
    ctx.fillStyle = 'rgba(0,6,18,0.50)';
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(panelX, panelY, panelW, panelH, 6); ctx.fill(); }
    else ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.restore();

    if (!_mobPerf) {
        ctx.save();
        ctx.strokeStyle = 'rgba(60,120,255,0.55)';
        ctx.lineWidth = 1.5; ctx.lineCap = 'square';
        const arm = 7, ins = 2;
        const br = (x1, y1, x2, y2, x3, y3) => { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.lineTo(x3,y3); ctx.stroke(); };
        br(panelX+ins+arm, panelY+ins, panelX+ins, panelY+ins, panelX+ins, panelY+ins+arm);
        br(panelX+panelW-ins-arm, panelY+ins, panelX+panelW-ins, panelY+ins, panelX+panelW-ins, panelY+ins+arm);
        br(panelX+ins+arm, panelY+panelH-ins, panelX+ins, panelY+panelH-ins, panelX+ins, panelY+panelH-ins-arm);
        br(panelX+panelW-ins-arm, panelY+panelH-ins, panelX+panelW-ins, panelY+panelH-ins, panelX+panelW-ins, panelY+panelH-ins-arm);
        ctx.restore();
    }

    function rowY(idx) { return panelY + padY + idx * (pH + rowGap); }

    function _pill(py, keyLabel, color, opts) {
        if (window._tutHudHidden && window._tutHudHidden(keyLabel)) return;
        const { cd = -1, lastAct = 0, active = false, charge = -1, activeLabel = 'ACTIVE' } = opts;
        let isReady = false, remaining = 0;
        if (charge !== -1) {
            isReady = charge >= 100;
        } else if (cd >= 0) {
            remaining = Math.max(0, (cd - (now - lastAct)) / 1000);
            isReady = remaining <= 0 && !active;
        }
        const [cr, cg, cb] = _hexRgb(color);
        const blink = isReady ? (0.5 + 0.5 * Math.sin(now / 200)) : 0;
        ctx.save();

        if (isReady) {
            ctx.fillStyle = color;
            ctx.globalAlpha = blink * 0.22;
            ctx.fillRect(pillX, py, pW, pH);
        } else if (active) {
            const pulse = 0.5 + 0.5 * Math.sin(now / 280);
            ctx.fillStyle = `rgba(${cr},${cg},${cb},${(0.07 + 0.04 * pulse).toFixed(3)})`;
            ctx.fillRect(pillX, py, pW, pH);
        }

        ctx.fillStyle = color;
        if (isReady) {
            ctx.globalAlpha = 0.35 + 0.65 * blink;
            if (!_mobPerf) { ctx.shadowColor = color; ctx.shadowBlur = 4 + 8 * blink; }
        } else if (active) {
            ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now / 280);
            if (!_mobPerf) { ctx.shadowColor = color; ctx.shadowBlur = 5; }
        } else {
            ctx.globalAlpha = 0.28;
        }
        ctx.fillRect(pillX, py, 3, pH);
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;

        let progFrac = 0;
        if (!isReady && cd >= 0 && !active) {
            progFrac = Math.min(1, (cd - remaining * 1000) / cd);
        } else if (charge !== -1 && !isReady) {
            progFrac = Math.min(1, charge / 100);
        }
        if (isReady) {
            ctx.fillStyle = color; ctx.globalAlpha = 0.35 + 0.45 * blink;
            if (!_mobPerf) { ctx.shadowColor = color; ctx.shadowBlur = 4 * blink; }
            ctx.fillRect(pillX + 3, py + pH - 2, pW - 3, 2);
            ctx.shadowBlur = 0; ctx.globalAlpha = 1;
        } else if (progFrac > 0) {
            ctx.fillStyle = color; ctx.globalAlpha = 0.45;
            ctx.fillRect(pillX + 3, py + pH - 2, (pW - 3) * progFrac, 2);
            ctx.globalAlpha = 1;
        }

        ctx.fillStyle = `rgba(${cr},${cg},${cb},0.25)`;
        ctx.fillRect(pillX + 40, py + 4, 1, pH - 8);

        ctx.font = `bold 9px "Courier New", Consolas, monospace`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.globalAlpha = isReady ? (0.5 + 0.5 * blink) : (active ? 0.85 : 0.55);
        if (isReady && !_mobPerf) { ctx.shadowColor = color; ctx.shadowBlur = 4 * blink; }
        ctx.fillText(keyLabel, pillX + 5, py + pH / 2);
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;

        ctx.font = `9px "Courier New", Consolas, monospace`;
        ctx.textAlign = 'right';
        let stateText = '';
        if (isReady) stateText = 'READY';
        else if (active) stateText = activeLabel;
        else if (charge !== -1) stateText = Math.floor(charge) + '%';
        else if (remaining > 0) stateText = remaining.toFixed(1) + 's';
        if (stateText) {
            const dr = Math.min(255, cr + 70), dg = Math.min(255, cg + 70), db = Math.min(255, cb + 70);
            ctx.fillStyle = (isReady || active) ? '#fff' : `rgba(${dr},${dg},${db},0.75)`;
            if (isReady) {
                ctx.globalAlpha = 0.5 + 0.5 * blink;
                if (!_mobPerf) { ctx.shadowColor = color; ctx.shadowBlur = 8 * blink; }
            } else {
                ctx.globalAlpha = active ? 0.90 : 0.60;
                if (active && !_mobPerf) { ctx.shadowColor = color; ctx.shadowBlur = 6; }
            }
            ctx.fillText(stateText, pillX + pW - 5, py + pH / 2);
            ctx.shadowBlur = 0; ctx.globalAlpha = 1;
        }

        if (typeof player !== 'undefined' && player._silenced) {
            ctx.strokeStyle = 'rgba(255,30,30,0.85)';
            ctx.lineWidth = 1.5; ctx.lineCap = 'round';
            const cx = pillX + pW / 2, cy = py + pH / 2, d = 4;
            ctx.beginPath(); ctx.moveTo(cx-d,cy-d); ctx.lineTo(cx+d,cy+d); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cx+d,cy-d); ctx.lineTo(cx-d,cy+d); ctx.stroke();
        }

        const glowEnd = window._cdGlowEnd[opts.slot] || 0;
        if (now < glowEnd) {
            const fade = (glowEnd - now) / 450;
            ctx.strokeStyle = color;
            if ((window._gfxLevel || 0) < 2) {
                ctx.globalAlpha = 0.22 * fade; ctx.lineWidth = 5;
                ctx.strokeRect(pillX, py, pW, pH);
            }
            ctx.globalAlpha = 0.9 * fade; ctx.lineWidth = 2;
            ctx.strokeRect(pillX, py, pW, pH);
        }

        ctx.restore();
    }

    // Gradient wash laid over a pill when a sigil's own bonus action is
    // ready to fire, separate from that skill's normal cooldown/charge
    // state shown by _pill itself - Cancer's banked Riptide Surge (SPC row)
    // and Great Sage's banked stolen gem (F row) both bypass their button's
    // usual cooldown, so this is the only visual cue either one gets.
    // `stops` is a list of [offset, color] pairs for the fill gradient. On
    // top of the wash, a white ring contracts inward from outside the pill
    // onto its edge on a repeating cycle, drawing the eye to it the moment
    // it turns ready instead of just sitting there as a static tint.
    function _pillReadyWash(py, stops) {
        ctx.save();
        const pulse = 0.5 + 0.5 * Math.sin(now / 220);
        const g = ctx.createLinearGradient(pillX, 0, pillX + pW, 0);
        stops.forEach(([off, c]) => g.addColorStop(off, c));
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.42 + 0.26 * pulse;
        ctx.fillRect(pillX, py, pW, pH);
        ctx.restore();

        ctx.save();
        const cyc = 900;
        const t = (now % cyc) / cyc;
        const outset = 16 * (1 - t);
        const ringAlpha = t < 0.7 ? 1 : (1 - (t - 0.7) / 0.3);
        ctx.strokeStyle = `rgba(255,255,255,${0.85 * ringAlpha})`;
        ctx.lineWidth = 2;
        if (!_mobPerf) { ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 6; }
        if (ctx.roundRect) {
            ctx.beginPath();
            ctx.roundRect(pillX - outset, py - outset, pW + outset * 2, pH + outset * 2, 6 + outset * 0.3);
            ctx.stroke();
        } else {
            ctx.strokeRect(pillX - outset, py - outset, pW + outset * 2, pH + outset * 2);
        }
        ctx.restore();
    }

    _pill(rowY(0), skillShiftActive ? '‖ SH' : 'SH', '#A855F7', {
        slot: 'SH',
        cd: skillShiftCooldown, lastAct: lastSkillShift,
        active: skillShiftActive, activeLabel: 'SHIFT',
    });

    // A, D and F each hold one union art while the ship is fused
    const _sagWash = _sagArts.genesis
        ? [[0, 'rgba(0,40,25,1)'], [0.5, 'rgba(0,200,130,1)'], [1, 'rgba(220,255,240,1)']]
        : [[0, 'rgba(40,24,0,1)'], [0.5, 'rgba(239,159,39,1)'], [1, 'rgba(255,244,214,1)']];
    const _aCdDone = now - lastSkillA >= _skillACooldown();
    _pill(rowY(1), 'A', '#3B82F6', {
        slot: 'A',
        cd: _skillACooldown(), lastAct: lastSkillA,
        active: _aCdDone && skillAOrbs.length >= maxSkillAOrbs,
        activeLabel: 'MAX',
    });
    // Blood Arrow (Libra): 1+ stacks banked, released on the next Skill A
    // press that lands with a target on screen - same wash treatment as
    // Great Sage's stolen gem below, just on the A row instead of F. Deep
    // red into a white-hot core (no orange/gold) so it doesn't read as the
    // same effect as Great Sage's own red-to-gold wash.
    if ((window._bloodArrowStacks || 0) > 0) _pillReadyWash(rowY(1), [
        [0, 'rgba(80,0,0,1)'], [0.55, 'rgba(200,0,0,1)'], [1, 'rgba(255,255,255,1)'],
    ]);
    if (_sagArtReady('A')) _pillReadyWash(rowY(1), _sagWash);

    const _photo = spirits.find(s2 => s2.isPhotokrystos && !s2._done);
    const _normalSpirit = spirits.find(s2 => !s2.isPhotokrystos && !s2.isFinishing);
    const _anySpiritAlive = spirits.length > 0;
    if (window._sagUnionView.phase !== 'off') {
        const _su = window._sagUnionView, _suReady = _su.phase === 'ready';
        _pill(rowY(2), 'S', _suReady ? '#ffd98a' : '#EF9F27', {
            slot: 'S', active: !_suReady, activeLabel: _sagArts.genesis ? 'GENESIS' : 'UNION',
        });
        if (_sagCanAscend()) _pillReadyWash(rowY(2), [
            [0, 'rgba(0,40,25,1)'], [0.5, 'rgba(0,200,130,1)'], [1, 'rgba(220,255,240,1)'],
        ]);
        if (_suReady) _pillReadyWash(rowY(2), [
            [0, 'rgba(40,24,0,1)'], [0.5, 'rgba(239,159,39,1)'], [1, 'rgba(255,244,214,1)'],
        ]);
    } else if (_photo) {
        const _combatAge = _photo._combatStartTime ? (gameElapsedTime - _photo._combatStartTime) : 0;
        const _photoRemain = Math.max(0, 40000 - _combatAge);
        _pill(rowY(2), 'S', '#10B981', {
            slot: 'S',
            cd: 40000, lastAct: now - (40000 - _photoRemain), active: true, activeLabel: 'BTM ' + (_photoRemain / 1000).toFixed(0) + 's',
        });
    } else if (_normalSpirit) {
        const _sReady = primevalEnergy >= 100;
        _pill(rowY(2), 'S', _sReady ? '#00ff88' : '#22C55E', {
            slot: 'S',
            charge: Math.min(100, primevalEnergy), active: false,
        });
        // Primeval Creation ready (press S again to summon Phōtokrystos) -
        // same ready-wash treatment as Blood Arrow/Great Sage's gem above.
        if (_sReady) _pillReadyWash(rowY(2), [
            [0, 'rgba(0,40,25,1)'], [0.5, 'rgba(0,200,130,1)'], [1, 'rgba(220,255,240,1)'],
        ]);
    } else {
        _pill(rowY(2), 'S', '#22C55E', {
            slot: 'S',
            cd: skillSCooldown, lastAct: lastSkillS, active: _anySpiritAlive,
        });
    }
    // Umbral Serpent's array can be opened with S while a spirit is out.
    if (_anySpiritAlive && !(_normalSpirit && primevalEnergy >= 100) && _tyArrayReady()) _pillReadyWash(rowY(2), [
        [0, 'rgba(20,6,40,1)'], [0.5, 'rgba(155,92,255,1)'], [1, 'rgba(240,225,255,1)'],
    ]);

    {
        let _dOpts;
        if (skillDCharging) {
            const _dc = Math.min(100, (now - skillDChargeStartTime) / skillDChargeTime * 100);
            _dOpts = { slot: 'D', charge: _dc, active: false };
        } else {
            const _dCdDone = now - lastSkillD >= skillDCooldown;
            _dOpts = { slot: 'D', cd: skillDCooldown, lastAct: lastSkillD, active: !_dCdDone && !!deathStar, activeLabel: 'D-STAR' };
        }
        _pill(rowY(3), 'D', '#9333EA', _dOpts);
    }
    if (_sagArtReady('D')) _pillReadyWash(rowY(3), _sagWash);

    _pill(rowY(4), 'F', '#EF4444', {
        slot: 'F',
        cd: skillFCooldown, lastAct: lastSkillF, active: skillFState !== 'ready', activeLabel: 'ACTIVE',
    });
    if (_greatSageGems.length > 0) _pillReadyWash(rowY(4), [
        [0, 'rgba(150,10,10,1)'], [0.45, 'rgba(255,60,20,1)'], [0.75, 'rgba(255,140,20,1)'], [1, 'rgba(255,215,60,1)'],
    ]);
    if (_sagArtReady('F')) _pillReadyWash(rowY(4), _sagWash);

    {
        const _gRemSec = skillGActive ? Math.max(0, (skillGEndTime - gameElapsedTime) / 1000) : 0;
        _pill(rowY(5), 'G', '#22D3EE', {
            charge: skillGCharge, active: skillGActive,
            activeLabel: _gRemSec > 0 ? 'TSL ' + _gRemSec.toFixed(0) + 's' : 'TESLA',
        });
    }

    if (window._adaptiveCounterState) {
        const state = window._adaptiveCounterState;
        ctx.save();
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < TD_ADAPT_SKILLS.length; i++) {
            const skill = TD_ADAPT_SKILLS[i];
            const resistance = state.resistance[skill];
            const resisted = state.last === skill && resistance > 0;
            ctx.fillStyle = resisted ? '#ff6978' : '#3ddc97';
            const tag = resisted ? '-' + Math.round(resistance * 100) + '%' : '+' + Math.round((TD_ADAPT_FRESH - 1) * 100) + '%';
            ctx.fillText(tag, pillX + pW + 5, rowY(i + 1) + pH / 2);
        }
        ctx.restore();
    }

    const divY = panelY + padY + 6 * (pH + rowGap) - rowGap + divGap;
    ctx.save();
    ctx.fillStyle = 'rgba(60,120,255,0.18)';
    ctx.fillRect(pillX + 4, divY, pW - 8, divH);
    ctx.restore();

    const _spaceY = divY + divH + divGap;
    let _spaceOpts;
    if (laserActive) {
        const _laserRem = Math.max(0, laserDuration - (now - laserStartTime));
        _spaceOpts = { active: true, activeLabel: (_laserRem / 1000).toFixed(1) + 's' };
    } else if (charging) {
        const _chargeRatio = Math.min(100, (now - chargeStartTime) / overloadChargeTime * 100);
        _spaceOpts = { charge: _chargeRatio, active: false };
    } else {
        const _spcRem = Math.max(0, (laserCooldownEnd - now) / 1000);
        const _spcReady = _spcRem <= 0;
        _spaceOpts = _spcReady
            ? { cd: laserCooldownDuration, lastAct: now - laserCooldownDuration, active: false }
            : { cd: laserCooldownDuration, lastAct: now - (laserCooldownDuration - _spcRem * 1000), active: false };
    }
    _spaceOpts.slot = 'SPC';
    _pill(_spaceY, 'SPC', '#3B82F6', _spaceOpts);
    if (window._tidalSurgeReady) _pillReadyWash(_spaceY, [
        [0, 'rgba(3,50,80,1)'], [0.35, 'rgba(0,140,180,1)'], [0.65, 'rgba(0,220,235,1)'], [0.85, 'rgba(94,234,212,1)'], [1, 'rgba(220,255,250,1)'],
    ]);
    else if (window._leoFateReady) _pillReadyWash(_spaceY, [
        [0, '#471c13'], [0.35, '#bc5f17'], [0.65, '#ef9f27'], [0.85, '#ffd27a'], [1, '#fff2ce'],
    ]);
    else if (window._muiReady) {
        _pillReadyWash(_spaceY, [
            [0, '#0B3B3A'], [0.35, '#136f63'], [0.65, '#3DDBB0'], [0.85, '#8ff0d2'], [1, '#EAF7F2'],
        ]);
        if (typeof _muiDrawSpcReadyAura === 'function') {
            _muiDrawSpcReadyAura(pillX, _spaceY, pW, pH, now);
        }
    }
    else if (window._thinReady) {
        _pillReadyWash(_spaceY, [[0,'#16256c'],[.35,'#2F6BFF'],[.6,'#8B5CF6'],[.9,'#E11D48'],[1,'#fdf0ff']]);
        if (typeof _thinQiButtonFx === 'function') _thinQiButtonFx(ctx,pillX,_spaceY,pW,pH);
    }
    else if (window._capricornReady) _pillReadyWash(_spaceY, [
        [0, '#0b0d14'], [0.35, '#2f3b44'], [0.65, '#6f7f78'], [0.85, '#b9c2cc'], [1, '#e8edf2'],
    ]);

}

//  VEILSHROUD RENDER

