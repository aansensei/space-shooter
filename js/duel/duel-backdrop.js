// Living backdrops for phase 2 and phase 3 of the Egregor Showdown. A single shader canvas sits between the normal space
// background and the game canvas, so the fight above it keeps its own drawing cost.
// Purely visual: it reads the session and never writes to it.
(function (root) {
    'use strict';

    const ART = 'assets/images/duel/egregor/opening-dimension.webp';
    const ID = 'duelBackdropCanvas';
    const clamp = v => Math.max(0, Math.min(1, v));
    const ease = v => { const p = clamp(v); return p * p * (3 - 2 * p); };
    const FIGHT = new Set(['playing', 'spell_transition', 'phase_transition', 'victory_burst', 'defeat_burst', 'result']);

    const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    const FRAG = `
precision highp float;
uniform vec2 uRes, uBoss, uShip;
uniform float uTime, uAlpha, uPhase, uCrack, uShatter, uCollapse, uIgnite, uStare, uFinal, uCast, uFade, uDetail, uGlow, uBright, uWave, uLid, uDil, uSlit;
uniform float uOpen[10];
uniform sampler2D uArt;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + 17.7)); }
float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Distance to the nearest cell border, the cell's random id and the vector to its centre
vec4 cells(vec2 p){
    vec2 n = floor(p), f = fract(p), mr = vec2(0.), mg = vec2(0.); float md = 9.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j)), r = g + hash2(n + g) - f; float d = dot(r, r);
        if (d < md) { md = d; mr = r; mg = g; }
    }
    float e = 9.;
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
        vec2 g = mg + vec2(float(i), float(j)), r = g + hash2(n + g) - f;
        if (dot(mr - r, mr - r) > .0001) e = min(e, dot(.5 * (mr + r), normalize(r - mr)));
    }
    return vec4(e, hash(n + mg + 3.1), mr);
}

// The painting is 3:2 and mirrors past its rim, so no push or swirl can ever show an edge
vec3 art(vec2 p){
    vec2 uv = p / vec2(1.92, 1.28) + vec2(.5, .48);
    uv = abs(mod(uv + 1., 2.) - 1.);
    return texture2D(uArt, uv).rgb;
}

// Two copies swirl around the centre and hand over to each other, which reads as one endless drift
vec3 flow(vec2 p, float speed, float twist, float pull){
    float r = length(p), k = exp(-r * 1.5);
    float a = fract(uTime * speed), b = fract(uTime * speed + .5);
    vec3 A = art(rot((a - .5) * twist * k) * p * (1. + (a - .5) * pull));
    vec3 B = art(rot((b - .5) * twist * k) * p * (1. + (b - .5) * pull));
    return mix(A, B, abs(a * 2. - 1.));
}

// A living eye: lids that open, an iris that turns toward the ship, a slit that narrows, nerve fibres around it
vec4 eye(vec2 p, float open, vec2 look, vec3 tint, float seed, float narrow){
    float ay = abs(p.y), x = clamp(abs(p.x), 0., 1.);
    float arch = (1. - x * x) * (.62 - .1 * x);
    float lid = arch * open, inside = smoothstep(.0, .05, lid - ay) * step(abs(p.x), 1.);
    vec2 q = p - look * .24;
    float r = length(q), an = atan(q.y, q.x);
    float fibre = .55 + .45 * noise(vec2(an * 7. + seed * 9., r * 5. - uTime * .12));
    float iris = smoothstep(.5, .44, r) * smoothstep(.02, .2, r);
    float slit = smoothstep(.02, .075, abs(q.x) / (.16 + .3 * narrow) + abs(q.y) * .42 - .03 - .05 * narrow);
    vec3 c = mix(tint * .10, tint * (.35 + fibre * .95) * (1.15 - r), iris) * mix(1., slit, step(r, .5));
    c += tint * smoothstep(.06, .0, abs(r - .46)) * .5;
    c += vec3(1., .95, .9) * smoothstep(.09, .02, length(q - vec2(-.15, -.16))) * .5 * open;
    c *= .35 + .65 * smoothstep(0., .22, lid - ay);
    float rim = smoothstep(.055, .0, abs(ay - lid)) * step(abs(p.x), 1.) * (.35 + .65 * (1. - x));
    float crease = smoothstep(.04, .0, abs(ay - arch * 1.22 - .05)) * (1. - x) * .35;
    float lash = pow(noise(vec2(atan(p.y, abs(p.x) * .7) * 9. + p.x * .8 + sin(length(p) * 4. - uTime * .7 + seed * 6.) * .7, seed * 40.)), 5.)
        * smoothstep(2.1, .9, length(p * vec2(.8, 1.2))) * smoothstep(-.02, .12, ay - lid);
    float halo = exp(-dot(p, p) * 1.1) * .20 * open;
    vec3 col = c * inside + tint * (rim * (.35 + .65 * open) + crease + lash * (.12 + .98 * smoothstep(.1, .9, open)) + halo) * (1. - inside);
    return vec4(col, max(inside, max(rim, smoothstep(.12, .0, ay - arch) * step(abs(p.x), 1.) * .72)));
}

vec4 spot(int i){
    if (i == 0) return vec4(-.77, -.16, .092, -.20);
    if (i == 1) return vec4( .76, -.12, .086,  .22);
    if (i == 2) return vec4(-.60,  .13, .066, -.10);
    if (i == 3) return vec4( .61,  .15, .070,  .14);
    if (i == 4) return vec4(-.80,  .33, .100,  .16);
    if (i == 5) return vec4( .79,  .36, .094, -.15);
    if (i == 6) return vec4(-.45, -.31, .050, -.32);
    if (i == 7) return vec4( .46, -.30, .052,  .30);
    if (i == 8) return vec4(-.52,  .40, .052,  .24);
    return vec4( .53,  .41, .050, -.26);
}

vec3 dust(vec2 p, float t, vec3 tint){
    vec3 c = vec3(0.);
    for (int i = 0; i < 3; i++) {
        float z = 1. + float(i) * .9;
        vec2 q = p * (15. / z) + vec2(sin(t * .13 + z) * .4, -t * (.10 + .16 * z)), id = floor(q);
        vec2 o = hash2(id + z * 31.) * .7 + .15; float h = hash(id + z * 7.);
        float d = length(fract(q) - o);
        c += tint * step(.72, h) * smoothstep(.09, .0, d) * (.4 + .6 * sin(t * (1. + h * 2.) + h * 40.)) / z;
    }
    return max(c, 0.);
}

// Colossal limbs far behind the fight, black against the glow, uncoiling slowly from the rim of the sky
vec3 limbs(vec3 c, vec2 p, vec2 ship){
    for (int i = 0; i < 6; i++) {
        float f = float(i), side = mod(f, 2.) * 2. - 1., up = step(3.5, f), depth = .5 + .5 * hash(vec2(f, 3.));
        vec2 q = p - ship * .03 * depth; q.y = mix(q.y, -q.y, up);
        float len = mix(.62, .44, up) + .16 * hash(vec2(f, 1.)), k = (.56 - q.y) / len;
        if (k < 0. || k > 1.) continue;
        float cx = side * (.56 + .075 * f - .10 * up) - side * .30 * k * k * sin(uTime * .21 + f * 1.3) + sin(k * 6.5 - uTime * .55 + f * 2.) * .055 * k;
        float w = (.062 + .02 * hash(vec2(f, 2.))) * pow(1. - k, .75), d = abs(q.x - cx) - w, s = (q.x - cx) / max(w, .001);
        float body = smoothstep(.006, -.006, d);
        float cup = smoothstep(.36, .20, length(vec2(s * side + .45, fract(k * 17. * (1. + k * .5)) - .5) * vec2(1., .8))) * body;
        vec3 skin = vec3(.030, .014, .062) * (1. + .8 * noise(vec2(s * 2., k * 30.))) + vec3(.20, .09, .34) * pow(clamp(s * side * -.5 + .5, 0., 1.), 5.) + vec3(.16, .05, .20) * cup;
        c = mix(c, skin, body * .93) + vec3(.34, .16, .62) * exp(-abs(d) * 120.) * .30 * step(0., d);
    }
    return c;
}

// The descended realm of the ten minds
vec3 realm(vec2 p, vec2 ship, vec2 heart){
    float r0 = length(p);
    float breath = sin(uTime * .62) * .5 + .5;
    vec2 w = vec2(noise(p * 2.3 + uTime * .11), noise(p * 2.3 - uTime * .09 + 9.)) - .5;
    vec2 q = p * (1.02 - .028 * breath * (1. - r0 * .4)) + w * .055;
    q -= ship * smoothstep(.1, 1., r0) * .045;
    vec3 a = flow(q - heart * vec2(.3, .72), .035, 1.3, .10);
    float l = dot(a, vec3(.3, .5, .2));
    vec3 c = a * a * 1.05 + a * .05;
    // thought pulses run down every bright thread toward the Egregor
    float run = fract(length(p - heart) * 1.1 + uTime * .23 + uCast * .2);
    c += a * smoothstep(.34, .8, l) * smoothstep(.80, 1., run) * (1.1 + 1.6 * uCast) * uGlow;
    // light shafts that sway from the crown
    float an = atan(p.x - heart.x, p.y - heart.y + .5);
    c += vec3(.20, .11, .34) * pow(noise(vec2(an * 6. + sin(uTime * .17) * .8, uTime * .10)), 3.) * smoothstep(.9, .0, p.y + .4) * .55 * uGlow;
    c += dust(p - ship * .03, uTime, vec3(.55, .45, .85)) * .5 * uDetail;
    c += vec3(.30, .12, .52) * exp(-length((p - heart) * vec2(.8, 1.)) * 4.2) * (.32 + .10 * breath + .5 * uCast) * uGlow;
    return limbs(c, p, ship);
}

vec3 eyes(vec3 c, vec2 p, vec2 ship, vec2 heart, vec3 tint, float scale){
    for (int i = 0; i < 10; i++) {
        vec4 s = spot(i); float f = float(i);
        vec2 at = s.xy * vec2(min(1., uRes.x / uRes.y / 1.78), 1.) - ship * s.z * .5;
        at += vec2(sin(uTime * .31 + f * 1.7), cos(uTime * .27 + f * 2.3)) * .007;
        vec2 e = rot(s.w + sin(uTime * .23 + f) * .05) * (p - at) / (s.z * scale);
        if (dot(e, e) > 4.6) continue;
        vec2 to = mix(ship, heart, uStare) - at; vec2 look = to / (length(to) + .12);
        look = rot(s.w) * look;
        look += vec2(sin(uTime * .9 + f * 4.), cos(uTime * .7 + f * 3.)) * .07 * (1. - uStare);
        float bt = fract(uTime * (.085 + .02 * hash(vec2(f, 2.))) + hash(vec2(f, 5.)));
        float blink = 1. - smoothstep(.0, .012, bt) * smoothstep(.034, .016, bt) * uDetail;
        float open = 0.;
        for (int k = 0; k < 10; k++) if (k == i) open = uOpen[k];
        vec3 t = mix(tint, tint.zyx * vec3(1., .75, .8), .45 * step(.5, hash(vec2(f, 8.))));
        vec4 v = eye(e, open * blink * (.93 + .07 * sin(uTime * .8 + f)) * (1. + .16 * uCast), look, t, hash(vec2(f, 1.)), 1. - .55 * uStare);
        c = mix(c, v.rgb, v.a) + v.rgb * (1. - v.a);
    }
    return c;
}

// One stroke mark of the void script in a unit cell, unmade and rewritten over time
float glyph(vec2 u, float id){
    vec2 g = (u - .5) * 1.5; float d = 9.;
    if (abs(g.x) > .5 || abs(g.y) > .5) return 0.;
    float a = hash(vec2(id, 1.)), b = hash(vec2(id, 2.)), e = hash(vec2(id, 3.));
    d = min(d, abs(length(g - vec2(0., (a - .5) * .3)) - .16 - .12 * b));
    if (e > .3) d = min(d, max(abs(g.x + (b - .5) * .4), abs(g.y) - .42));
    if (a > .4) d = min(d, max(abs(g.y - (e - .5) * .6), abs(g.x) - .34));
    if (b > .5) d = min(d, max(abs(g.x + g.y - .2) * .7, abs(g.x) - .3));
    return smoothstep(.055, .015, d);
}

// The ten minds have become one: a single eye wider than the sky. The fight happens inside its pupil, its lids are lined
// with teeth, and the iris is matter falling into the dark
vec3 titan(vec2 p, vec2 ship, vec2 heart){
    float wide = uRes.x / uRes.y * .5, x = clamp(abs(p.x) / (wide * 1.10), 0., 1.), beat = pow(.5 + .5 * sin(uTime * 2.1), 6.);
    float bow = pow(1. - x * x, .82), sag = (noise(vec2(p.x * 5., uTime * .15)) - .5) * .02;
    float top = -(.60 * bow + sag) * uLid, low = (.52 * bow + sag) * uLid;
    float inside = min(p.y - top, low - p.y);

    vec2 d = p - vec2(0., .01) - ship * vec2(.055, .035) - vec2(sin(uTime * .37), cos(uTime * .29)) * .006;
    float r = length(d * vec2(1., .94)), an = atan(d.y, d.x), R = .335 * uDil;
    // meat of the eye with veins that swell on every heartbeat
    vec2 ray = vec2(cos(an), sin(an)), m = ray * (2.4 + r * 1.6); m += (vec2(noise(m * 2.1), noise(m * 2.1 + 5.)) - .5) * .9;
    float vein = pow(1. - abs(2. * noise(m * 2.3) - 1.), 9.) + .6 * pow(1. - abs(2. * noise(m * 5.1 + 3.) - 1.), 11.);
    vec3 c = vec3(.085, .018, .030) * (.6 + .6 * noise(m * 4.)) + vec3(.44, .035, .055) * vein * (.55 + .7 * beat);
    // iris: two layers of fibres stream inward, the brighter one twisted by the pull
    float I = .565, u = clamp((r - R) / (I - R), 0., 1.), fall = log(max(r, .02)) * 5. + uTime * .42;
    float twist = an + .55 / max(r, .12);
    float f1 = noise(vec2(cos(twist) * 11., sin(twist) * 11.) + vec2(fall, -fall) * .35);
    float f2 = noise(vec2(cos(an) * 26., sin(an) * 26.) + fall * .6);
    float fibre = pow(f1 * .6 + f2 * .55, 2.6) * 2.3;
    vec3 fire = mix(vec3(.95, .27, .11), vec3(.60, .04, .09), smoothstep(0., .55, u)); fire = mix(fire, vec3(.16, .01, .05), smoothstep(.55, 1., u));
    float iris = smoothstep(I + .012, I - .03, r);
    c = mix(c, fire * (.10 + fibre) * (.78 + .22 * beat + .5 * uCast), iris);
    c *= 1. - .75 * exp(-abs(r - I) * 46.);
    // the void word is cut into the iris, letters unmade and written again
    for (int i = 0; i < 2; i++) {
        float f = float(i), rr = R + .062 + f * .088, n = 40. + f * 16., y = (r - rr) / (.034 + .006 * f) + .5;
        if (y < 0. || y > 1.) continue;
        float s = (an / 6.2831853 + .5 + (1. - 2. * f) * uTime * (.009 - .003 * f)) * n, id = mod(floor(s), n);
        float live = smoothstep(.2, .7, sin(uTime * (.25 + .3 * hash(vec2(id, f))) + hash(vec2(id, 9.)) * 6.28) * .5 + .5);
        live = max(live, uFinal) * step(fract(id / n + .25), clamp(uIgnite * 2.2 - 1. - f * .15, 0., 1.));
        c += vec3(1., .62, .34) * glyph(vec2(fract(s), y), id + f * 60. + floor(uTime * .11 + hash(vec2(id, 4.)))) * live * (.42 + .35 * uFinal);
    }
    // the pupil: bent light at the rim, and ten cold sparks still circling in the dark
    float rag = R * (1. + .012 * noise(ray * 9. + uTime * .8) * uDetail), hole = smoothstep(rag, rag - .012, r);
    c = mix(c, vec3(.004, .001, .006), hole);
    c += vec3(1., .64, .34) * (exp(-abs(r - rag) * 230.) * .85 + exp(-abs(r - rag) * 30.) * .20) * (.55 + .45 * noise(ray * 2.6 - uTime * .4)) * (.8 + .5 * uCast);
    for (int i = 0; i < 10; i++) {
        float f = float(i), a = f * .628 + uTime * (.05 + .012 * f), q = R * (.35 + .055 * f + .04 * sin(uTime * .4 + f));
        c += mix(vec3(.55, .38, 1.), vec3(1., .4, .3), uFinal) * .0000085 / (dot(d - vec2(cos(a), sin(a)) * q, d - vec2(cos(a), sin(a)) * q) + .00003) * hole * uGlow;
    }
    c += dust(d * (1. + .6 / max(r, .3)), uTime * .8, vec3(.9, .3, .2)) * .35 * uDetail * (1. - hole);
    c *= .30 + .70 * smoothstep(0., .16, inside);

    // lids: folded hide, a wet burning edge and teeth that close over the light
    float out1 = max(top - p.y, p.y - low), side = step(p.y, (top + low) * .5);
    float n0 = noise(vec2(p.x * 7., out1 * 22. + side * 9.)), fold = pow(.5 + .5 * sin(out1 * 105. - n0 * 5. + x * 6.), 3.);
    vec3 hide = vec3(.030, .010, .022) + vec3(.105, .022, .042) * fold * exp(-max(out1, 0.) * 5.) + vec3(.30, .03, .05) * pow(1. - abs(2. * noise(p * 9. + n0) - 1.), 12.) * (.25 + .5 * beat);
    float lid = smoothstep(.004, -.004, inside);
    float cell = p.x * 21. + side * .5, tid = floor(cell), tl = (.045 + .065 * hash(vec2(tid, side * 3. + 1.))) * bow * (.35 + .65 * smoothstep(0., .35, uLid));
    float tx = abs(fract(cell) - .5 + (hash(vec2(tid, 6.)) - .5) * .18) * 2., bite = tl * pow(max(0., 1. - tx * 1.12), .75) - inside;
    float tooth = smoothstep(-.002, .004, bite) * step(0., inside);
    vec3 bone = mix(vec3(.30, .20, .19), vec3(.045, .012, .024), smoothstep(0., .8, tx)) * (.35 + .9 * smoothstep(0., tl, inside));
    c = mix(c, bone, tooth * .96);
    c = mix(c, hide, lid);
    c += vec3(1., .30, .16) * exp(-abs(inside) * 150.) * (.30 + .30 * beat) * bow;
    // the first crack of light before the lids part
    c += vec3(1., .55, .32) * exp(-abs(p.y) * (60. + 200. * uLid)) * smoothstep(uSlit * 1.1, uSlit * 1.1 - .3, abs(p.x)) * uSlit * (1. - smoothstep(.05, .45, uLid)) * 1.3;
    return c;
}

void main(){
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 p = (px - .5 * uRes) / uRes.y, heart = (uBoss - .5) * vec2(uRes.x / uRes.y, 1.), ship = (uShip - .5) * vec2(uRes.x / uRes.y, 1.);
    vec3 c = vec3(0.); float alpha = uAlpha;

    if (uPhase < 1.5 || uCollapse < 1.) {
        // the implosion drags the whole realm into the heart of the Egregor
        float pullIn = uCollapse * uCollapse;
        vec2 h = p - heart; float hr = length(h);
        vec2 s = heart + rot(pullIn * 5. * exp(-hr * 1.6)) * h * (1. + pullIn * 9.);
        float edge = 1. - smoothstep(.95, 1.25, length(s * vec2(.9, 1.25)) * step(.001, uCollapse));
        c = realm(s, ship, heart);
        c = eyes(c, s, ship, heart, mix(vec3(.42, .30, .95), vec3(.95, .16, .22), uStare), 1.);
        c = mix(c, vec3(dot(c, vec3(.33))) * vec3(.75, .45, .55), uStare * .55);
        c *= edge * (1. - smoothstep(.75, 1., uCollapse));
        c += vec3(1., .62, .42) * exp(-hr * (6. + 26. * uCollapse)) * uCollapse * (1. - smoothstep(.8, 1., uCollapse)) * .9;
    }
    if (uPhase > 1.5 && uIgnite > 0.) {
        c += titan(p, ship, heart) * smoothstep(0., .06, uIgnite);
        if (uFinal > 0.) c = mix(c, eyes(c, p, ship, heart, vec3(.90, .26, .16), .86), smoothstep(0., .1, uFinal));
    }

    // the middle of the field stays calm so every bullet reads
    float calm = mix(1., .46, smoothstep(.62, .12, abs(p.x)) * smoothstep(-.12, .16, p.y));
    float rim = 1. - .5 * smoothstep(.55, 1.05, length(p * vec2(.86, 1.)));
    c *= calm * rim * uBright;

    // a ring of light rides out from the Egregor at the release
    if (uWave > 0. && uWave < 1.) {
        float wr = length((p - heart) * vec2(1., 1.18));
        c += mix(vec3(.62, .40, 1.), vec3(1., .66, .42), step(1.5, uPhase)) * exp(-abs(wr - uWave * 1.7) * 22.) * (1. - uWave) * .55;
    }

    // phase 1 sky splits, then its panes shrink away from the Egregor outward; clear pixels keep showing the old sky
    if (uCrack < 1. || uShatter < 1.) {
        vec4 v = cells(p * 4.2 + 1.7); float far = length(p - heart);
        float reach = smoothstep(uCrack * 1.35 + .02, uCrack * 1.35 - .30, far + (v.y - .5) * .22);
        float gap = reach * (.004 + .026 * uCrack) * (.6 + .8 * v.y);
        float q = clamp(uShatter * 2.3 - far * .85 - v.y * .22, 0., 1.);
        gap += q * q * .62;
        float show = smoothstep(gap + .008, gap - .004, v.x) * step(.0005, gap);
        float lip = exp(-max(v.x - gap, 0.) * 46.) * reach * step(.0005, gap) * (1. - q) * (.30 + .5 * uCrack);
        c = c * show + vec3(.58, .38, 1.) * lip * (1. - show) + c * show * (1. - uShatter) * 1.6;
        alpha *= max(show, lip * .85);
    }
    c *= uFade; alpha *= uFade;
    // fine grain hides banding in the dark gradients
    c += (hash(px * .731 + fract(uTime)) - .5) / 220.;
    gl_FragColor = vec4(clamp(c, 0., 1.) * alpha, alpha);
}`;

    const UNIFORMS = ['uRes', 'uBoss', 'uShip', 'uTime', 'uAlpha', 'uPhase', 'uCrack', 'uShatter', 'uCollapse', 'uIgnite', 'uStare',
        'uFinal', 'uCast', 'uFade', 'uDetail', 'uGlow', 'uBright', 'uWave', 'uLid', 'uDil', 'uSlit', 'uOpen', 'uArt'];

    let canvas = null, gl = null, at = null, failed = false, texture = null, image = null, artReady = false, uploaded = false;
    let clock = 0, enter = 0, active = false, skip = false, final = 0, cast = 0, dilate = 1, glare = 1;
    const open = new Float32Array(10), boss = { x: .5, y: .18 }, ship = { x: .5, y: .85 };

    function compile(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'shader');
        return shader;
    }

    function build() {
        const program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link');
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(program, 'a');
        gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        at = {}; for (const name of UNIFORMS) at[name] = gl.getUniformLocation(program, name);
        texture = gl.createTexture(); uploaded = false;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([46, 28, 82]));
        for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        gl.uniform1i(at.uArt, 0);
    }

    // Runs while the opening plays, so neither the shader compile nor the picture decode lands on a phase change
    function prepare() {
        if (!image) {
            image = new Image();
            image.onload = () => { (image.decode ? image.decode().catch(() => {}) : Promise.resolve()).then(() => { artReady = true; }); };
            image.src = ART;
        }
        if (!canvas && !failed) {
            canvas = document.createElement('canvas'); canvas.id = ID; canvas.width = 16; canvas.height = 9;
            Object.assign(canvas.style, { position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: '0', display: 'none' });
            canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); gl = null; });
            canvas.addEventListener('webglcontextrestored', () => { start(); });
            document.getElementById('gameCanvas').before(canvas);
            start();
        }
        if (gl && artReady && !uploaded) {
            uploaded = true;
            try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image); } catch (_) {}
        }
    }

    function start() {
        try {
            gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
            if (gl) build(); else failed = true;
        } catch (error) {
            gl = null; failed = true;
            console.warn('[DuelBackdrop] shader unavailable, using the still picture.', error.message);
        }
    }

    function hide() {
        if (!active) return;
        active = false; enter = 0; final = 0; cast = 0; open.fill(0);
        root._duelBackdropSolid = false; root._duelBackdropCover = 0;
        if (canvas) canvas.style.display = 'none';
    }

    // Everything the shader needs for this moment of the fight; null while phase 1 owns the sky
    function read(session, calm) {
        if (!FIGHT.has(session.state)) return null;
        const id = session.attacks.currentAttackId, info = session.transitionInfo;
        const v = { id, phase: id <= 6 ? 1 : id <= 13 ? 2 : 3, crack: 1, shatter: 1, collapse: 0, ignite: 1, stare: 0, wave: 0, fade: 1, dim: 1, lid: 1, slit: 0, grip: 0, moving: false };
        if (session.state === 'phase_transition' && info) {
            const t = session.transitionElapsed;
            v.moving = true; v.phase = info.phase; v.id = info.nextIndex; v.t = t;
            v.wave = clamp((t - 2.6) / 1.1);
            if (calm) {
                // reduced motion trades the shattering and the implosion for plain fades
                if (info.phase === 2) v.fade = ease((t - 2.4) / 1.4);
                else if (t < 3.4) { v.ignite = 0; v.dim = 1 - ease((t - 2.4) / .9); }
                else { v.collapse = 1; v.dim = ease((t - 3.4) / 1.4); }
            } else if (info.phase === 2) {
                v.crack = ease((t - .25) / 2.35); v.shatter = clamp((t - 2.6) / 1.25);
            } else {
                v.stare = ease((t - .15) / .7); v.collapse = clamp((t - 2.6) / .95);
                // black silence, a line of light across the sky, then the lids tear open and the pupil locks on
                v.ignite = clamp((t - 3.6) / 1.9); v.slit = ease((t - 3.6) / .34); v.wave = clamp((t - 3.98) / 1.1);
                const p = clamp((t - 3.96) / .62), back = p - 1;
                v.lid = Math.max(0, 1 + 2.4 * back * back * back + 1.4 * back * back);
                v.grip = ease((t - 4.5) / .22) * (1 - ease((t - 5.15) / .7));
            }
        } else if (session.state === 'spell_transition' && !calm) {
            // it blinks between two attacks
            const t = session.transitionElapsed;
            v.lid = 1 - ease((t - .12) / .22) * (1 - ease((t - .5) / .34));
        } else if (session.state === 'victory_burst') v.fade = 1 - ease(((session.burstTotalTime || 0) - 2.1) / 1.9);
        else if (session.state === 'result') v.fade = session.attacks.hp <= 0 && id === 18 ? 0 : 1;
        return v.phase < 2 ? null : v;
    }

    function follow(point, x, y, dt, speed) {
        const k = 1 - Math.exp(-dt * speed);
        point.x += (x - point.x) * k; point.y += (y - point.y) * k;
    }

    // Still version for machines without WebGL: the same picture, darkened, with the black sun painted over it in phase 3
    function still(ctx, w, h, v, alpha) {
        const show = v.moving && v.phase === 2 ? v.shatter : 1, sun = v.moving ? v.ignite : 1;
        ctx.save(); ctx.globalAlpha = alpha * v.fade * show;
        ctx.fillStyle = v.phase === 2 ? '#0b0620' : '#0a0206'; ctx.fillRect(-20, -20, w + 40, h + 40);
        if (artReady) {
            const k = Math.max(w / image.naturalWidth, h / image.naturalHeight) * 1.08;
            ctx.globalAlpha *= v.phase === 2 ? .34 : .13;
            ctx.drawImage(image, w / 2 - image.naturalWidth * k / 2, h / 2 - image.naturalHeight * k / 2, image.naturalWidth * k, image.naturalHeight * k);
        }
        if (v.phase === 3) {
            ctx.globalAlpha = alpha * v.fade * sun; ctx.fillStyle = '#000'; ctx.strokeStyle = '#d99a62'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(w / 2, h * .345, h * .21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    function frame(ctx, deltaMs) {
        const session = root._duelSession;
        if (root._runGameMode !== 'showdown' || !session || !session.active) { hide(); return; }
        if (session.state !== 'opponent_select' && session.state !== 'weapon_select') prepare();
        const calm = !!root._fxOpts?.reducedMotion, v = read(session, calm);
        if (!v || (v.fade <= .002 && !v.moving)) { hide(); return; }

        const fx = root._fxOpts || {}, w = ctx.canvas.width, h = ctx.canvas.height;
        const level = typeof _gfxLevel !== 'undefined' ? _gfxLevel : 0;
        const dt = typeof gamePaused !== 'undefined' && gamePaused ? 0 : Math.min(.05, (deltaMs || 16.67) / 1000);
        if (!active) { active = true; enter = v.moving ? 1 : 0; open.fill(0); clock = clock || 20; }
        enter = Math.min(1, enter + dt * 2.2);
        if (!calm) clock += dt * (v.moving && v.stare ? 1 + v.stare * 1.4 : 1);

        const bossAt = v.moving && session._lockedBossPos ? session._lockedBossPos : session.bossPos;
        if (bossAt) follow(boss, bossAt.x / w, bossAt.y / h, dt, 2.4);
        if (!calm && typeof player !== 'undefined' && player) follow(ship, player.x / w, player.y / h, dt, 3.2);

        // Phase 2 begins with four eyes awake and every new attack wakes another; they close one by one as the realm dies.
        // In phase 3 they stay shut until the last attack opens all ten.
        for (let i = 0; i < 10; i++) {
            let target = 0;
            if (v.phase === 2) {
                target = i < v.id - 3 ? 1 : 0;
                // all ten glare through the cracks at first, then the later ones fall asleep again
                if (v.moving && v.t < 4.05 + i * .07) target = 1.16 * ease((v.t - 1.15 - i * .07) / .28);
            } else if (v.moving) target = 1 - ease((v.t - .85 - i * .155) / .3);
            else target = v.id === 18 ? 1 : 0;
            open[i] += (target - open[i]) * (1 - Math.exp(-dt * (v.moving ? 14 : 2.2)));
        }
        final += ((v.phase === 3 && v.id === 18 && !v.moving ? 1 : 0) - final) * (1 - Math.exp(-dt * 1.4));
        const cue = session.state === 'playing' && session.attacks.poseCue ? Math.max(session.attacks.poseCue.fire || 0, (session.attacks.poseCue.wind || 0) * .5) : 0;
        cast += ((calm ? 0 : clamp(cue)) - cast) * (1 - Math.exp(-dt * 5));

        const wide = (1 + .10 * final + .07 * cast) * (1 - .30 * v.grip);
        dilate += (wide - dilate) * (1 - Math.exp(-dt * (v.grip > 0 ? 16 : 3)));
        // the eye burns brightest while it opens and settles lower once bullets fly in front of it
        glare += ((v.phase === 3 && !v.moving ? .74 : 1) - glare) * (1 - Math.exp(-dt * 1.8));
        const alpha = ease(enter), solid = alpha >= 1 && v.fade >= 1 && v.shatter >= 1;
        root._duelBackdropCover = alpha * v.fade * (v.phase === 2 ? v.shatter : 1);
        if (!gl) { if (canvas) canvas.style.display = 'none'; root._duelBackdropSolid = false; still(ctx, w, h, v, alpha); return; }
        root._duelBackdropSolid = solid;
        canvas.style.display = 'block';

        // Low graphics halve the picture and refresh it every other frame
        const low = level >= 2, tall = Math.min(h, low ? 360 : level === 1 ? 540 : 720), across = Math.round(tall * w / h);
        if (canvas.width !== across || canvas.height !== tall) { canvas.width = across; canvas.height = tall; skip = false; }
        skip = low && !v.moving && !skip && !!root._bgReady;
        if (!skip) {
            gl.viewport(0, 0, across, tall);
            gl.uniform2f(at.uRes, across, tall);
            gl.uniform2f(at.uBoss, boss.x, boss.y); gl.uniform2f(at.uShip, ship.x, ship.y);
            gl.uniform1f(at.uTime, clock); gl.uniform1f(at.uAlpha, alpha); gl.uniform1f(at.uPhase, v.phase - 1);
            gl.uniform1f(at.uCrack, v.crack); gl.uniform1f(at.uShatter, v.shatter);
            gl.uniform1f(at.uCollapse, v.phase === 3 && !v.moving ? 1 : v.collapse); gl.uniform1f(at.uIgnite, v.phase === 3 ? v.ignite : 0);
            gl.uniform1f(at.uStare, v.stare); gl.uniform1f(at.uFinal, final < .003 ? 0 : final); gl.uniform1f(at.uCast, cast); gl.uniform1f(at.uFade, v.fade);
            gl.uniform1f(at.uDetail, fx.particles === false || low ? 0 : 1); gl.uniform1f(at.uGlow, fx.glow === false ? 0 : 1);
            gl.uniform1f(at.uBright, (root._bgBrightness || 1) * glare * v.dim); gl.uniform1f(at.uWave, calm ? 0 : v.wave);
            gl.uniform1f(at.uLid, v.lid); gl.uniform1f(at.uDil, dilate); gl.uniform1f(at.uSlit, v.slit);
            gl.uniform1fv(at.uOpen, open);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        // The 2D star field paints the game canvas solid, which would cover this one, so the picture is copied on top of it
        if (!root._bgReady) ctx.drawImage(canvas, 0, 0, w, h);
    }

    root.DuelBackdrop = { frame, hide };
})(window);
