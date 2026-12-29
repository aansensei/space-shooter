// Loads encounter art through two foreground slots and keeps cold images out of the first load.
(function () {
    'use strict';
    const manifest = [
    "assets/images/game/effects/aquarius-amphora.webp",
    "assets/images/game/effects/aquarius-astrolabe.webp",
    "assets/images/game/effects/aquarius-nebula.webp",
    "assets/images/game/effects/photokrystos-boomerang.webp",
    "assets/images/game/effects/rift-blood-garden.webp",
    "assets/images/game/effects/rift-void.webp",
    "assets/images/game/effects/sentinel-shell.webp",
    "assets/images/game/effects/skill-g-crest.webp",
    "assets/images/game/effects/sol-arrow-primary.webp",
    "assets/images/game/effects/sol-arrow-secondary.webp",
    "assets/images/game/effects/starport-vista.webp",
    "assets/images/game/enemies/ammit/ammit-pyramid.webp",
    "assets/images/game/enemies/ammit/sprites/0-aura-0.webp",
    "assets/images/game/enemies/ammit/sprites/0-aura-1.webp",
    "assets/images/game/enemies/ammit/sprites/0-aura-2.webp",
    "assets/images/game/enemies/ammit/sprites/0-body-0.webp",
    "assets/images/game/enemies/ammit/sprites/0-body-1.webp",
    "assets/images/game/enemies/ammit/sprites/0-body-2.webp",
    "assets/images/game/enemies/ammit/sprites/0-chain.webp",
    "assets/images/game/enemies/ammit/sprites/0-dust.webp",
    "assets/images/game/enemies/ammit/sprites/0-feather.webp",
    "assets/images/game/enemies/ammit/sprites/0-glow.webp",
    "assets/images/game/enemies/ammit/sprites/0-head.webp",
    "assets/images/game/enemies/ammit/sprites/0-heart.webp",
    "assets/images/game/enemies/ammit/sprites/0-iris-0.webp",
    "assets/images/game/enemies/ammit/sprites/0-iris-1.webp",
    "assets/images/game/enemies/ammit/sprites/0-jaw.webp",
    "assets/images/game/enemies/ammit/sprites/0-jawLower.webp",
    "assets/images/game/enemies/ammit/sprites/0-jawUpper.webp",
    "assets/images/game/enemies/ammit/sprites/0-linen-0.webp",
    "assets/images/game/enemies/ammit/sprites/0-linen-1.webp",
    "assets/images/game/enemies/ammit/sprites/0-linen-2.webp",
    "assets/images/game/enemies/ammit/sprites/0-linen-3.webp",
    "assets/images/game/enemies/ammit/sprites/0-linen-4.webp",
    "assets/images/game/enemies/ammit/sprites/0-linen-5.webp",
    "assets/images/game/enemies/ammit/sprites/0-linen-6.webp",
    "assets/images/game/enemies/ammit/sprites/0-mane-0.webp",
    "assets/images/game/enemies/ammit/sprites/0-mane-1.webp",
    "assets/images/game/enemies/ammit/sprites/0-nova.webp",
    "assets/images/game/enemies/ammit/sprites/0-paw.webp",
    "assets/images/game/enemies/ammit/sprites/0-sandPit.webp",
    "assets/images/game/enemies/ammit/sprites/0-scaleBeam.webp",
    "assets/images/game/enemies/ammit/sprites/0-scalePan.webp",
    "assets/images/game/enemies/ammit/sprites/0-scalePillar.webp",
    "assets/images/game/enemies/ammit/sprites/0-scarab.webp",
    "assets/images/game/enemies/ammit/sprites/0-torso-0.webp",
    "assets/images/game/enemies/ammit/sprites/0-torso-1.webp",
    "assets/images/game/enemies/ammit/sprites/0-torso-2.webp",
    "assets/images/game/enemies/ammit/sprites/1-aura-0.webp",
    "assets/images/game/enemies/ammit/sprites/1-aura-1.webp",
    "assets/images/game/enemies/ammit/sprites/1-aura-2.webp",
    "assets/images/game/enemies/ammit/sprites/1-body-0.webp",
    "assets/images/game/enemies/ammit/sprites/1-body-1.webp",
    "assets/images/game/enemies/ammit/sprites/1-body-2.webp",
    "assets/images/game/enemies/ammit/sprites/1-chain.webp",
    "assets/images/game/enemies/ammit/sprites/1-dust.webp",
    "assets/images/game/enemies/ammit/sprites/1-feather.webp",
    "assets/images/game/enemies/ammit/sprites/1-glow.webp",
    "assets/images/game/enemies/ammit/sprites/1-head.webp",
    "assets/images/game/enemies/ammit/sprites/1-heart.webp",
    "assets/images/game/enemies/ammit/sprites/1-iris-0.webp",
    "assets/images/game/enemies/ammit/sprites/1-iris-1.webp",
    "assets/images/game/enemies/ammit/sprites/1-jaw.webp",
    "assets/images/game/enemies/ammit/sprites/1-jawLower.webp",
    "assets/images/game/enemies/ammit/sprites/1-jawUpper.webp",
    "assets/images/game/enemies/ammit/sprites/1-linen-0.webp",
    "assets/images/game/enemies/ammit/sprites/1-linen-1.webp",
    "assets/images/game/enemies/ammit/sprites/1-linen-2.webp",
    "assets/images/game/enemies/ammit/sprites/1-linen-3.webp",
    "assets/images/game/enemies/ammit/sprites/1-linen-4.webp",
    "assets/images/game/enemies/ammit/sprites/1-linen-5.webp",
    "assets/images/game/enemies/ammit/sprites/1-linen-6.webp",
    "assets/images/game/enemies/ammit/sprites/1-mane-0.webp",
    "assets/images/game/enemies/ammit/sprites/1-mane-1.webp",
    "assets/images/game/enemies/ammit/sprites/1-nova.webp",
    "assets/images/game/enemies/ammit/sprites/1-paw.webp",
    "assets/images/game/enemies/ammit/sprites/1-sandPit.webp",
    "assets/images/game/enemies/ammit/sprites/1-scaleBeam.webp",
    "assets/images/game/enemies/ammit/sprites/1-scalePan.webp",
    "assets/images/game/enemies/ammit/sprites/1-scalePillar.webp",
    "assets/images/game/enemies/ammit/sprites/1-scarab.webp",
    "assets/images/game/enemies/ammit/sprites/1-torso-0.webp",
    "assets/images/game/enemies/ammit/sprites/1-torso-1.webp",
    "assets/images/game/enemies/ammit/sprites/1-torso-2.webp",
    "assets/images/game/enemies/ammit/sprites/2-aura-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-aura-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-aura-2.webp",
    "assets/images/game/enemies/ammit/sprites/2-body-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-body-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-body-2.webp",
    "assets/images/game/enemies/ammit/sprites/2-chain.webp",
    "assets/images/game/enemies/ammit/sprites/2-dust.webp",
    "assets/images/game/enemies/ammit/sprites/2-feather.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-10.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-11.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-2.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-3.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-4.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-5.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-6.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-7.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-8.webp",
    "assets/images/game/enemies/ammit/sprites/2-figure-9.webp",
    "assets/images/game/enemies/ammit/sprites/2-figureFlash-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-figureFlash-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-figureFlash-2.webp",
    "assets/images/game/enemies/ammit/sprites/2-figureFlash-3.webp",
    "assets/images/game/enemies/ammit/sprites/2-glow.webp",
    "assets/images/game/enemies/ammit/sprites/2-head.webp",
    "assets/images/game/enemies/ammit/sprites/2-heart.webp",
    "assets/images/game/enemies/ammit/sprites/2-iris-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-iris-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-jaw.webp",
    "assets/images/game/enemies/ammit/sprites/2-jawLower.webp",
    "assets/images/game/enemies/ammit/sprites/2-jawUpper.webp",
    "assets/images/game/enemies/ammit/sprites/2-linen-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-linen-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-linen-2.webp",
    "assets/images/game/enemies/ammit/sprites/2-linen-3.webp",
    "assets/images/game/enemies/ammit/sprites/2-linen-4.webp",
    "assets/images/game/enemies/ammit/sprites/2-linen-5.webp",
    "assets/images/game/enemies/ammit/sprites/2-linen-6.webp",
    "assets/images/game/enemies/ammit/sprites/2-mane-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-mane-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-nova.webp",
    "assets/images/game/enemies/ammit/sprites/2-paw.webp",
    "assets/images/game/enemies/ammit/sprites/2-sandPit.webp",
    "assets/images/game/enemies/ammit/sprites/2-scaleBeam.webp",
    "assets/images/game/enemies/ammit/sprites/2-scalePan.webp",
    "assets/images/game/enemies/ammit/sprites/2-scalePillar.webp",
    "assets/images/game/enemies/ammit/sprites/2-scarab.webp",
    "assets/images/game/enemies/ammit/sprites/2-torso-0.webp",
    "assets/images/game/enemies/ammit/sprites/2-torso-1.webp",
    "assets/images/game/enemies/ammit/sprites/2-torso-2.webp",
    "assets/images/game/enemies/marchosias/charge-forge.webp",
    "assets/images/game/enemies/marchosias/cut-spark.webp",
    "assets/images/game/enemies/marchosias/death-ground.webp",
    "assets/images/game/enemies/marchosias/impact-slash.webp",
    "assets/images/game/enemies/marchosias/last-ward-ring.webp",
    "assets/images/game/enemies/marchosias/launch-burst.webp",
    "assets/images/game/enemies/marchosias/marchosias-hexagon-armor.webp",
    "assets/images/game/enemies/marchosias/minion-drone.webp",
    "assets/images/game/enemies/marchosias/minion-ward.webp",
    "assets/images/game/enemies/marchosias/rain-sword-stuck.webp",
    "assets/images/game/enemies/marchosias/rain-sword.webp",
    "assets/images/game/enemies/marchosias/shield-arc.webp",
    "assets/images/game/enemies/marchosias/shield-shard.webp",
    "assets/images/game/enemies/marchosias/slash-crescent.webp",
    "assets/images/game/enemies/marchosias/sword-blade.webp",
    "assets/images/game/enemies/marchosias/sword-glow.webp",
    "assets/images/game/enemies/marchosias/sword-trail.webp",
    "assets/images/game/enemies/marchosias/wind-shear.webp",
    "assets/images/game/enemies/raphael/raphael-wisdom-orb.webp",
    "assets/images/game/enemies/thaelis/thaelis-axe.webp",
    "assets/images/game/enemies/thaelis/thaelis-cocoon.webp",
    "assets/images/game/enemies/uriel/uriel-divine-core.webp",
    "assets/images/game/enemies/uriel/uriel-holy-sword.webp",
    "assets/images/game/icons/blood-arrow-stack.webp",
    "assets/images/game/icons/dargruel-root-silence-debuff.webp",
    "assets/images/game/icons/goliath-silence-debuff.webp",
    "assets/images/game/icons/soul-reaver-debuff.webp",
    "assets/images/game/icons/walpurgis-icon.webp",
    "assets/images/game/kanade/kanade-gate-world.webp",
    "assets/images/game/kanade/kanade-halo.webp",
    "assets/images/game/kanade/kanade-tentative.webp",
    "assets/images/game/sigils/cancer-whirlpool-oceanfloor.webp",
    "assets/images/game/sigils/capricorn-meter-frame.webp",
    "assets/images/game/sigils/capricorn-mountain.webp",
    "assets/images/game/sigils/great-sage-gem-frame.webp",
    "assets/images/game/sigils/leo-meter-frame.webp",
    "assets/images/game/sigils/mui/mui-array-drum.webp",
    "assets/images/game/sigils/mui/mui-blade-portal.webp",
    "assets/images/game/sigils/mui/mui-blade-trail.webp",
    "assets/images/game/sigils/mui/mui-call-sigil.webp",
    "assets/images/game/sigils/mui/mui-ghost-soldier.webp",
    "assets/images/game/sigils/mui/mui-goat-skull.webp",
    "assets/images/game/sigils/mui/mui-hit-slash.webp",
    "assets/images/game/sigils/mui/mui-iron-orb.webp",
    "assets/images/game/sigils/mui/mui-meter-frame.webp",
    "assets/images/game/sigils/mui/mui-root-ring.webp",
    "assets/images/game/sigils/thin/vfx_bolt_1.webp",
    "assets/images/game/sigils/thin/vfx_bolt_2.webp",
    "assets/images/game/sigils/thin/vfx_bolt_3.webp",
    "assets/images/game/sigils/thin/vfx_bolt_4.webp",
    "assets/images/game/sigils/thin/vfx_fire_1.webp",
    "assets/images/game/sigils/thin/vfx_fire_2.webp",
    "assets/images/game/sigils/thin/vfx_fire_4.webp",
    "assets/images/game/sigils/thin/vfx_fire_6.webp",
    "assets/images/game/sigils/thin/vfx_nova_core.webp",
    "assets/images/game/sigils/thin/vfx_ring_1.webp",
    "assets/images/game/sigils/thin/vfx_ring_2.webp",
    "assets/images/game/sigils/thin/vfx_ring_3.webp",
    "assets/images/game/sigils/thin/vfx_slash_1.webp",
    "assets/images/game/sigils/thin/vfx_slash_2.webp",
    "assets/images/game/sigils/tidal-meter-frame.webp",
    "assets/images/game/sigils/ty-chaos-corner.webp",
    "assets/images/game/sigils/ty-vortex-abyss.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-banner-adaptive_counter.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-banner-administrators_favor.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-banner-spacetime_flow.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-banner.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-enemy-adaptive_counter.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-enemy-administrators_favor.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-enemy-spacetime_flow.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-enemy.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-player-adaptive_counter.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-player-administrators_favor.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-player-spacetime_flow.webp",
    "assets/images/game/timeline-distortion/timeline-distortion-player.webp",
    "assets/images/game/tutorial/tut-circle.webp",
    "assets/images/game/tutorial/tut-hud.webp",
    "assets/images/game/tutorial/tut-sector.webp",
    "assets/images/game/tutorial/tut-strip.webp",
    "assets/images/game/tutorial/tut-yog.webp",
    "assets/images/game/vfx/tesla-matrix-crest.webp",
    "assets/images/game/weapons/1-longsword.webp",
    "assets/images/game/weapons/10-dong-son-kiem.webp",
    "assets/images/game/weapons/2-spear.webp",
    "assets/images/game/weapons/3-halberd.webp",
    "assets/images/game/weapons/4-gob-blade.webp",
    "assets/images/game/weapons/5-enuma-spear.webp",
    "assets/images/game/weapons/6-duong-dao.webp",
    "assets/images/game/weapons/7-thuong.webp",
    "assets/images/game/weapons/8-qua.webp",
    "assets/images/game/weapons/9-quan-dao.webp",
    "assets/images/game/zodiac/zodiac_aquarius.webp",
    "assets/images/game/zodiac/zodiac_aries.webp",
    "assets/images/game/zodiac/zodiac_cancer.webp",
    "assets/images/game/zodiac/zodiac_capricorn.webp",
    "assets/images/game/zodiac/zodiac_dau.webp",
    "assets/images/game/zodiac/zodiac_gemini.webp",
    "assets/images/game/zodiac/zodiac_leo.webp",
    "assets/images/game/zodiac/zodiac_libra.webp",
    "assets/images/game/zodiac/zodiac_mui.webp",
    "assets/images/game/zodiac/zodiac_thin.webp",
    "assets/images/game/zodiac/zodiac_pisces.webp",
    "assets/images/game/zodiac/zodiac_sagittarius.webp",
    "assets/images/game/zodiac/zodiac_scorpio.webp",
    "assets/images/game/zodiac/zodiac_taurus.webp",
    "assets/images/game/zodiac/zodiac_than.webp",
    "assets/images/game/zodiac/zodiac_ty.webp",
    "assets/images/game/zodiac/zodiac_virgo.webp",
    "assets/images/duel/egregor/egregor-p1.webp",
    "assets/images/duel/egregor/egregor-p2.webp",
    "assets/images/duel/egregor/egregor-p3.webp",
    "assets/images/duel/egregor/opening-dimension.webp",
    "assets/images/duel/opponents/egregor-splash.webp",
    "assets/images/duel/weapons/dagger-bullet.webp",
    "assets/images/duel/weapons/dagger-icon.webp",
    "assets/images/duel/weapons/halberd-bullet.webp",
    "assets/images/duel/weapons/halberd-icon.webp",
    "assets/images/duel/weapons/heavy-lance-bullet.webp",
    "assets/images/duel/weapons/heavy-lance-icon.webp",
    "assets/images/duel/weapons/spear-bullet.webp",
    "assets/images/duel/weapons/spear-icon.webp",
    "assets/images/duel/weapons/sword-bullet.webp",
    "assets/images/duel/weapons/sword-icon.webp",
    "assets/images/game/effects/yog-sothoth-starry-night.jpg",
    "assets/images/game/kanade/frozen-realm.jpg"
];
    const nativeSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    const nativeDecode = HTMLImageElement.prototype.decode;
    const records = new Map();
    const images = new WeakMap();
    const queue = [];
    let active = 0, maxActive = 0;
    const enabled = new Set();

    function key(src) {
        try {
            const url = new URL(src, document.baseURI);
            const base = new URL('.', document.baseURI);
            return url.origin === base.origin ? url.pathname.slice(base.pathname.length) : '';
        } catch (_) { return ''; }
    }

    function group(path) {
        if (/\/zodiac\/|starport-vista/.test(path)) return 'title';
        if (/\/duel\//.test(path)) return 'duel';
        const enemy = /\/enemies\/([^/]+)\//.exec(path);
        if (enemy) return enemy[1];
        if (/\/kanade\/|\/timeline-distortion\//.test(path)) return 'kanade';
        if (/\/sigils\/thin\//.test(path)) return 'thin';
        if (/aquarius/.test(path)) return 'aquarius';
        if (/\/sigils\/mui\//.test(path) || /(?:6-duong|7-thuong|8-qua|9-quan|10-dong)/.test(path)) return 'mui';
        if (/tidal-|cancer-/.test(path)) return 'cancer';
        if (/capricorn/.test(path)) return 'capricorn';
        if (/leo-meter/.test(path)) return 'leo';
        if (/ty-/.test(path)) return 'ty';
        if (/great-sage/.test(path)) return 'than';
        if (/blood-arrow/.test(path)) return 'libra';
        if (/weapons\/(?:1-|2-|3-|5-)/.test(path)) return 'aries';
        if (/dargruel/.test(path)) return 'dargruel';
        if (/goliath/.test(path)) return 'goliath';
        return 'gameplay';
    }

    function record(path) {
        if (records.has(path)) return records.get(path);
        let resolve;
        const entry = { path, group: group(path), state: 'cold', image: null,
            promise: new Promise(r => { resolve = r; }), resolve: null, ok: false };
        entry.resolve = resolve;
        records.set(path, entry);
        return entry;
    }

    function run(entry) {
        active++; maxActive = Math.max(maxActive, active);
        entry.state = 'loading';
        const image = entry.image || new Image();
        entry.image = image;
        images.set(image, entry);
        image.decoding = 'async';
        image.fetchPriority = entry.group === 'title' ? 'high' : 'auto';
        const done = async () => {
            image.removeEventListener('load', done);
            image.removeEventListener('error', done);
            entry.ok = image.naturalWidth > 0;
            if (entry.ok && nativeDecode) {
                try { await nativeDecode.call(image); } catch (_) { }
            }
            entry.state = 'done'; active--;
            entry.resolve(entry.ok);
            pump();
        };
        image.addEventListener('load', done);
        image.addEventListener('error', done);
        nativeSrc.set.call(image, entry.path);
    }

    function pump() {
        while (active < 2 && queue.length) run(queue.shift());
    }

    function request(entry) {
        if (entry.state === 'cold') {
            entry.state = 'queued'; queue.push(entry); pump();
        }
        return entry.promise;
    }

    // Existing image objects keep their handlers, identity and dimensions.
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
        configurable: true, enumerable: nativeSrc.enumerable,
        get() { const entry = images.get(this); return entry ? new URL(entry.path, document.baseURI).href : nativeSrc.get.call(this); },
        set(src) {
            const path = key(src);
            if (!/^assets\/images\/(game|duel)\//.test(path)) return nativeSrc.set.call(this, src);
            const entry = record(path);
            if (!entry.image) entry.image = this;
            images.set(this, entry);
            if (entry.image !== this) {
                entry.promise.then(ok => { if (ok) nativeSrc.set.call(this, path); });
            }
            if (enabled.has(entry.group)) request(entry);
        }
    });
    if (nativeDecode) HTMLImageElement.prototype.decode = function () {
        const entry = images.get(this);
        return entry ? entry.promise.then(ok => {
            if (!ok) throw new Error('Image unavailable: ' + entry.path);
            return nativeDecode.call(this);
        }) : nativeDecode.call(this);
    };

    function currentQuality(entry) {
        const variant = /ammit[/]sprites[/]([012])-/.exec(entry.path);
        if (!variant) return true;
        const tier = typeof _mobPerf !== 'undefined' && _mobPerf ? 2 : Math.max(0, Math.min(2, window._gfxLevel || 0));
        return Number(variant[1]) === tier;
    }

    function prepare(groups, onProgress) {
        groups = [].concat(groups);
        groups.forEach(g => enabled.add(g));
        const entries = manifest.map(record).filter(e => groups.includes(e.group) && currentQuality(e));
        const first = queue.filter(e => groups.includes(e.group));
        const rest = queue.filter(e => !groups.includes(e.group));
        queue.splice(0, queue.length, ...first, ...rest);
        let done = 0;
        if (onProgress) onProgress(0, entries.length);
        return Promise.all(entries.map(entry => request(entry).then(ok => {
            done++; if (onProgress) onProgress(done, entries.length);
            return ok;
        })));
    }

    window.AssetMgr = {
        prepare,
        prepareEnemy(type) { return prepare(type === 'thaelis_cocoon' ? 'thaelis' : type); },
        prepareSigil(id) { return prepare(id); },
        prepareGameplay() { return prepare(['title', 'gameplay']); },
        prepareDuel() { return prepare(['duel', 'egregor']); },
        ready(groupName) { return manifest.map(record).filter(e => e.group === groupName && currentQuality(e)).every(e => e.ok); },
        busy() { return active > 0 || queue.length > 0; },
        stats() { return { active, maxActive, queued: queue.length, loaded: [...records.values()].filter(e => e.ok).length, failed: [...records.values()].filter(e => e.state === 'done' && !e.ok).map(e => e.path) }; }
    };
    // Station glyphs arrive while the ordered game scripts download.
    window.AssetMgr.critical = prepare(['title']);
})();
