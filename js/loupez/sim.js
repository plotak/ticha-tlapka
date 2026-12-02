/* Noční loupež – simulace noci. Běží u toho, kdo se plíží (lupič); hlídce posílá snímky stavu. */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const LZ = TT.Loupez;
  const { W, H, FLOOR, DIRS, I } = LZ;

  const NOISE = { creak: 12, creakSneak: 5, cup: 24, vac: 28, wrong: 15, swap: 1.5, search: 9, sensor: 6 };
  const WALK_T = 0.19, SNEAK_T = 0.38, VAC_T = 0.5;
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const RIGHT_OF = { up: 'right', right: 'down', down: 'left', left: 'up' };
  const LEFT_OF = { up: 'left', left: 'down', down: 'right', right: 'up' };

  function Sim(night, cat, hooks) {
    const n = night;
    this.n = n;
    this.cat = cat;
    this.hooks = hooks || {};
    this.x = n.pel[0]; this.y = n.pel[1];
    this.px = this.x; this.py = this.y;
    this.move = null;
    this.facing = 'down';
    this.sneak = false;
    this.carry = null;
    this.delivered = [];
    this.fridgeOpen = false; this.cabinetOpen = false; this.toyFound = false;
    this.avail = { ham: false, fish: false, toy: false };
    this.sleep = 0; this.ls = false; this.lsT = 0; this.nextLs = 22 + Math.random() * 14;
    this.time = n.time;
    this.hyp = 0; this.stun = 0;
    this.cupsBroken = [];
    this.sensorCd = n.sensors.map(() => 0);
    this.creak = new Set(n.creak);
    this.mag = n.magnets.start.slice();
    this.kp = 0;
    this.searched = [];
    this.vac = n.vac ? { x: n.vac.x, y: n.vac.y, px: n.vac.x, py: n.vac.y, dir: n.vac.dir, room: n.vac.room, mv: null, wait: 0.4 } : null;
    this.vacBumpCd = 0;
    this.mumbleT = 3;
    this.ended = false;
    this.stats = { creaks: 0, maxSleep: 0, wrong: 0, time: 0 };
    this.seq = 0;
    this.blocked = new Set();
    for (const f of n.furn) for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) this.blocked.add(I(x, y));
  }

  Sim.prototype.walk = function (x, y) {
    return x >= 0 && y >= 0 && x < W && y < H && this.n.tiles[I(x, y)] === FLOOR;
  };
  Sim.prototype.emit = function (t, data) {
    const e = Object.assign({ t, id: ++this.seq }, data || {});
    if (this.hooks.onEvent) this.hooks.onEvent(e);
    return e;
  };
  Sim.prototype.noise = function (n, reason, at) {
    if (this.ended) return;
    const mult = this.ls ? 2.5 : 1;
    this.sleep = Math.min(100, this.sleep + n * mult);
    this.stats.maxSleep = Math.max(this.stats.maxSleep, this.sleep);
    this.emit('noise', { n: Math.round(n * mult), r: reason, at: at || [this.x, this.y], ls: this.ls });
    if (this.sleep >= 100) this.end('caught');
  };
  Sim.prototype.end = function (result) {
    if (this.ended) return;
    this.ended = true;
    this.stats.time = Math.round(this.stats.time);
    this.stats.maxSleep = Math.round(this.stats.maxSleep);
    this.emit('end', { result, stats: this.stats });
    if (this.hooks.onEnd) this.hooks.onEnd(result, this.stats);
  };

  Sim.prototype.vacTileFree = function (x, y) {
    const n = this.n;
    if (!this.walk(x, y)) return false;
    if (n.roomAt[I(x, y)] !== this.vac.room) return false;
    if (x === n.pel[0] && y === n.pel[1]) return false;
    return true;
  };
  Sim.prototype.catTiles = function () {
    const t = [[this.x, this.y]];
    if (this.move) t.push([this.move.tx, this.move.ty]);
    return t;
  };

  Sim.prototype.update = function (dt, input) {
    if (this.ended) return;
    input = input || {};
    this.time -= dt;
    this.stats.time += dt;
    if (this.time <= 0) { this.time = 0; this.end('alarm'); return; }

    // páníček
    this.sleep = Math.max(0, this.sleep - 1.8 * dt);
    if (this.ls) {
      this.lsT -= dt;
      if (this.lsT <= 0) { this.ls = false; this.nextLs = 18 + Math.random() * 22; this.emit('ls', { on: false }); }
    } else {
      this.nextLs -= dt;
      if (this.nextLs <= 0) { this.ls = true; this.lsT = 5.5 + Math.random() * 3; this.emit('ls', { on: true }); }
    }
    if (this.sleep > 60) {
      this.mumbleT -= dt;
      if (this.mumbleT <= 0) { this.emit('mumble', { s: Math.round(this.sleep) }); this.mumbleT = 3.2 + Math.random() * 2.5; }
    }
    for (let k = 0; k < this.sensorCd.length; k++) this.sensorCd[k] = Math.max(0, this.sensorCd[k] - dt);
    this.vacBumpCd = Math.max(0, this.vacBumpCd - dt);
    if (this.hyp > 0) this.hyp = Math.max(0, this.hyp - dt);
    if (this.stun > 0) this.stun = Math.max(0, this.stun - dt);

    this.updateVac(dt);
    if (this.ended) return;

    // pohyb kočky
    this.sneak = !!input.sneak;
    if (this.move) {
      this.move.t += dt;
      const f = Math.min(1, this.move.t / this.move.dur);
      this.px = this.move.fx + (this.move.tx - this.move.fx) * f;
      this.py = this.move.fy + (this.move.ty - this.move.fy) * f;
      if (f >= 1) {
        this.x = this.move.tx; this.y = this.move.ty;
        const sn = this.move.sneak;
        this.move = null;
        this.arrive(sn);
      }
    }
    if (!this.move && !input.busy && this.hyp <= 0 && this.stun <= 0 && input.dir) {
      this.facing = input.dir;
      const tx = this.x + DIRS[input.dir][0], ty = this.y + DIRS[input.dir][1];
      if (this.vac && (Math.round(this.vac.px) === tx && Math.round(this.vac.py) === ty || (this.vac.mv && this.vac.mv.tx === tx && this.vac.mv.ty === ty))) {
        this.vacBump();
      } else if (this.walk(tx, ty)) {
        this.move = { fx: this.x, fy: this.y, tx, ty, t: 0, dur: this.sneak ? SNEAK_T : WALK_T, sneak: this.sneak };
      }
    }
    if (!this.move) { this.px = this.x; this.py = this.y; }
  };

  Sim.prototype.vacBump = function () {
    if (this.vacBumpCd > 0) return;
    this.vacBumpCd = 1.6;
    this.stun = 0.8;
    this.vac.dir = OPP[this.vac.dir];
    this.emit('vac', { at: [Math.round(this.vac.px), Math.round(this.vac.py)] });
    this.noise(NOISE.vac, 'vac');
  };

  Sim.prototype.updateVac = function (dt) {
    const v = this.vac;
    if (!v) return;
    if (v.mv) {
      v.mv.t += dt;
      const f = Math.min(1, v.mv.t / VAC_T);
      v.px = v.mv.fx + (v.mv.tx - v.mv.fx) * f;
      v.py = v.mv.fy + (v.mv.ty - v.mv.fy) * f;
      if (f >= 1) { v.x = v.mv.tx; v.y = v.mv.ty; v.mv = null; v.wait = 0.12; }
      return;
    }
    v.wait -= dt;
    if (v.wait > 0) return;
    for (const d of [v.dir, RIGHT_OF[v.dir], LEFT_OF[v.dir], OPP[v.dir]]) {
      const nx = v.x + DIRS[d][0], ny = v.y + DIRS[d][1];
      if (!this.vacTileFree(nx, ny)) continue;
      v.dir = d;
      if (this.catTiles().some(([cx, cy]) => cx === nx && cy === ny)) { this.vacBump(); v.wait = 0.6; return; }
      v.mv = { fx: v.x, fy: v.y, tx: nx, ty: ny, t: 0 };
      return;
    }
    v.wait = 0.5;
  };

  Sim.prototype.arrive = function (sneak) {
    const n = this.n;
    const i = I(this.x, this.y);
    if (this.creak.has(i)) {
      this.stats.creaks++;
      this.emit('creak', { at: [this.x, this.y], sn: sneak });
      this.noise(sneak ? NOISE.creakSneak : NOISE.creak, 'creak', [this.x, this.y]);
    }
    n.sensors.forEach((s, k) => {
      if (this.sensorCd[k] > 0 || !s.zone.includes(i)) return;
      this.sensorCd[k] = 12;
      this.emit('sensor', { k, leos: this.cat === 'leos' });
      if (this.cat === 'leos') this.hyp = 3.2;
      this.noise(NOISE.sensor, 'sensor', [s.x, s.y]);
    });
    if (this.cat === 'antena' && !sneak) {
      n.cups.forEach((c, k) => {
        if (this.cupsBroken.includes(k) || c.tx !== this.x || c.ty !== this.y) return;
        this.cupsBroken.push(k);
        this.emit('cup', { k, at: [c.x, c.y] });
        this.noise(NOISE.cup, 'cup', [c.x, c.y]);
      });
    }
  };

  /* ---------------- interakce ---------------- */
  Sim.prototype.adjacentFurn = function (fi) {
    const f = this.n.furn[fi];
    if (!f) return false;
    const x = this.x, y = this.y;
    const inX = x >= f.x && x < f.x + f.w, inY = y >= f.y && y < f.y + f.h;
    return (inX && (y === f.y - 1 || y === f.y + f.h)) || (inY && (x === f.x - 1 || x === f.x + f.w));
  };
  // co by se stalo po stisku E
  Sim.prototype.target = function () {
    const n = this.n;
    if (this.move) return null;
    if (this.x === n.pel[0] && this.y === n.pel[1] && this.carry) return { k: 'drop', text: 'položit do pelíšku' };
    const has = (it) => n.items.includes(it);
    if (has('ham') && n.fridge >= 0 && this.adjacentFurn(n.fridge) && !this.delivered.includes('ham') && this.carry !== 'ham') {
      if (!this.fridgeOpen) return { k: 'magnets', text: 'lednička – magnetky' };
      if (this.avail.ham) return this.carry ? { k: 'full', text: 'v puse už něco máš' } : { k: 'take', item: 'ham', text: 'vzít šunku' };
    }
    if (has('fish') && n.cabinet >= 0 && this.adjacentFurn(n.cabinet) && !this.delivered.includes('fish') && this.carry !== 'fish') {
      if (!this.cabinetOpen) return { k: 'keypad', text: 'skříňka – kódový zámek' };
      if (this.avail.fish) return this.carry ? { k: 'full', text: 'v puse už něco máš' } : { k: 'take', item: 'fish', text: 'vzít rybičky' };
    }
    if (has('toy') && !this.delivered.includes('toy') && this.carry !== 'toy') {
      for (let h = 0; h < n.hides.length; h++) {
        if (!this.adjacentFurn(n.hides[h].f)) continue;
        if (this.toyFound && h === n.toyHide && this.avail.toy) return this.carry ? { k: 'full', text: 'v puse už něco máš' } : { k: 'take', item: 'toy', text: 'vzít myšku' };
        if (!this.searched.includes(h)) return { k: 'search', h, text: 'hrabat ' + n.hides[h].label.split(' (')[0] };
      }
    }
    return null;
  };
  Sim.prototype.interact = function () {
    if (this.ended || this.hyp > 0) return null;
    const tg = this.target();
    if (!tg) return null;
    if (tg.k === 'drop') {
      const it = this.carry;
      this.carry = null;
      this.delivered.push(it);
      this.emit('drop', { item: it });
      if (this.n.items.every((x) => this.delivered.includes(x))) this.end('win');
      return tg;
    }
    if (tg.k === 'take') {
      this.carry = tg.item;
      this.avail[tg.item] = false;
      this.emit('take', { item: tg.item });
      return tg;
    }
    if (tg.k === 'search') {
      this.searched.push(tg.h);
      const found = tg.h === this.n.toyHide;
      this.emit('search', { h: tg.h, found });
      if (found) {
        this.toyFound = true;
        if (!this.carry) { this.carry = 'toy'; this.emit('take', { item: 'toy' }); } else this.avail.toy = true;
      } else this.noise(NOISE.search, 'search');
      return Object.assign({ found }, tg);
    }
    return tg; // magnets / keypad → otevře panel
  };

  Sim.prototype.magSwap = function (a, b) {
    if (this.ended || this.fridgeOpen || a === b) return false;
    const t = this.mag[a]; this.mag[a] = this.mag[b]; this.mag[b] = t;
    this.emit('swap', {});
    this.noise(NOISE.swap, 'swap');
    const ok = this.mag.every((v, i) => v === this.n.magnets.answer[i]);
    if (ok && !this.ended) {
      this.fridgeOpen = true;
      this.emit('open', { what: 'fridge' });
      if (!this.carry) { this.carry = 'ham'; this.emit('take', { item: 'ham' }); } else this.avail.ham = true;
    }
    return ok;
  };
  Sim.prototype.keyPress = function (i) {
    if (this.ended || this.cabinetOpen) return null;
    const code = this.n.keypad.code;
    if (i === code[this.kp]) {
      this.kp++;
      if (this.kp >= code.length) {
        this.cabinetOpen = true;
        this.emit('open', { what: 'cabinet' });
        if (!this.carry) { this.carry = 'fish'; this.emit('take', { item: 'fish' }); } else this.avail.fish = true;
        return 'open';
      }
      return 'ok';
    }
    this.kp = 0;
    this.stats.wrong++;
    this.emit('wrong', {});
    this.noise(NOISE.wrong, 'wrong');
    return 'wrong';
  };

  Sim.prototype.snapshot = function () {
    const v = this.vac;
    return {
      x: +this.px.toFixed(2), y: +this.py.toFixed(2), f: this.facing, c: this.carry,
      sl: Math.round(this.sleep * 10) / 10, ls: this.ls, t: Math.round(this.time * 10) / 10,
      h: this.hyp > 0, sn: this.sneak,
      v: v ? [+v.px.toFixed(2), +v.py.toFixed(2), v.dir] : null,
      d: this.delivered.slice(), fo: this.fridgeOpen, co: this.cabinetOpen, tf: this.toyFound,
      cb: this.cupsBroken.slice(), so: this.sensorCd.map((c) => c > 8), se: this.searched.slice(),
      av: Object.assign({}, this.avail),
    };
  };

  TT.Loupez.Sim = Sim;
  TT.Loupez.NOISE = NOISE;
})();
