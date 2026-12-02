/* Noční loupež – vykreslení bytu pro lupiče (tma) i pro hlídku (celý plán) */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const A = TT.Art, B = TT.Art2, LZ = TT.Loupez;
  const { W, H, FLOOR, WALL, DIRS, I } = LZ;
  const { ell, rr } = A;
  const PI = Math.PI;
  const VISION = 2.9;

  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const RIGHT_OF = { up: 'right', right: 'down', down: 'left', left: 'up' };
  const LEFT_OF = { up: 'left', left: 'down', down: 'right', right: 'up' };
  const DYNAMIC = { fridge: 1, cabinet: 1, bed: 1 };

  function predictVac(N, v, n) {
    if (!v) return [];
    let x = Math.round(v[0]), y = Math.round(v[1]), dir = v[2];
    const free = (xx, yy) => xx >= 0 && yy >= 0 && xx < W && yy < H && N.tiles[I(xx, yy)] === FLOOR && N.roomAt[I(xx, yy)] === N.vac.room && !(xx === N.pel[0] && yy === N.pel[1]);
    const out = [];
    for (let k = 0; k < n; k++) {
      let moved = false;
      for (const d of [dir, RIGHT_OF[dir], LEFT_OF[dir], OPP[dir]]) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
        if (!free(nx, ny)) continue;
        dir = d; x = nx; y = ny; out.push([x, y]); moved = true; break;
      }
      if (!moved) break;
    }
    return out;
  }

  function View(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.N = null;
    this.role = 'lookout';
    this.cat = 'leos';
    this.dyn = null;
    this.fx = [];
    this.time = 0;
    this.explored = null;
    this.static = null;
    this.staticKey = '';
    this.fog = document.createElement('canvas');
    this.resize();
  }

  View.prototype.resize = function () {
    const wrap = this.cv.parentElement;
    if (!wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    this.cw = w; this.ch = h; this.dpr = dpr;
    this.cv.width = Math.floor(w * dpr); this.cv.height = Math.floor(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.static = null;
  };

  View.prototype.setNight = function (N, role, cat) {
    this.N = N;
    this.role = role;
    this.cat = cat;
    this.fx = [];
    this.explored = new Uint8Array(W * H);
    this.static = null;
    this.dyn = null;
  };
  View.prototype.setDyn = function (d) { this.dyn = d; };

  View.prototype.camera = function () {
    const N = this.N;
    if (this.role === 'burglar') {
      const ts = Math.max(44, Math.min(92, Math.min(this.cw / 13, this.ch / 8.2)));
      const d = this.dyn || { x: N.pel[0], y: N.pel[1] };
      let ox = this.cw / 2 - (d.x + 0.5) * ts, oy = this.ch / 2 - (d.y + 0.5) * ts;
      const mapW = W * ts, mapH = H * ts;
      if (mapW > this.cw) ox = Math.min(ts * 1.5, Math.max(this.cw - mapW - ts * 1.5, ox)); else ox = (this.cw - mapW) / 2;
      if (mapH > this.ch) oy = Math.min(ts * 1.5, Math.max(this.ch - mapH - ts * 1.5, oy)); else oy = (this.ch - mapH) / 2;
      return { ts, ox, oy };
    }
    const ts = Math.min((this.cw - 16) / W, (this.ch - 16) / H);
    return { ts, ox: (this.cw - W * ts) / 2, oy: (this.ch - H * ts) / 2 };
  };
  View.prototype.toScreen = function (x, y, cam) { cam = cam || this.camera(); return [cam.ox + (x + 0.5) * cam.ts, cam.oy + (y + 0.5) * cam.ts]; };

  /* ---------------- statická vrstva (podlahy, zdi, nábytek) ---------------- */
  View.prototype.buildStatic = function (ts) {
    const N = this.N;
    const cv = document.createElement('canvas');
    const k = this.dpr;
    cv.width = Math.ceil(W * ts * k); cv.height = Math.ceil(H * ts * k);
    const c = cv.getContext('2d');
    c.setTransform((ts / 64) * k, 0, 0, (ts / 64) * k, 0, 0);
    // podlahy
    N.rooms.forEach((r) => {
      const X = r.x * 64, Y = r.y * 64, Wd = r.w * 64, Hd = r.h * 64;
      if (r.type === 'kitchen') {
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
          for (let q = 0; q < 4; q++) { c.fillStyle = (q === 0 || q === 3) ? '#f6f2ea' : '#dce5ee'; c.fillRect(x * 64 + (q % 2) * 32, y * 64 + (q >> 1) * 32, 32, 32); }
        }
      } else if (r.type === 'bathroom') {
        c.fillStyle = '#d6edf6'; c.fillRect(X, Y, Wd, Hd);
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.5;
        for (let x = X; x <= X + Wd; x += 16) { c.beginPath(); c.moveTo(x, Y); c.lineTo(x, Y + Hd); c.stroke(); }
        for (let y = Y; y <= Y + Hd; y += 16) { c.beginPath(); c.moveTo(X, y); c.lineTo(X + Wd, y); c.stroke(); }
      } else if (r.type === 'bedroom') {
        c.fillStyle = '#e8dcf4'; c.fillRect(X, Y, Wd, Hd);
        c.fillStyle = 'rgba(255,255,255,0.45)';
        for (let y = Y + 10; y < Y + Hd; y += 20) for (let x = X + 10 + ((y / 20) % 2) * 10; x < X + Wd; x += 20) { ell(c, x, y, 1.8, 1.8); c.fill(); }
      } else {
        A.drawFloor(c, X, Y, r.w, r.h, 64);
        if (r.type !== 'living') { c.fillStyle = r.type === 'hall' ? 'rgba(120,70,30,0.10)' : 'rgba(80,120,160,0.08)'; c.fillRect(X, Y, Wd, Hd); }
      }
    });
    // koberec v obýváku
    const lv = N.rooms.find((r) => r.type === 'living');
    if (lv && lv.w >= 5 && lv.h >= 4) A.drawRug(c, { x: lv.x + 1, y: lv.y + 1, w: lv.w - 2, h: lv.h - 2, c: '#f6c6d4', pat: 2 }, 0, 0, 64);
    // mřížka (aby se dalo počítat po políčkách)
    c.strokeStyle = 'rgba(90,60,40,0.10)'; c.lineWidth = 1.2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (N.tiles[I(x, y)] === WALL) continue;
      c.strokeRect(x * 64 + 0.5, y * 64 + 0.5, 63, 63);
    }
    // dveře
    for (const [dx, dy] of N.doors) {
      c.fillStyle = '#e2c49a'; c.fillRect(dx * 64, dy * 64, 64, 64);
      c.fillStyle = 'rgba(120,80,40,0.18)';
      const vertWall = N.tiles[I(dx, dy - 1)] === WALL; // zeď nahoře a dole → průchod vodorovně
      if (vertWall) c.fillRect(dx * 64 + 26, dy * 64, 12, 64); else c.fillRect(dx * 64, dy * 64 + 26, 64, 12);
    }
    // zdi
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (N.tiles[I(x, y)] !== WALL) continue;
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      c.fillStyle = edge ? '#b9a2de' : '#cdb9e8';
      c.fillRect(x * 64, y * 64, 64, 64);
    }
    c.fillStyle = 'rgba(70,40,110,0.22)';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (N.tiles[I(x, y)] !== WALL) continue;
      if (y + 1 < H && N.tiles[I(x, y + 1)] !== WALL) c.fillRect(x * 64, (y + 1) * 64, 64, 7);
      if (x + 1 < W && N.tiles[I(x + 1, y)] !== WALL) c.fillRect((x + 1) * 64, y * 64, 5, 64);
      if (x - 1 >= 0 && N.tiles[I(x - 1, y)] !== WALL) c.fillRect(x * 64 - 5, y * 64, 5, 64);
    }
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (N.tiles[I(x, y)] !== WALL) continue;
      if (y - 1 >= 0 && N.tiles[I(x, y - 1)] !== WALL) c.fillRect(x * 64, y * 64, 64, 4);
    }
    // nábytek (kromě těch, co se mění)
    for (const f of N.furn) if (!DYNAMIC[f.kind]) B.drawPiece(c, f, null);
    this.static = cv;
    this.staticTs = ts;
  };

  /* ---------------- efekty ---------------- */
  View.prototype.addText = function (x, y, text, color, size, life) {
    this.fx.push({ k: 'text', x, y, text, color: color || '#fff', size: size || 22, t0: this.time, life: life || 1.4 });
  };
  View.prototype.addRing = function (x, y, color, big) {
    this.fx.push({ k: 'ring', x, y, color: color || 'rgba(255,170,80,0.9)', t0: this.time, life: 0.9, big: big || 1 });
  };

  /* ---------------- snímek ---------------- */
  View.prototype.frame = function (dt) {
    this.time += dt;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    if (!this.N) return;
    if (!this.cw || !this.ch || this.cv.width < 2) { this.resize(); if (!this.cw || !this.ch) return; }
    const N = this.N, d = this.dyn, t = this.time;
    const cam = this.camera();
    if (!(cam.ts > 1)) return;
    if (!this.static || Math.abs(this.staticTs - cam.ts) > 0.01) this.buildStatic(cam.ts);
    const k = this.dpr;
    c.setTransform(k, 0, 0, k, 0, 0);
    const bg = this.role === 'burglar' ? '#120d26' : '#2b2346';
    c.fillStyle = bg; c.fillRect(0, 0, this.cw, this.ch);
    c.drawImage(this.static, cam.ox, cam.oy, W * cam.ts, H * cam.ts);

    // svět v 64jednotkách
    c.save();
    c.translate(cam.ox, cam.oy);
    c.scale(cam.ts / 64, cam.ts / 64);
    const lookout = this.role === 'lookout';
    if (lookout) this.drawLookoutUnder(c, d, t);
    // dynamický nábytek
    for (const f of N.furn) {
      if (!DYNAMIC[f.kind]) continue;
      let st = null;
      if (f.kind === 'fridge') st = { open: d && d.fo, ham: d && d.av && d.av.ham };
      if (f.kind === 'cabinet') st = { open: d && d.co, fish: d && d.av && d.av.fish };
      if (f.kind === 'bed') st = { sleep: d ? d.sl : 0, ls: d && d.ls, t };
      B.drawPiece(c, f, st);
    }
    // hrnky
    N.cups.forEach((cup, i) => {
      const broken = d && d.cb && d.cb.includes(i);
      if (broken) B.drawCup(c, cup.tx * 64 + 32, cup.ty * 64 + 32, true);
      else {
        const ox = (cup.tx - cup.x) * 22, oy = (cup.ty - cup.y) * 22;
        B.drawCup(c, cup.x * 64 + 32 + ox, cup.y * 64 + 32 + oy, false);
      }
    });
    // pelíšek a donesené věci
    B.drawPelisek(c, N.pel[0] * 64 + 32, N.pel[1] * 64 + 34, t);
    if (d && d.d) d.d.forEach((it, i) => B.drawItem(c, it, N.pel[0] * 64 + 20 + i * 12, N.pel[1] * 64 + 32 - (i % 2) * 6, 0.7));
    // nalezená myška ležící u úkrytu
    if (d && d.tf && d.av && d.av.toy && N.toyHide >= 0) {
      const f = N.furn[N.hides[N.toyHide].f];
      B.drawItem(c, 'toy', (f.x + f.w / 2) * 64, (f.y + f.h) * 64 - 8, 0.9);
    }
    // čidla
    N.sensors.forEach((s, i) => B.drawSensor(c, s.x * 64 + 32, s.y * 64 + 32, s.wall, d && d.so && d.so[i], t));
    // vysavač
    const catX = d ? d.x : N.pel[0], catY = d ? d.y : N.pel[1];
    if (d && d.v) {
      const dist = Math.hypot(d.v[0] - catX, d.v[1] - catY);
      if (lookout || dist <= VISION + 0.3) A.drawVacuum(c, d.v[0] * 64 + 32, d.v[1] * 64 + 34, 1.05, d.v[2], t);
    }
    // kočka-lupič
    if (d) {
      const kind = this.cat;
      const bob = d.sn ? 0 : 0;
      const eyes = d.h ? 'glow' : 'open';
      A.drawCat(c, kind, d.x * 64 + 32, d.y * 64 + 56, 0.95, {
        time: t, facing: d.f === 'left' ? -1 : 1, look: d.f === 'left' ? -1 : d.f === 'right' ? 1 : 0, eyes,
        sy: d.sn ? 0.86 : 1, sx: d.sn ? 1.08 : 1, lift: bob, tilt: d.h ? -0.25 : 0,
      });
      if (d.c) B.drawItem(c, d.c, d.x * 64 + 32 + (d.f === 'left' ? -10 : 10), d.y * 64 + 34, 0.8);
      if (d.h) {
        c.fillStyle = 'rgba(255,190,80,0.25)'; ell(c, d.x * 64 + 32, d.y * 64 + 20, 40, 40); c.fill();
      }
    }
    if (lookout) this.drawLookoutOver(c, d, t);
    c.restore();

    if (this.role === 'burglar') this.drawFog(cam, catX, catY, t);

    // efekty (ve světových souřadnicích → obrazovka)
    const keep = [];
    for (const f of this.fx) {
      const age = t - f.t0;
      if (age > f.life) continue;
      keep.push(f);
      const [sx, sy] = this.toScreen(f.x, f.y, cam);
      const q = age / f.life;
      if (f.k === 'text') {
        c.save();
        c.globalAlpha = q < 0.75 ? 1 : (1 - q) / 0.25;
        c.font = '800 ' + f.size + 'px "Baloo 2", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 4; c.strokeStyle = 'rgba(40,20,60,0.85)';
        const yy = sy - cam.ts * 0.6 - age * 24;
        c.strokeText(f.text, sx, yy);
        c.fillStyle = f.color; c.fillText(f.text, sx, yy);
        c.restore();
      } else if (f.k === 'ring') {
        c.save();
        c.globalAlpha = 1 - q;
        c.strokeStyle = f.color; c.lineWidth = 3;
        c.beginPath(); c.arc(sx, sy, cam.ts * (0.3 + q * 1.4 * f.big), 0, PI * 2); c.stroke();
        c.restore();
      }
    }
    this.fx = keep;
  };

  View.prototype.drawFog = function (cam, cx, cy, t) {
    const N = this.N, d = this.dyn;
    // prozkoumaná políčka
    const r2 = VISION * VISION;
    for (let y = Math.max(0, Math.floor(cy - VISION)); y <= Math.min(H - 1, Math.ceil(cy + VISION)); y++) {
      for (let x = Math.max(0, Math.floor(cx - VISION)); x <= Math.min(W - 1, Math.ceil(cx + VISION)); x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) this.explored[I(x, y)] = 1;
      }
    }
    const f = this.fog;
    if (f.width !== this.cv.width || f.height !== this.cv.height) { f.width = this.cv.width; f.height = this.cv.height; }
    const c = f.getContext('2d');
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.cw, this.ch);
    c.fillStyle = 'rgba(10,7,28,0.97)';
    c.fillRect(0, 0, this.cw, this.ch);
    // prozkoumané = trochu průhlednější (pamatuje si, kudy šla)
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 0; i < W * H; i++) {
      if (!this.explored[i]) continue;
      const x = i % W, y = (i / W) | 0;
      c.fillRect(cam.ox + x * cam.ts, cam.oy + y * cam.ts, cam.ts + 0.5, cam.ts + 0.5);
    }
    const hole = (wx, wy, r) => {
      const [sx, sy] = this.toScreen(wx, wy, cam);
      const g = c.createRadialGradient(sx, sy, r * cam.ts * 0.55, sx, sy, r * cam.ts);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(sx, sy, r * cam.ts, 0, PI * 2); c.fill();
    };
    hole(cx, cy, VISION + 0.4);
    N.sensors.forEach((s, i) => { if (d && d.so && d.so[i]) hole(s.x, s.y, 2.4); });
    c.globalCompositeOperation = 'source-over';
    const m = this.ctx;
    m.save(); m.setTransform(1, 0, 0, 1, 0, 0); m.drawImage(f, 0, 0); m.restore();
  };

  /* ---------------- překryvy pro hlídku ---------------- */
  View.prototype.drawLookoutUnder = function (c, d, t) {
    const N = this.N;
    // vrzající prkna
    for (const i of N.creak) {
      const x = (i % W) * 64, y = ((i / W) | 0) * 64;
      c.fillStyle = 'rgba(255,140,60,0.28)'; c.fillRect(x + 2, y + 2, 60, 60);
      c.strokeStyle = 'rgba(200,80,20,0.85)'; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(x + 12, y + 20); c.lineTo(x + 26, y + 30); c.lineTo(x + 22, y + 40); c.lineTo(x + 40, y + 46); c.lineTo(x + 52, y + 40); c.stroke();
    }
    // zóny čidel
    N.sensors.forEach((s, k) => {
      c.fillStyle = d && d.so && d.so[k] ? 'rgba(255,220,90,0.35)' : 'rgba(255,220,90,0.16)';
      for (const i of s.zone) c.fillRect((i % W) * 64 + 3, ((i / W) | 0) * 64 + 3, 58, 58);
      c.strokeStyle = 'rgba(220,170,20,0.9)'; c.lineWidth = 2.5; c.setLineDash([7, 6]);
      for (const i of s.zone) c.strokeRect((i % W) * 64 + 4, ((i / W) | 0) * 64 + 4, 56, 56);
      c.setLineDash([]);
    });
  };

  View.prototype.drawLookoutOver = function (c, d, t) {
    const N = this.N;
    const badge = (x, y, text, bg, fg) => {
      c.save();
      c.font = '800 20px "Baloo 2", system-ui, sans-serif';
      const w = c.measureText(text).width + 18;
      c.fillStyle = bg; rr(c, x - w / 2, y - 15, w, 30, 15); c.fill();
      c.fillStyle = fg || '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1);
      c.restore();
    };
    // názvy místností
    c.save();
    c.font = '800 26px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
    N.rooms.forEach((r) => {
      c.fillStyle = 'rgba(70,45,110,0.38)';
      c.fillText(r.name.toUpperCase(), (r.x + r.w / 2) * 64, r.y * 64 + 6);
    });
    c.restore();
    // cesta vysavače
    if (d && d.v) {
      const path = predictVac(N, d.v, 5);
      c.save();
      c.strokeStyle = 'rgba(70,160,230,0.85)'; c.lineWidth = 5; c.setLineDash([4, 10]); c.lineCap = 'round';
      c.beginPath(); c.moveTo(d.v[0] * 64 + 32, d.v[1] * 64 + 32);
      for (const [x, y] of path) c.lineTo(x * 64 + 32, y * 64 + 32);
      c.stroke(); c.setLineDash([]);
      c.restore();
    }
    const has = (it) => N.items.includes(it) && !(d && d.d && d.d.includes(it));
    // cíle
    if (has('ham')) { const f = N.furn[N.fridge]; badge(f.x * 64 + 32, f.y * 64 - 4, d && d.fo ? 'šunka ✓' : 'šunka · magnetky', '#e86f8a'); }
    if (has('fish') && N.cabinet >= 0) { const f = N.furn[N.cabinet]; badge(f.x * 64 + 32, f.y * 64 - 4, d && d.co ? 'rybičky ✓' : 'rybičky · kód', '#4d8fe8'); }
    if (N.items.includes('toy')) {
      N.hides.forEach((h, i) => {
        const f = N.furn[h.f];
        const cx = (f.x + f.w / 2) * 64, cy = (f.y + f.h / 2) * 64;
        if (i === N.toyHide && has('toy') && !(d && d.tf)) {
          c.save();
          c.strokeStyle = '#e8304f'; c.lineWidth = 9; c.lineCap = 'round';
          c.beginPath(); c.moveTo(cx - 16, cy - 16); c.lineTo(cx + 16, cy + 16); c.moveTo(cx + 16, cy - 16); c.lineTo(cx - 16, cy + 16); c.stroke();
          c.restore();
          badge(cx, cy - 34, 'myška ' + h.label.split(' (')[0], '#e8304f');
        } else if (d && d.se && d.se.includes(i) && i !== N.toyHide) {
          badge(cx, cy, 'prázdné', 'rgba(90,80,110,0.75)');
        }
      });
    }
    badge(N.pel[0] * 64 + 32, N.pel[1] * 64 - 6, 'pelíšek', '#8a63d2');
    // páníček – zzz / !
    const bedF = N.furn.find((f) => f.kind === 'bed');
    if (bedF && d) {
      const bx = (bedF.x + bedF.w / 2) * 64, by = bedF.y * 64 + 10;
      c.save();
      c.font = '800 ' + (d.ls ? 34 : 24) + 'px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center';
      if (d.ls) { c.fillStyle = '#ff5a5a'; c.fillText('!', bx + 30 + Math.sin(t * 20) * 2, by); }
      else { c.fillStyle = 'rgba(120,100,200,0.85)'; for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i / 3) % 1; c.globalAlpha = 1 - q; c.fillText('z', bx + 26 + q * 18, by - q * 30); } }
      c.restore();
    }
    // kroužek kolem lupiče
    if (d) {
      c.save();
      c.strokeStyle = 'rgba(255,255,255,' + (0.6 + Math.sin(t * 5) * 0.3) + ')'; c.lineWidth = 4;
      ell(c, d.x * 64 + 32, d.y * 64 + 54, 26, 9); c.stroke();
      c.restore();
    }
  };

  LZ.View = View;
  LZ.predictVac = predictVac;
})();
