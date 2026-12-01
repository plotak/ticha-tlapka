/* Tichá tlapka – vykreslování hrací plochy, plánování a animace tahů */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const A = TT.Art, R = TT.Rules;
  const TS = 64, OX = 24, OY = 30, PB = 24;
  const W = R.W, H = R.H;
  const CW = OX * 2 + W * TS, CH = OY + PB + H * TS;
  const STEP_MS = 900;

  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const clamp01 = (t) => Math.max(0, Math.min(1, t));
  const tileC = (x, y) => [OX + x * TS + TS / 2, OY + y * TS + TS / 2];

  function Renderer(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.st = null;
    this.me = 0;
    this.anim = null;
    this.planning = null;      // {plan, hover, mode, steps, stunSlots}
    this.fx = [];              // částice a nápisy
    this.bubbles = [];
    this.shake = 0;
    this.lastSeen = [null, null];
    this.facing = [1, -1];
    this.static = null;
    this.scale = 1;
    this.onStep = null;
    this.time = 0;
    this.blinkSeed = [Math.random() * 5, Math.random() * 5];
    this.resize();
    const loop = (now) => {
      try { this.frame(now); } catch (e) { console.error(e); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  Renderer.CW = CW; Renderer.CH = CH; Renderer.TS = TS;

  Renderer.prototype.resize = function () {
    const wrap = this.cv.parentElement;
    if (!wrap) return;
    const aw = wrap.clientWidth, ah = wrap.clientHeight;
    if (!aw || !ah) return;
    const sc = Math.min(aw / CW, ah / CH);
    this.scale = sc;
    const dpr = window.devicePixelRatio || 1;
    this.cv.style.width = Math.floor(CW * sc) + 'px';
    this.cv.style.height = Math.floor(CH * sc) + 'px';
    this.cv.width = Math.floor(CW * sc * dpr);
    this.cv.height = Math.floor(CH * sc * dpr);
    this.pxr = sc * dpr;
    this.static = null;
  };

  Renderer.prototype.setState = function (st, me, fresh) {
    const key = st.tiles.join('') + st.mod + JSON.stringify(st.furn.map((f) => [f.x, f.y, f.kind]));
    const mapChanged = key !== this.mapKey;
    this.mapKey = key;
    this.st = st;
    this.me = me;
    if (fresh) {
      this.lastSeen = [null, null];
      this.facing = [1, -1];
      this.fx = [];
      this.anim = null;
    }
    if (fresh || mapChanged) this.static = null;
    const o = 1 - me;
    if (R.canSee(st, me, o)) this.lastSeen[o] = [st.cats[o].x, st.cats[o].y];
  };

  Renderer.prototype.buildStatic = function () {
    const st = this.st;
    const cv = document.createElement('canvas');
    cv.width = this.cv.width; cv.height = this.cv.height;
    const c = cv.getContext('2d');
    c.setTransform(this.pxr, 0, 0, this.pxr, 0, 0);
    const night = st.mod === 'night';
    A.drawFloor(c, OX, OY, W, H, TS);
    for (const r of st.rugs) A.drawRug(c, r, OX, OY, TS);
    A.drawGridMarks(c, OX, OY, W, H, TS);
    A.drawWalls(c, CW, CH, OX, OY, W, H, TS, night);
    for (const f of st.furn) A.drawFurniture(c, f, OX, OY, TS);
    this.static = cv;
  };

  Renderer.prototype.tileFromEvent = function (e) {
    const r = this.cv.getBoundingClientRect();
    const lx = ((e.clientX - r.left) / r.width) * CW;
    const ly = ((e.clientY - r.top) / r.height) * CH;
    const x = Math.floor((lx - OX) / TS), y = Math.floor((ly - OY) / TS);
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    return [x, y];
  };

  /* ---------------- efekty ---------------- */
  Renderer.prototype.addText = function (x, y, text, color, size, life) {
    this.fx.push({ k: 'text', x, y, text, color: color || '#fff', size: size || 20, t0: this.time, life: life || 1.2 });
  };
  Renderer.prototype.addBurst = function (x, y, kind, n) {
    for (let i = 0; i < (n || 8); i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 80;
      this.fx.push({ k: kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, t0: this.time, life: 0.6 + Math.random() * 0.4, rot: Math.random() * 6 });
    }
  };
  Renderer.prototype.addFly = function (from, to, kind) {
    this.fx.push({ k: 'fly', kind: kind || 'fish', from, to, t0: this.time, life: 0.6 });
  };
  Renderer.prototype.addBeam = function (from, end, d) {
    this.fx.push({ k: 'beam', from, end, d, t0: this.time, life: 0.75 });
  };
  Renderer.prototype.bubble = function (slot, text) {
    this.bubbles = this.bubbles.filter((b) => b.slot !== slot);
    this.bubbles.push({ slot, text, t0: this.time, life: 2.4 });
  };

  /* ---------------- animace tahu ---------------- */
  Renderer.prototype.playTurn = function (res, prevState, onDone) {
    const steps = res.steps;
    const timeline = [];
    let tcur = 0.25;
    for (const rec of steps) {
      let extra = 0;
      for (const e of rec.ev) {
        if (e.t === 'catch' || e.t === 'headbump' || e.t === 'vac') extra = Math.max(extra, 350);
        if (e.t === 'laser') extra = Math.max(extra, 650);
        if (e.t === 'item') extra = Math.max(extra, 250);
        if (e.t === 'ritual') extra = Math.max(extra, 1400);
      }
      timeline.push({ start: tcur, dur: STEP_MS / 1000, extra: extra / 1000 });
      tcur += STEP_MS / 1000 + extra / 1000 + 0.08;
    }
    const total = tcur + 0.3;
    this.anim = { res, prev: prevState, timeline, total, t0: this.time, fired: new Set(), stepIdx: -1, onDone, finished: false };
    // pojistka, kdyby se v pozadí neanimovalo (requestAnimationFrame se v neaktivní záložce zastaví)
    const self = this, a = this.anim;
    a.timer = setTimeout(() => self.finishAnim(a), total * 1000 + 600);
    return total;
  };

  Renderer.prototype.finishAnim = function (a) {
    if (!a || a.finished) return;
    a.finished = true;
    clearTimeout(a.timer);
    // dohnat případné nezobrazené kroky (HUD)
    if (this.onStep) for (let i = a.stepIdx + 1; i < a.res.steps.length; i++) this.onStep(a.res.steps[i].after, i, a.res.steps[i]);
    if (this.anim === a) this.anim = null;
    this.setState(a.res.state, this.me);
    a.onDone && a.onDone();
  };

  // stav pro vykreslení před krokem i
  function snapBefore(a, i) {
    if (i === 0) {
      const p = a.prev;
      return {
        treats: p.treats, items: p.items, lampCd: p.lamp.cd, vac: p.vac,
        cats: p.cats.map((c) => ({ x: c.x, y: c.y, treats: c.treats, stun: c.stun, laser: c.laser, signal: c.signal })),
      };
    }
    return a.res.steps[i - 1].after;
  }

  function catPosAt(rec, i, u) {
    const r = rec.cats[i];
    const p0 = r.p[0], p1 = r.p[1], p2 = r.p[2];
    let x, y, lift = 0, sx = 1, sy = 1;
    const k = u < 0.5 ? 0 : 1;
    const f = ease(clamp01((u - k * 0.5) / 0.5));
    const from = k === 0 ? p0 : p1, to = k === 0 ? p1 : p2, bump = r.bump[k];
    if (bump) {
      const b = Math.sin(Math.PI * f) * 0.36;
      x = from[0] + (bump[0] - from[0]) * b; y = from[1] + (bump[1] - from[1]) * b;
    } else {
      x = lerp(from[0], to[0], f); y = lerp(from[1], to[1], f);
    }
    if (r.a === 'pounce') {
      const moved0 = p0[0] !== p1[0] || p0[1] !== p1[1];
      const moved1 = p1[0] !== p2[0] || p1[1] !== p2[1];
      const span = moved1 ? 1 : moved0 ? 0.5 : 0.5;
      const pu = clamp01(u / span);
      if (u <= span) { lift = Math.sin(Math.PI * pu) * 26; sy = 1 + Math.sin(Math.PI * pu) * 0.12; sx = 1 - Math.sin(Math.PI * pu) * 0.08; }
      else { const q = clamp01((u - span) / 0.15); sy = 1 - Math.sin(Math.PI * q) * 0.14; sx = 1 + Math.sin(Math.PI * q) * 0.1; }
    } else if (r.a === 'walk' && u < 0.5) {
      lift = Math.abs(Math.sin(f * Math.PI * 2)) * 3;
    }
    return { x, y, lift, sx, sy };
  }

  Renderer.prototype.fireEvents = function (a, i, u, rec) {
    const st = this.st;
    const me = this.me;
    const S = TT.Sound;
    const fire = (key, at, fn) => { if (u >= at && !a.fired.has(key)) { a.fired.add(key); fn(); } };
    // zvuk kroků
    for (let c = 0; c < 2; c++) {
      const r = rec.cats[c];
      if (r.a === 'pounce') fire(i + 'pw' + c, 0.02, () => S && S.play('whoosh'));
    }
    rec.ev.forEach((e, n) => {
      const key = i + ':' + n;
      const kt = e.k != null ? e.k * 0.5 + 0.2 : 0.5;
      if (e.t === 'wall') fire(key, kt, () => { const p = rec.cats[e.i].p[e.k]; const [x, y] = tileC(p[0], p[1]); this.addText(x, y - 50, 'ťuk', '#fff', 15, 0.8); S && S.play('tap'); });
      else if (e.t === 'bonk') fire(key, kt, () => {
        const p = rec.cats[0].p[e.k], q = rec.cats[1].p[e.k];
        const [x1, y1] = tileC(p[0], p[1]), [x2, y2] = tileC(q[0], q[1]);
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        this.addText(mx, my - 52, 'Bonk!', '#ffe066', 24, 1.1); this.addBurst(mx, my - 30, 'star', 7); this.shake = 0.25; S && S.play('bonk');
      });
      else if (e.t === 'headbump') fire(key, kt, () => {
        const p = rec.cats[0].p[e.k], q = rec.cats[1].p[e.k];
        const [x1, y1] = tileC(p[0], p[1]), [x2, y2] = tileC(q[0], q[1]);
        this.addText((x1 + x2) / 2, (y1 + y2) / 2 - 55, 'Ťuk hlavama!', '#ffe066', 22, 1.3); this.addBurst((x1 + x2) / 2, (y1 + y2) / 2 - 30, 'star', 10); this.shake = 0.35; S && S.play('bonk');
      });
      else if (e.t === 'catch') fire(key, kt, () => {
        const pv = rec.cats[e.vic].p[e.k], pp = rec.cats[e.by].p[e.k];
        const [vx, vy] = tileC(pv[0], pv[1]), [px, py] = tileC(pp[0], pp[1]);
        this.addText(vx, vy - 58, 'Chyceno!', '#ff8fab', 24, 1.3);
        this.addBurst(vx, vy - 25, 'fur' + st.cats[e.vic].kind, 10);
        if (e.stolen) this.addFly([vx, vy - 20], [px, py - 20]);
        this.shake = 0.4;
        S && S.play('hiss');
        S && S.play('meow', st.cats[e.by].kind);
      });
      else if (e.t === 'vac') fire(key, kt, () => {
        const p = rec.cats[e.i].p[e.k];
        const [x, y] = tileC(p[0], p[1]);
        this.addText(x, y - 58, e.lost ? 'Vysavač! −1' : 'Vysavač!', '#9ad7ff', 22, 1.3);
        this.addBurst(x, y - 20, 'dust', 10); this.shake = 0.25;
        S && S.play('vacuum'); S && S.play('meow', st.cats[e.i].kind, 1.4);
      });
      else if (e.t === 'vacEat') fire(key, 0.45, () => { const [x, y] = tileC(e.at[0], e.at[1]); this.addBurst(x, y, 'dust', 6); this.addText(x, y - 30, 'šlurp', '#cfe9ff', 15, 0.8); });
      else if (e.t === 'treat') {
        const r = rec.cats[e.i];
        const arrive = r.p[2][0] !== r.p[1][0] || r.p[2][1] !== r.p[1][1] ? 0.98 : 0.5;
        fire(key, arrive, () => { const [x, y] = tileC(e.at[0], e.at[1]); this.addText(x, y - 50, '+1', '#ffcf5a', 24, 1.1); this.addBurst(x, y - 10, 'spark', 8); S && S.play('crunch'); });
      } else if (e.t === 'item') fire(key, 0.98, () => {
        const [x, y] = tileC(e.at[0], e.at[1]); this.addBurst(x, y - 10, 'spark', 10); S && S.play('item');
        this.onEvent && this.onEvent(e);
      });
      else if (e.t === 'ritual') fire(key, 1.0, () => { S && S.play('ritual'); this.onEvent && this.onEvent(e); const c = rec.cats[e.i].p[2]; const [x, y] = tileC(c[0], c[1]); this.addBurst(x, y - 45, 'flame', 14); });
      else if (e.t === 'laser') fire(key, 1.02, () => {
        const [fx, fy] = tileC(e.from[0], e.from[1]);
        const [ex, ey] = tileC(e.end[0], e.end[1]);
        this.addBeam([fx, fy - 40], [ex, ey - 30], e.d);
        S && S.play('zap');
        if (e.hit) {
          const o = rec.cats[1 - e.i].p[2]; const [ox, oy] = tileC(o[0], o[1]);
          this.addText(ox, oy - 60, 'Zásah!', '#ff5577', 24, 1.3); this.addBurst(ox, oy - 25, 'flame', 10);
          if (e.stolen) this.addFly([ox, oy - 20], [fx, fy - 20]);
          this.shake = 0.35;
        }
      });
      else if (e.t === 'miss') fire(key, 1.0, () => { const p = rec.cats[e.i].p[2]; const [x, y] = tileC(p[0], p[1]); if (this.visibleAt(e.i, p, rec, 1)) this.addText(x, y - 58, 'Mňau?!', '#ffffff', 16, 1); });
      else if (e.t === 'spawn') fire(key, 1.0, () => { const [x, y] = tileC(e.at[0], e.at[1]); this.addBurst(x, y, 'spark', 5); S && S.play('pop'); });
      else if (e.t === 'sudden') fire(key, 1.0, () => { this.onEvent && this.onEvent(e); });
    });
  };

  // je kočka `i` (na pozici p) vidět pro mě během kroku rec?
  Renderer.prototype.visibleAt = function (i, p, rec, u, before) {
    if (i === this.me) return true;
    const st = this.st;
    const myRec = rec.cats[this.me];
    const k = u < 0.5 ? 0 : 1;
    const mp = u >= 1 ? myRec.p[2] : myRec.p[k];
    const snap = u >= 1 ? rec.after : before || rec.after;
    return R.canSeeAt(st, this.me, Math.round(p[0]), Math.round(p[1]), mp, snap.cats[this.me].signal, snap.lampCd);
  };

  /* ---------------- hlavní smyčka ---------------- */
  Renderer.prototype.frame = function (now) {
    const dt = this.lastNow ? Math.min(0.05, (now - this.lastNow) / 1000) : 0.016;
    this.lastNow = now;
    this.time += dt;
    const c = this.ctx;
    if (!this.st) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); return; }
    if (!this.static) this.buildStatic();
    const t = this.time;
    const st = this.st;
    const me = this.me, opp = 1 - me;

    // --- stav animace ---
    let view = null;
    const a = this.anim;
    if (a && !a.finished) {
      const at = t - a.t0;
      let i = a.timeline.length - 1;
      for (let j = 0; j < a.timeline.length; j++) { if (at < a.timeline[j].start + a.timeline[j].dur + a.timeline[j].extra + 0.08) { i = j; break; } }
      const tl = a.timeline[i];
      const rec = a.res.steps[i];
      const u = at < tl.start ? 0 : clamp01((at - tl.start) / tl.dur);
      if (i > a.stepIdx) {
        for (let j = a.stepIdx + 1; j < i; j++) { this.onStep && this.onStep(a.res.steps[j].after, j, a.res.steps[j]); }
        a.stepIdx = i - 1;
      }
      if (at >= tl.start) this.fireEvents(a, i, u, rec);
      if (u >= 1 && a.stepIdx < i && at >= tl.start + tl.dur + tl.extra * 0.5) {
        a.stepIdx = i;
        this.onStep && this.onStep(rec.after, i, rec);
        // poslední viděná pozice soupeře
        const op = rec.cats[opp].p[2];
        if (this.visibleAt(opp, op, rec, 1)) this.lastSeen[opp] = op.slice();
        else if (rec.cats[opp].hid1 && !rec.cats[opp].hid0 && this.visibleAt(opp, rec.cats[opp].p[0], rec, 0, snapBefore(a, i))) this.lastSeen[opp] = op.slice();
      }
      if (at >= a.total) { this.finishAnim(a); }
      else view = { rec, u, i, before: snapBefore(a, i), anim: a };
    }

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.setTransform(this.pxr, 0, 0, this.pxr, 0, 0);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const m = this.shake * 10;
      c.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    if (!this.static) this.buildStatic();
    c.drawImage(this.static, 0, 0, this.static.width / this.pxr, this.static.height / this.pxr);

    // --- data pro tento snímek ---
    let treats, items, lampCd, vacP = null, vacDir = 'right';
    const catDraw = [];
    if (view) {
      const { rec, u, before } = view;
      const showAfter = u >= 0.99;
      const gone = new Set();
      rec.ev.forEach((e, n) => {
        if ((e.t === 'treat' || e.t === 'item' || e.t === 'vacEat') && view.anim.fired.has(view.i + ':' + n)) gone.add(e.id);
      });
      treats = (showAfter ? rec.after.treats : before.treats).filter((x) => !gone.has(x.id));
      items = (showAfter ? rec.after.items : before.items).filter((x) => !gone.has(x.id));
      lampCd = showAfter ? rec.after.lampCd : before.lampCd;
      if (rec.vac) {
        const f = ease(clamp01(u / 0.5));
        const [p0, p1] = rec.vac.p;
        if (rec.vac.bump) { const b = Math.sin(Math.PI * f) * 0.3; vacP = [p0[0] + (rec.vac.bump[0] - p0[0]) * b, p0[1] + (rec.vac.bump[1] - p0[1]) * b]; }
        else vacP = [lerp(p0[0], p1[0], f), lerp(p0[1], p1[1], f)];
        vacDir = (rec.after.vac || before.vac || { dir: 'right' }).dir;
        if (u < 0.5 && before.vac) vacDir = before.vac.dir;
      } else if (rec.after.vac) { vacP = [rec.after.vac.x, rec.after.vac.y]; vacDir = rec.after.vac.dir; }
      const involved = new Set();
      for (const e of rec.ev) {
        if ((e.t === 'catch') && u >= e.k * 0.5) { involved.add(e.by); involved.add(e.vic); }
        if (e.t === 'laser' && e.hit && u >= 1) { involved.add(0); involved.add(1); }
      }
      for (let ci = 0; ci < 2; ci++) {
        const pos = catPosAt(rec, ci, u);
        const r = rec.cats[ci];
        const dx = (r.p[2][0] - r.p[0][0]) || ((r.bump[0] || r.p[0])[0] - r.p[0][0]);
        if (dx) this.facing[ci] = dx > 0 ? 1 : -1;
        let vis = this.visibleAt(ci, [pos.x, pos.y], rec, u, before) || involved.has(ci);
        const stunned = r.a === 'stunned' || (u >= 1 && rec.after.cats[ci].stun > 0);
        const ritual = rec.ev.some((e) => e.t === 'ritual' && e.i === ci) && u >= 0.99;
        const laserNow = rec.ev.some((e) => e.t === 'laser' && e.i === ci) && u >= 0.95;
        const hidden = R.tileAt(st, Math.round(pos.x), Math.round(pos.y)) === R.BOX && u >= 0.45;
        let eyes = 'open';
        if (stunned) eyes = 'dizzy';
        else if (ritual) eyes = 'glow';
        else if (laserNow || (showAfter ? rec.after.cats[ci].laser : before.cats[ci].laser)) eyes = 'laser';
        const vacScare = rec.ev.some((e) => e.t === 'vac' && e.i === ci && u >= e.k * 0.5 + 0.15 && u < e.k * 0.5 + 0.55);
        catDraw.push({ i: ci, x: pos.x, y: pos.y, lift: pos.lift + (vacScare ? 18 * Math.sin(Math.PI * clamp01((u - 0.15) / 0.4)) : 0), sx: pos.sx, sy: pos.sy, vis, eyes, hidden, stars: stunned, ritual, mouth: vacScare ? 'open' : null });
      }
    } else {
      treats = st.treats; items = st.items; lampCd = st.lamp.cd;
      if (st.vac) { vacP = [st.vac.x, st.vac.y]; vacDir = st.vac.dir; }
      for (let ci = 0; ci < 2; ci++) {
        const cat = st.cats[ci];
        const vis = R.canSee(st, me, ci);
        const hidden = R.tileAt(st, cat.x, cat.y) === R.BOX;
        const lead = cat.treats > st.cats[1 - ci].treats;
        const bt = (t + this.blinkSeed[ci]) % 4.3;
        let eyes = bt > 4.15 ? 'closed' : (lead && ((t + ci * 2) % 7) < 4 ? 'smug' : 'open');
        if (cat.laser) eyes = 'laser';
        if (cat.stun > 0) eyes = 'dizzy';
        catDraw.push({ i: ci, x: cat.x, y: cat.y, lift: 0, sx: 1, sy: 1 + Math.sin(t * 2 + ci) * 0.012, vis, eyes, hidden, stars: cat.stun > 0 });
      }
    }

    // --- lampa ---
    const lampOn = lampCd === 0;
    const [lcx, lcy] = tileC(st.lamp.x, st.lamp.y);
    if (lampOn) A.drawLampGlow(c, lcx + 13, lcy - 14, TS, t, 1);
    A.drawLamp(c, OX + st.lamp.x * TS, OY + st.lamp.y * TS, TS, lampOn, t, lampCd);

    // --- plánování: zvýraznění pod entitami ---
    if (this.planning && !view) this.drawPlanningUnder(c);

    // --- entity seřazené podle y ---
    const ents = [];
    const rustle = new Set();
    if (view) {
      for (const e of view.rec.ev) if (e.t === 'rustle' && e.i === opp && e.cl >= 0) rustle.add(e.cl);
    }
    const peekAt = {};
    for (const cd of catDraw) {
      if (cd.hidden && cd.i === me) peekAt[Math.round(cd.x) + ',' + Math.round(cd.y)] = cd;
    }
    const qClusters = new Set();
    if (!view && !R.canSee(st, me, opp) && this.lastSeen[opp]) {
      const ls = this.lastSeen[opp];
      const cl = R.clusterIndex(st, ls[0], ls[1]);
      if (cl >= 0) qClusters.add(cl);
    }
    st.clusters.forEach((cells, ci) => {
      for (const [x, y] of cells) {
        let wig = 0;
        if (rustle.has(ci)) wig = Math.sin(t * 40 + x * 3) * 0.06;
        const pk = peekAt[x + ',' + y];
        if (pk) wig += Math.sin(t * 3) * 0.015;
        ents.push({ y: y + 0.01, draw: () => A.drawBox(c, OX + x * TS + TS / 2, OY + (y + 1) * TS, { wiggle: wig, peek: pk ? st.cats[me].kind : null, peekEyes: pk ? pk.eyes : null, time: t, q: qClusters.has(ci) }) });
      }
    });
    ents.push({ y: st.lamp.y + 0.15, draw: () => A.drawLampTop(c, OX + st.lamp.x * TS, OY + st.lamp.y * TS, TS, lampOn, t) });
    for (const tr of treats) ents.push({ y: tr.y - 0.1, draw: () => { const [x, y] = tileC(tr.x, tr.y); A.drawTreat(c, x, y + 6, 1.15, t); } });
    for (const it of items) ents.push({ y: it.y - 0.1, draw: () => {
      const [x, y] = tileC(it.x, it.y);
      c.save();
      if (it.ttl <= 1 && Math.sin(t * 10) > 0) c.globalAlpha = 0.45; // brzy zmizí
      if (it.kind === 'catnip') A.drawCatnip(c, x, y + 4, 1.2, t); else A.drawAntennaItem(c, x, y + 4, 1.2, t);
      c.restore();
    } });
    if (vacP) ents.push({ y: vacP[1] + 0.05, draw: () => { const [x, y] = tileC(vacP[0], vacP[1]); A.drawVacuum(c, x, y + 4, 1, vacDir, t); } });
    for (const cd of catDraw) {
      if (cd.hidden) continue;
      if (!cd.vis) continue;
      ents.push({ y: cd.y + 0.2, draw: () => this.drawCatAt(c, cd, t) });
    }
    ents.sort((p, q) => p.y - q.y);
    for (const e of ents) e.draw();

    // --- noc ---
    if (st.mod === 'night') {
      const mine = catDraw.find((cd) => cd.i === me);
      this.drawNight(c, mine ? [mine.x, mine.y] : [st.cats[me].x, st.cats[me].y], lampOn, t);
      // pamlsky a věci jsou cítit i potmě
      for (const tr of treats) { const [x, y] = tileC(tr.x, tr.y); c.globalAlpha = 0.85; A.drawTreat(c, x, y + 6, 1.15, t); c.globalAlpha = 1; }
      for (const it of items) { const [x, y] = tileC(it.x, it.y); c.globalAlpha = 0.85; if (it.kind === 'catnip') A.drawCatnip(c, x, y + 4, 1.2, t); else A.drawAntennaItem(c, x, y + 4, 1.2, t); c.globalAlpha = 1; }
      if (vacP) { const [x, y] = tileC(vacP[0], vacP[1]); c.globalAlpha = 0.9; A.drawVacuum(c, x, y + 4, 1, vacDir, t); c.globalAlpha = 1; }
    }

    // --- otazník tam, kde jsem soupeře viděl naposled ---
    if (!view && !R.canSee(st, me, opp) && this.lastSeen[opp] && !qClusters.size) {
      const [x, y] = tileC(this.lastSeen[opp][0], this.lastSeen[opp][1]);
      c.globalAlpha = 0.45 + Math.sin(t * 3) * 0.1;
      A.drawCat(c, st.cats[opp].kind, x, y + 24, 0.9, { time: t, alpha: 0.35, noShadow: true });
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(255,255,255,0.92)'; A.ell(c, x, y - 32, 11, 11); c.fill();
      c.fillStyle = '#7a5bb5'; c.font = '800 17px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('?', x, y - 31);
    }

    // --- plán nad vším ---
    if (this.planning && !view) this.drawPlanningOver(c, t);

    // --- efekty ---
    this.drawFx(c, t, dt);

    // --- bubliny ---
    this.bubbles = this.bubbles.filter((b) => t - b.t0 < b.life);
    for (const b of this.bubbles) {
      const cd = catDraw.find((q) => q.i === b.slot);
      if (!cd) continue;
      if (!cd.vis && b.slot !== me) continue;
      const [x, y] = tileC(cd.x, cd.y);
      const age = t - b.t0;
      const al = age < 0.15 ? age / 0.15 : age > b.life - 0.3 ? (b.life - age) / 0.3 : 1;
      A.drawBubble(c, x, y - 52 - cd.lift - (cd.hidden ? -10 : 0), b.text, al);
    }
  };

  Renderer.prototype.drawCatAt = function (c, cd, t) {
    const st = this.st;
    let [x, y] = tileC(cd.x, cd.y);
    const kind = st.cats[cd.i].kind;
    const lampD = Math.max(Math.abs(cd.x - st.lamp.x), Math.abs(cd.y - st.lamp.y));
    const onLamp = lampD < 0.5;
    if (lampD < 1) x -= 10 * (1 - lampD); // na stolku si sedne vedle lampy
    const baseY = y + 24 - (onLamp ? 8 : 0);
    if (cd.ritual) {
      const g = c.createRadialGradient(x, baseY - 40, 4, x, baseY - 40, 50);
      g.addColorStop(0, 'rgba(255,170,60,0.55)'); g.addColorStop(1, 'rgba(255,170,60,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, baseY - 40, 50, 0, Math.PI * 2); c.fill();
    }
    if (cd.i === this.me && this.planning) {
      c.strokeStyle = 'rgba(255,255,255,' + (0.55 + Math.sin(t * 4) * 0.25) + ')';
      c.lineWidth = 2.5;
      A.ell(c, x, baseY + 1, 22, 7); c.stroke();
    }
    A.drawCat(c, kind, x, baseY, 0.95, {
      time: t, facing: cd.ritual ? 1 : this.facing[cd.i], lift: cd.lift, sx: cd.sx, sy: cd.sy, eyes: cd.eyes,
      look: cd.ritual ? 1 : this.facing[cd.i] * 0.6, phase: cd.i * 1.7, mouth: cd.mouth,
      tilt: cd.ritual ? -0.28 : 0, headX: cd.ritual ? 2.5 : 0,
    });
    if (cd.stars) {
      for (let k = 0; k < 3; k++) {
        const a = t * 3.5 + (k * Math.PI * 2) / 3;
        A.drawStar(c, x + Math.cos(a) * 16, baseY - 64 - cd.lift + Math.sin(a) * 5, 5, '#ffd84d', a);
      }
    }
  };

  Renderer.prototype.drawNight = function (c, mp, lampOn, t) {
    if (!this.nightCv || this.nightCv.width !== this.cv.width) { this.nightCv = document.createElement('canvas'); }
    const nc = this.nightCv;
    nc.width = this.cv.width; nc.height = this.cv.height;
    const n = nc.getContext('2d');
    n.setTransform(this.pxr, 0, 0, this.pxr, 0, 0);
    n.fillStyle = 'rgba(16,12,44,0.86)';
    n.fillRect(0, 0, CW, CH);
    n.globalCompositeOperation = 'destination-out';
    const hole = (cx, cy, r) => {
      const g = n.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      n.fillStyle = g; n.beginPath(); n.arc(cx, cy, r, 0, Math.PI * 2); n.fill();
    };
    const [mx, my] = tileC(mp[0], mp[1]);
    hole(mx, my, TS * 2.85);
    if (lampOn) { const [lx, ly] = tileC(this.st.lamp.x, this.st.lamp.y); hole(lx, ly, TS * 2.85 + Math.sin(t * 2) * 2); }
    n.globalCompositeOperation = 'source-over';
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(nc, 0, 0);
    c.restore();
  };

  Renderer.prototype.drawFx = function (c, t, dt) {
    const keep = [];
    for (const f of this.fx) {
      const age = t - f.t0;
      if (age > f.life) continue;
      keep.push(f);
      const q = age / f.life;
      if (f.k === 'text') {
        c.save();
        c.globalAlpha = q < 0.8 ? 1 : (1 - q) / 0.2;
        c.font = '800 ' + f.size + 'px "Baloo 2", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        const y = f.y - age * 26;
        const sc = q < 0.12 ? 0.6 + (q / 0.12) * 0.4 : 1;
        c.translate(f.x, y); c.scale(sc, sc);
        c.lineWidth = 4; c.strokeStyle = 'rgba(60,30,80,0.75)'; c.strokeText(f.text, 0, 0);
        c.fillStyle = f.color; c.fillText(f.text, 0, 0);
        c.restore();
      } else if (f.k === 'fly') {
        const e = ease(q);
        const x = lerp(f.from[0], f.to[0], e), y = lerp(f.from[1], f.to[1], e) - Math.sin(Math.PI * e) * 40;
        A.drawTreat(c, x, y, 1, 0, true);
      } else if (f.k === 'beam') {
        const al = q < 0.7 ? 1 : (1 - q) / 0.3;
        c.save();
        c.globalAlpha = al;
        c.lineCap = 'round';
        c.strokeStyle = 'rgba(255,60,90,0.45)'; c.lineWidth = 16;
        c.beginPath(); c.moveTo(f.from[0], f.from[1]); c.lineTo(f.end[0], f.end[1]); c.stroke();
        c.strokeStyle = '#ff3358'; c.lineWidth = 6; c.stroke();
        c.strokeStyle = '#fff0f3'; c.lineWidth = 2; c.stroke();
        c.restore();
      } else {
        f.vy += 220 * dt;
        f.x += f.vx * dt; f.y += f.vy * dt;
        c.save();
        c.globalAlpha = 1 - q;
        if (f.k === 'star') A.drawStar(c, f.x, f.y, 6, '#ffd84d', f.rot + age * 5);
        else if (f.k === 'spark') A.drawSparkle(c, f.x, f.y, 5, '#fff2a8');
        else if (f.k === 'flame') { c.fillStyle = q < 0.5 ? '#ffb347' : '#ff6b3d'; A.ell(c, f.x, f.y, 4, 6); c.fill(); }
        else if (f.k === 'dust') { c.fillStyle = 'rgba(220,225,235,0.9)'; A.ell(c, f.x, f.y, 5 + q * 6, 5 + q * 6); c.fill(); }
        else if (f.k.indexOf('fur') === 0) {
          const kind = f.k.slice(3);
          c.fillStyle = kind === 'leos' ? (f.rot > 3 ? '#2d2b35' : '#fbfaf6') : (f.rot > 3 ? '#f2a04c' : '#fffaf1');
          A.ell(c, f.x, f.y, 4, 2, f.rot + age * 4); c.fill();
        }
        c.restore();
      }
    }
    this.fx = keep;
  };

  /* ---------------- plánování ---------------- */
  // Simulace vlastního plánu (bez soupeře) – kde kočka skončí po každém kroku.
  Renderer.simPlan = function (st, me, plan) {
    const c = st.cats[me];
    let x = c.x, y = c.y;
    const pts = [[x, y]];
    for (const p of plan) {
      if (p.a === 'walk') { const nx = x + R.DIRS[p.d][0], ny = y + R.DIRS[p.d][1]; if (R.catWalkable(st, nx, ny)) { x = nx; y = ny; } }
      else if (p.a === 'pounce') { const nx = x + 2 * R.DIRS[p.d][0], ny = y + 2 * R.DIRS[p.d][1]; if (R.catWalkable(st, nx, ny) && R.catWalkable(st, x + R.DIRS[p.d][0], y + R.DIRS[p.d][1])) { x = nx; y = ny; } }
      pts.push([x, y]);
    }
    return pts;
  };
  Renderer.options = function (st, x, y, canLaser) {
    const walk = [], pounce = [], laser = [];
    for (const d of R.DIR_LIST) {
      const [dx, dy] = R.DIRS[d];
      if (R.catWalkable(st, x + dx, y + dy)) walk.push({ d, x: x + dx, y: y + dy });
      if (R.catWalkable(st, x + dx, y + dy) && R.catWalkable(st, x + 2 * dx, y + 2 * dy)) pounce.push({ d, x: x + 2 * dx, y: y + 2 * dy });
      if (canLaser) {
        const cells = [];
        let cx = x + dx, cy = y + dy;
        while (R.catWalkable(st, cx, cy)) { cells.push([cx, cy]); cx += dx; cy += dy; }
        if (cells.length) laser.push({ d, cells });
      }
    }
    return { walk, pounce, laser };
  };

  Renderer.prototype.drawPlanningUnder = function (c) {
    const P = this.planning;
    const st = this.st;
    if (!P || P.locked) return;
    const pts = Renderer.simPlan(st, this.me, P.plan);
    const cur = pts[pts.length - 1];
    if (P.plan.length >= P.steps) return;
    const usedLaser = P.plan.some((p) => p.a === 'laser');
    const opts = Renderer.options(st, cur[0], cur[1], st.cats[this.me].laser && !usedLaser);
    const hv = P.hover;
    const t = this.time;
    if (P.mode === 'laser') {
      for (const l of opts.laser) {
        const isH = hv && l.cells.some(([x, y]) => x === hv[0] && y === hv[1]);
        for (const [x, y] of l.cells) {
          c.fillStyle = isH ? 'rgba(255,60,90,0.35)' : 'rgba(255,60,90,0.14)';
          A.rr(c, OX + x * TS + 6, OY + y * TS + 6, TS - 12, TS - 12, 10); c.fill();
        }
      }
      return;
    }
    for (const o of opts.pounce) {
      const isH = hv && hv[0] === o.x && hv[1] === o.y;
      const [x, y] = tileC(o.x, o.y);
      c.fillStyle = isH ? 'rgba(255,150,60,0.5)' : 'rgba(255,150,60,0.18)';
      A.ell(c, x, y + 4, 22, 14); c.fill();
      c.strokeStyle = 'rgba(230,110,30,' + (isH ? 0.9 : 0.5) + ')'; c.lineWidth = 2; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
    }
    for (const o of opts.walk) {
      const isH = hv && hv[0] === o.x && hv[1] === o.y;
      const [x, y] = tileC(o.x, o.y);
      c.fillStyle = isH ? 'rgba(90,200,120,0.55)' : 'rgba(90,200,120,' + (0.22 + Math.sin(t * 4) * 0.05) + ')';
      A.ell(c, x, y + 4, 22, 14); c.fill();
      A.drawPaw(c, x, y + 3, 0.7, isH ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.7)');
    }
    // čekání = klik na sebe
    const [sx, sy] = tileC(cur[0], cur[1]);
    const isH = hv && hv[0] === cur[0] && hv[1] === cur[1];
    if (isH) { c.fillStyle = 'rgba(140,120,220,0.4)'; A.ell(c, sx, sy + 4, 22, 14); c.fill(); }
  };

  Renderer.prototype.drawPlanningOver = function (c, t) {
    const P = this.planning;
    const st = this.st;
    if (!P) return;
    const me = this.me;
    // předpověď vysavače
    if (st.vac) {
      const path = R.predictVac(st, Math.max(3, P.steps));
      c.save();
      c.strokeStyle = 'rgba(80,170,230,0.75)'; c.lineWidth = 3; c.setLineDash([3, 6]); c.lineCap = 'round';
      c.beginPath();
      const [vx, vy] = tileC(st.vac.x, st.vac.y); c.moveTo(vx, vy + 4);
      for (const [x, y] of path) { const [px, py] = tileC(x, y); c.lineTo(px, py + 4); }
      c.stroke(); c.setLineDash([]);
      path.forEach(([x, y], k) => {
        const [px, py] = tileC(x, y);
        c.fillStyle = 'rgba(80,170,230,0.85)'; A.ell(c, px, py + 4, 8, 8); c.fill();
        c.fillStyle = '#fff'; c.font = '800 11px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(k + 1), px, py + 5);
      });
      c.restore();
    }
    const pts = Renderer.simPlan(st, me, P.plan);
    // stopa
    c.save();
    for (let k = 0; k < P.plan.length; k++) {
      const p = P.plan[k];
      const [x0, y0] = tileC(pts[k][0], pts[k][1]);
      const [x1, y1] = tileC(pts[k + 1][0], pts[k + 1][1]);
      const col = p.a === 'pounce' ? '#ff9640' : p.a === 'laser' ? '#ff3358' : p.a === 'wait' ? '#9b87e0' : '#4fbf75';
      if (p.a === 'walk' || p.a === 'pounce') {
        c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round'; c.setLineDash(p.a === 'pounce' ? [2, 7] : []);
        c.beginPath(); c.moveTo(x0, y0 + 4);
        if (p.a === 'pounce') c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 - 30, x1, y1 + 4); else c.lineTo(x1, y1 + 4);
        c.stroke(); c.setLineDash([]);
      } else if (p.a === 'laser') {
        const [dx, dy] = R.DIRS[p.d];
        let ex = pts[k][0], ey = pts[k][1];
        while (R.catWalkable(st, ex + dx, ey + dy)) { ex += dx; ey += dy; }
        const [lx, ly] = tileC(ex, ey);
        c.strokeStyle = 'rgba(255,51,88,0.7)'; c.lineWidth = 4; c.setLineDash([8, 6]);
        c.beginPath(); c.moveTo(x0, y0 - 20); c.lineTo(lx, ly - 10); c.stroke(); c.setLineDash([]);
      }
      // číslo kroku
      const off = P.plan.slice(0, k).filter((_, j) => pts[j + 1][0] === pts[k + 1][0] && pts[j + 1][1] === pts[k + 1][1]).length;
      const bx = x1 + 18 + off * 6, by = y1 + 18 - off * 6;
      c.fillStyle = col; A.ell(c, bx, by, 10, 10); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#fff'; c.font = '800 12px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(p.a === 'wait' ? 'z' : String(k + 1), bx, by + 1);
    }
    c.restore();
    // duch na konci
    const end = pts[pts.length - 1];
    if (P.plan.length && (end[0] !== st.cats[me].x || end[1] !== st.cats[me].y)) {
      const [x, y] = tileC(end[0], end[1]);
      A.drawCat(c, st.cats[me].kind, x, y + 24, 0.95, { time: t, alpha: 0.45, noShadow: true, facing: this.facing[me] });
    }
  };

  TT.Renderer = Renderer;
})();
