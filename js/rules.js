/* Tichá tlapka – pravidla hry (čistá logika, žádné vykreslování).
 * Hostitel drží stav a vyhodnocuje tahy, host i host druhého hráče jen kreslí. */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});

  const W = 13, H = 9;
  const FLOOR = 0, WALL = 1, BOX = 2, LAMP = 3;
  const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  const DIR_LIST = ['up', 'right', 'down', 'left'];
  const RIGHT_OF = { up: 'right', right: 'down', down: 'left', left: 'up' };
  const LEFT_OF = { up: 'left', left: 'down', down: 'right', right: 'up' };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

  const CFG = {
    steps: 3,          // kroků za tah
    maxTurns: 15,      // pak rozhoduje počet pamlsků / náhlá smrt
    target: 5,         // pamlsků na výhru kola
    lampCooldown: 4,   // po rituálu lampa na pár tahů zhasne
    itemTTL: 6,        // jak dlouho leží šanta/anténa
    signalTurns: 3,    // jak dlouho anténa ukazuje soupeře
    treatCount: 4,     // kolik pamlsků je zároveň na mapě
  };

  /* ---------- náhoda se semínkem (mulberry32, stav uložený v objektu) ---------- */
  function rnd(s) {
    s.rng = (s.rng + 0x6d2b79f5) >>> 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rndInt = (s, n) => Math.floor(rnd(s) * n);
  const rndPick = (s, a) => a[rndInt(s, a.length)];
  function weighted(s, arr) {
    let tot = 0;
    for (const a of arr) tot += a.wt;
    let r = rnd(s) * tot;
    for (const a of arr) { r -= a.wt; if (r <= 0) return a; }
    return arr[arr.length - 1];
  }

  const I = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function tileAt(st, x, y) { return inB(x, y) ? st.tiles[I(x, y)] : WALL; }
  function catWalkable(st, x, y) { return inB(x, y) && st.tiles[I(x, y)] !== WALL; }
  function vacWalkable(st, x, y) { return inB(x, y) && st.tiles[I(x, y)] === FLOOR; }

  function bfsTiles(tiles, sx, sy) {
    const d = new Int16Array(W * H).fill(-1);
    if (!inB(sx, sy) || tiles[I(sx, sy)] === WALL) return d;
    const q = [I(sx, sy)];
    d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], x = c % W, y = (c / W) | 0;
      for (const k of DIR_LIST) {
        const nx = x + DIRS[k][0], ny = y + DIRS[k][1];
        if (!inB(nx, ny)) continue;
        const n = I(nx, ny);
        if (d[n] >= 0 || tiles[n] === WALL) continue;
        d[n] = d[c] + 1;
        q.push(n);
      }
    }
    return d;
  }

  /* ---------- generování bytu (středově souměrné, ať je to fér) ---------- */
  const FURN = [
    { kind: 'sofa', w: 3, h: 1, rot: true, wt: 2 },
    { kind: 'table', w: 2, h: 2, rot: false, wt: 1.6 },
    { kind: 'wardrobe', w: 2, h: 1, rot: true, wt: 1 },
    { kind: 'shelf', w: 2, h: 1, rot: true, wt: 1 },
    { kind: 'plant', w: 1, h: 1, rot: false, wt: 2 },
    { kind: 'armchair', w: 1, h: 1, rot: false, wt: 1.4 },
    { kind: 'tower', w: 1, h: 1, rot: false, wt: 1 },
  ];
  const BOX_SHAPES = [
    [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]],
    [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]],
  ];
  const RUG_COLORS = ['#f6b8c8', '#a9d8e6', '#c6e3a8', '#f7d38a', '#d4bff0'];

  function genMap(seed) {
    const R = { rng: seed >>> 0 };
    const cx = (W - 1) / 2, cy = (H - 1) / 2;
    const starts = [[0, H - 1], [W - 1, 0]];
    const mir = (x, y) => [W - 1 - x, H - 1 - y];

    for (let attempt = 0; attempt < 600; attempt++) {
      const tiles = new Array(W * H).fill(FLOOR);
      const furn = [], clusters = [], rugs = [];
      const reserved = new Set();
      tiles[I(cx, cy)] = LAMP;
      reserved.add(I(cx, cy));
      for (const [sx, sy] of starts) {
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) {
          if (inB(sx + dx, sy + dy)) reserved.add(I(sx + dx, sy + dy));
        }
      }
      const free = (cells) => cells.every(([x, y]) => inB(x, y) && tiles[I(x, y)] === FLOOR && !reserved.has(I(x, y)));
      const disjoint = (a, b) => { const s = new Set(a.map(([x, y]) => I(x, y))); return !b.some(([x, y]) => s.has(I(x, y))); };

      const nF = 3 + rndInt(R, 3);
      let placed = 0;
      for (let tries = 0; placed < nF && tries < 250; tries++) {
        const f = weighted(R, FURN);
        let w = f.w, h = f.h, vert = false;
        if (f.rot && rnd(R) < 0.5) { w = f.h; h = f.w; vert = true; }
        const x = rndInt(R, W - w + 1), y = rndInt(R, H - h + 1);
        const cells = [];
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.push([x + i, y + j]);
        const mcells = cells.map(([a, b]) => mir(a, b));
        if (!free(cells) || !free(mcells) || !disjoint(cells, mcells)) continue;
        for (const [a, b] of cells.concat(mcells)) tiles[I(a, b)] = WALL;
        const v = rndInt(R, 1000);
        furn.push({ kind: f.kind, x, y, w, h, vert, flip: false, v });
        furn.push({ kind: f.kind, x: W - x - w, y: H - y - h, w, h, vert, flip: true, v });
        placed++;
      }

      const nB = 1 + (rnd(R) < 0.55 ? 1 : 0);
      let pb = 0;
      for (let tries = 0; pb < nB && tries < 250; tries++) {
        const sh = rndPick(R, BOX_SHAPES);
        const x = rndInt(R, W), y = rndInt(R, H);
        const cells = sh.map(([a, b]) => [x + a, y + b]);
        const mcells = cells.map(([a, b]) => mir(a, b));
        if (!free(cells) || !free(mcells) || !disjoint(cells, mcells)) continue;
        for (const [a, b] of cells.concat(mcells)) tiles[I(a, b)] = BOX;
        clusters.push(cells, mcells);
        pb++;
      }

      // kontrola: dost místa, všechno propojené, k lampě se dá dojít
      const walk = tiles.filter((t) => t !== WALL).length;
      if (walk < W * H * 0.66) continue;
      const d = bfsTiles(tiles, starts[0][0], starts[0][1]);
      if (tiles.some((t, i) => t !== WALL && d[i] < 0)) continue;
      let lampN = 0;
      for (const k of DIR_LIST) { const nx = cx + DIRS[k][0], ny = cy + DIRS[k][1]; if (inB(nx, ny) && tiles[I(nx, ny)] !== WALL) lampN++; }
      if (lampN < 3) continue;
      // žádná slepá ulička délky 1 vedle startu
      let deadEnds = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (tiles[I(x, y)] === WALL) continue;
        let n = 0;
        for (const k of DIR_LIST) { const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (inB(nx, ny) && tiles[I(nx, ny)] !== WALL) n++; }
        if (n <= 1) deadEnds++;
      }
      if (deadEnds > 4) continue;

      const rw = 2 + rndInt(R, 2), rh = 2;
      const rx = rndInt(R, W - rw + 1), ry = rndInt(R, H - rh + 1);
      const rc = rndPick(R, RUG_COLORS), pat = rndInt(R, 3);
      rugs.push({ x: rx, y: ry, w: rw, h: rh, c: rc, pat });
      rugs.push({ x: W - rx - rw, y: H - ry - rh, w: rw, h: rh, c: rc, pat });

      return { tiles, furn, clusters, rugs, starts, lamp: [cx, cy] };
    }
    throw new Error('Nepodařilo se vygenerovat byt');
  }

  /* ---------- spawn pamlsků a věcí ---------- */
  function occupied(st, x, y) {
    if (st.cats.some((c) => c.x === x && c.y === y)) return true;
    if (st.treats.some((t) => t.x === x && t.y === y)) return true;
    if (st.items.some((t) => t.x === x && t.y === y)) return true;
    if (st.vac && st.vac.x === x && st.vac.y === y) return true;
    return false;
  }

  // Pamlsky padají hlavně tam, kam to mají obě kočky zhruba stejně daleko → závody a přetahovaná.
  function findSpawn(st, fair) {
    const dA = bfsTiles(st.tiles, st.cats[0].x, st.cats[0].y);
    const dB = bfsTiles(st.tiles, st.cats[1].x, st.cats[1].y);
    const levels = fair ? [[1, 2], [2, 2], [3, 1], [99, 1], [99, 0]] : [[99, 2], [99, 1], [99, 0]];
    for (const [band, minD] of levels) {
      const c = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = I(x, y);
        if (st.tiles[i] !== FLOOR || occupied(st, x, y)) continue;
        if (dA[i] < 0 || dB[i] < 0) continue;
        if (dA[i] < minD || dB[i] < minD) continue;
        if (Math.abs(dA[i] - dB[i]) > band) continue;
        c.push([x, y]);
      }
      if (c.length) return rndPick(st, c);
    }
    return null;
  }
  function spawnTreat(st) {
    const p = findSpawn(st, rnd(st) < 0.72);
    if (p) st.treats.push({ x: p[0], y: p[1], id: st.uid++ });
    return !!p;
  }
  function spawnItem(st) {
    const p = findSpawn(st, true);
    if (p) st.items.push({ x: p[0], y: p[1], id: st.uid++, kind: rnd(st) < 0.5 ? 'catnip' : 'antenna', ttl: CFG.itemTTL });
  }

  /* ---------- nové kolo ---------- */
  function newRound(seed, opts) {
    const m = genMap(seed);
    const st = {
      W, H,
      tiles: m.tiles, furn: m.furn, clusters: m.clusters, rugs: m.rugs,
      rng: (seed ^ 0x9e3779b9) >>> 0 || 1,
      lamp: { x: m.lamp[0], y: m.lamp[1], cd: 0 },
      cats: [0, 1].map((i) => ({
        kind: opts.cats[i], x: m.starts[i][0], y: m.starts[i][1],
        treats: 0, stun: 0, laser: false, signal: 0, bonus: 0, bonusNext: 0,
      })),
      treats: [], items: [], vac: null,
      mod: opts.mod || 'none',
      turn: 1, maxTurns: CFG.maxTurns, target: opts.target || CFG.target,
      nextItemIn: 3 + rndInt({ rng: seed }, 2),
      winner: null, sudden: false, timeUp: false, uid: 1,
    };
    // první pamlsky vždycky férově
    for (let i = 0; i < CFG.treatCount; i++) {
      const p = findSpawn(st, true);
      if (p) st.treats.push({ x: p[0], y: p[1], id: st.uid++ });
    }
    if (st.mod === 'vacuum') {
      const p = findSpawn(st, true);
      if (p) st.vac = { x: p[0], y: p[1], dir: rndPick(st, DIR_LIST) };
    }
    return st;
  }

  const stepsFor = (c) => CFG.steps + (c.bonus || 0);

  function sanitizePlan(p) {
    if (!Array.isArray(p)) return [];
    return p.slice(0, 4).map((a) => {
      if (!a || typeof a !== 'object') return { a: 'wait' };
      const act = ['walk', 'pounce', 'wait', 'laser'].includes(a.a) ? a.a : 'wait';
      if (act === 'wait') return { a: 'wait' };
      if (!DIR_LIST.includes(a.d)) return { a: 'wait' };
      return { a: act, d: a.d };
    });
  }

  /* ---------- vysavač ---------- */
  function vacStep(st, v) {
    for (const d of [v.dir, RIGHT_OF[v.dir], LEFT_OF[v.dir], OPP[v.dir]]) {
      const nx = v.x + DIRS[d][0], ny = v.y + DIRS[d][1];
      if (vacWalkable(st, nx, ny)) return { x: nx, y: ny, dir: d };
    }
    return { x: v.x, y: v.y, dir: v.dir };
  }
  function predictVac(st, n) {
    if (!st.vac) return [];
    let v = { x: st.vac.x, y: st.vac.y, dir: st.vac.dir };
    const out = [];
    for (let i = 0; i < n; i++) { v = vacStep(st, v); out.push([v.x, v.y]); }
    return out;
  }

  function clusterIndex(st, x, y) {
    for (let i = 0; i < st.clusters.length; i++) {
      if (st.clusters[i].some(([a, b]) => a === x && b === y)) return i;
    }
    return -1;
  }

  /* ---------- viditelnost (krabice, noc, anténa) ---------- */
  function inLight(st, vx, vy, x, y) {
    const dx = x - vx, dy = y - vy;
    if (dx * dx + dy * dy <= 6.25) return true;
    if (st.lamp.cd === 0) {
      const lx = x - st.lamp.x, ly = y - st.lamp.y;
      if (lx * lx + ly * ly <= 6.25) return true;
    }
    return false;
  }
  // může hráč `viewer` vidět kočku stojící na (x,y)? (vlastní pozici diváka lze přepsat)
  function canSeeAt(st, viewer, x, y, vpos, signal, lampCd) {
    const v = st.cats[viewer];
    const sig = signal == null ? v.signal : signal;
    if (sig > 0) return true;
    if (tileAt(st, x, y) === BOX) return false;
    if (st.mod !== 'night') return true;
    const vx = vpos ? vpos[0] : v.x, vy = vpos ? vpos[1] : v.y;
    const dx = x - vx, dy = y - vy;
    if (dx * dx + dy * dy <= 6.25) return true;
    const cd = lampCd == null ? st.lamp.cd : lampCd;
    if (cd === 0) {
      const lx = x - st.lamp.x, ly = y - st.lamp.y;
      if (lx * lx + ly * ly <= 6.25) return true;
    }
    return false;
  }
  function canSee(st, viewer, target) {
    if (viewer === target) return true;
    const t = st.cats[target];
    return canSeeAt(st, viewer, t.x, t.y);
  }

  /* ---------- vyhodnocení tahu ---------- */
  function snapshot(st) {
    return {
      treats: clone(st.treats),
      items: clone(st.items),
      cats: st.cats.map((c) => ({ x: c.x, y: c.y, treats: c.treats, stun: c.stun, laser: c.laser, signal: c.signal, bonusNext: c.bonusNext })),
      lampCd: st.lamp.cd,
      vac: st.vac ? { x: st.vac.x, y: st.vac.y, dir: st.vac.dir } : null,
      sudden: st.sudden,
    };
  }

  function resolveTurn(st0, plansIn) {
    const st = clone(st0);
    const plans = [sanitizePlan(plansIn[0]), sanitizePlan(plansIn[1])];
    const counts = st.cats.map(stepsFor);
    const nSteps = Math.max(counts[0], counts[1]);
    const steps = [];

    for (let s = 0; s < nSteps && st.winner === null; s++) {
      const rec = { cats: [], vac: null, ev: [] };
      const acts = [0, 1].map((i) => {
        const c = st.cats[i];
        if (s >= counts[i]) return { a: 'none' };
        if (c.stun > 0) { c.stun--; return { a: 'stunned' }; }
        const p = plans[i][s] || { a: 'wait' };
        if (p.a === 'laser' && !c.laser) return { a: 'wait' };
        return p;
      });
      for (let i = 0; i < 2; i++) {
        const c = st.cats[i];
        rec.cats.push({ a: acts[i].a, d: acts[i].d || null, p: [[c.x, c.y]], bump: [null, null], hid0: tileAt(st, c.x, c.y) === BOX });
      }
      const pounceOn = [acts[0].a === 'pounce', acts[1].a === 'pounce'];
      const caught = [false, false], clashStun = [false, false];

      for (let k = 0; k < 2; k++) {
        const movers = [];
        for (let i = 0; i < 2; i++) {
          const c = st.cats[i], a = acts[i];
          let to = null;
          if ((a.a === 'walk' && k === 0) || (a.a === 'pounce' && pounceOn[i])) to = [c.x + DIRS[a.d][0], c.y + DIRS[a.d][1]];
          movers.push({ type: 'cat', id: i, from: [c.x, c.y], to, pounce: a.a === 'pounce' });
        }
        let vm = null;
        if (st.vac && k === 0) {
          const n = vacStep(st, st.vac);
          st.vac.dir = n.dir;
          vm = { type: 'vac', from: [st.vac.x, st.vac.y], to: n.x !== st.vac.x || n.y !== st.vac.y ? [n.x, n.y] : null };
          movers.push(vm);
        } else if (st.vac) {
          movers.push({ type: 'vac', from: [st.vac.x, st.vac.y], to: null }); // stojí, ale dá se do něj skočit
        }
        // nárazy do nábytku
        for (const m of movers) {
          if (m.type === 'cat' && m.to && !catWalkable(st, m.to[0], m.to[1])) {
            rec.cats[m.id].bump[k] = m.to;
            rec.ev.push({ t: 'wall', k, i: m.id });
            if (m.pounce) pounceOn[m.id] = false;
            m.to = null;
          }
        }
        // střety
        for (const m of movers) m.dest = m.to || m.from;
        let changed = true;
        for (let guard = 0; changed && guard < 10; guard++) {
          changed = false;
          for (let a = 0; a < movers.length; a++) {
            for (let b = a + 1; b < movers.length; b++) {
              const A = movers[a], B = movers[b];
              const same = eq(A.dest, B.dest);
              const swap = A.to && B.to && eq(A.to, B.from) && eq(B.to, A.from);
              if (!same && !swap) continue;
              changed = true;
              clash(st, rec, k, A, B, pounceOn, caught, clashStun);
            }
          }
        }
        for (const m of movers) {
          if (m.type === 'cat') { st.cats[m.id].x = m.dest[0]; st.cats[m.id].y = m.dest[1]; }
          else { st.vac.x = m.dest[0]; st.vac.y = m.dest[1]; }
        }
        for (let i = 0; i < 2; i++) rec.cats[i].p.push([st.cats[i].x, st.cats[i].y]);
        if (vm) {
          rec.vac = { p: [vm.from, [st.vac.x, st.vac.y]], bump: vm.bumpTo || null };
          const ti = st.treats.findIndex((t) => t.x === st.vac.x && t.y === st.vac.y);
          if (ti >= 0) { const t = st.treats.splice(ti, 1)[0]; rec.ev.push({ t: 'vacEat', k, at: [t.x, t.y], id: t.id }); }
          const ii = st.items.findIndex((t) => t.x === st.vac.x && t.y === st.vac.y);
          if (ii >= 0) { const t = st.items.splice(ii, 1)[0]; rec.ev.push({ t: 'vacEat', k, at: [t.x, t.y], id: t.id }); }
        }
      }

      // sběr pamlsků, věcí a lampa
      for (let i = 0; i < 2; i++) {
        const c = st.cats[i];
        const ti = st.treats.findIndex((t) => t.x === c.x && t.y === c.y);
        if (ti >= 0) {
          const t = st.treats.splice(ti, 1)[0];
          c.treats++;
          rec.ev.push({ t: 'treat', i, at: [c.x, c.y], id: t.id });
        }
        const ii = st.items.findIndex((t) => t.x === c.x && t.y === c.y);
        if (ii >= 0) {
          const it = st.items.splice(ii, 1)[0];
          if (it.kind === 'catnip') c.bonusNext = 1; else c.signal = CFG.signalTurns;
          rec.ev.push({ t: 'item', i, kind: it.kind, at: [c.x, c.y], id: it.id });
        }
        if (c.x === st.lamp.x && c.y === st.lamp.y && st.lamp.cd === 0 && !c.laser) {
          c.laser = true;
          st.lamp.cd = CFG.lampCooldown;
          rec.ev.push({ t: 'ritual', i });
        }
      }

      // laserové oči (střílí se po pohybu, takže je potřeba odhadnout, kde soupeř skončí)
      for (let i = 0; i < 2; i++) {
        if (acts[i].a !== 'laser') continue;
        const c = st.cats[i];
        c.laser = false;
        const [dx, dy] = DIRS[acts[i].d];
        const cells = [];
        let x = c.x + dx, y = c.y + dy;
        while (inB(x, y) && st.tiles[I(x, y)] !== WALL) { cells.push([x, y]); x += dx; y += dy; }
        const o = st.cats[1 - i];
        const hit = cells.some(([a, b]) => a === o.x && b === o.y);
        let stolen = false;
        if (hit) {
          if (o.treats > 0) { o.treats--; c.treats++; stolen = true; }
          o.stun++;
        }
        rec.ev.push({ t: 'laser', i, d: acts[i].d, from: [c.x, c.y], end: [x, y], hit, stolen });
      }

      // netrefený skok = motá se hlava
      for (let i = 0; i < 2; i++) {
        if (acts[i].a === 'pounce' && !caught[i] && !clashStun[i]) {
          st.cats[i].stun++;
          rec.ev.push({ t: 'miss', i });
        }
      }

      // šustění v krabicích
      for (let i = 0; i < 2; i++) {
        const r = rec.cats[i], c = st.cats[i];
        r.hid1 = tileAt(st, c.x, c.y) === BOX;
        const p0 = r.p[0];
        if (r.hid0 && r.hid1 && (p0[0] !== c.x || p0[1] !== c.y)) rec.ev.push({ t: 'rustle', i, cl: clusterIndex(st, c.x, c.y) });
      }

      // doplnit pamlsky
      for (let g = 0; g < 4 && st.treats.length < CFG.treatCount; g++) {
        const before = st.treats.length;
        spawnTreat(st);
        if (st.treats.length > before) { const t = st.treats[st.treats.length - 1]; rec.ev.push({ t: 'spawn', at: [t.x, t.y], id: t.id }); }
        else break;
      }

      // výhra?
      const a = st.cats[0].treats, b = st.cats[1].treats;
      if (!st.sudden) {
        if (a >= st.target || b >= st.target) {
          if (a !== b) st.winner = a > b ? 0 : 1;
          else { st.sudden = true; rec.ev.push({ t: 'sudden' }); }
        }
      } else if (a !== b) st.winner = a > b ? 0 : 1;

      rec.after = snapshot(st);
      steps.push(rec);
    }

    // konec tahu
    if (st.winner === null) {
      st.turn++;
      if (st.turn > st.maxTurns && !st.sudden) {
        const a = st.cats[0].treats, b = st.cats[1].treats;
        st.timeUp = true;
        if (a !== b) st.winner = a > b ? 0 : 1;
        else st.sudden = true;
      }
    }
    st.lamp.cd = Math.max(0, st.lamp.cd - 1);
    for (const c of st.cats) { c.signal = Math.max(0, c.signal - 1); c.bonus = c.bonusNext; c.bonusNext = 0; }
    for (const it of st.items) it.ttl--;
    st.items = st.items.filter((it) => it.ttl > 0);
    st.nextItemIn--;
    if (st.nextItemIn <= 0) {
      if (!st.items.length) spawnItem(st);
      st.nextItemIn = 4 + rndInt(st, 3);
    }
    return { steps, state: st, plans };
  }

  function clash(st, rec, k, A, B, pounceOn, caught, clashStun) {
    const catA = A.type === 'cat', catB = B.type === 'cat';
    if (catA && catB) {
      const pa = A.pounce && !!A.to, pb = B.pounce && !!B.to;
      if (pa && !pb) doCatch(st, rec, k, A.id, B.id, caught);
      else if (pb && !pa) doCatch(st, rec, k, B.id, A.id, caught);
      else if (pa && pb) {
        for (const X of [A, B]) { st.cats[X.id].stun++; clashStun[X.id] = true; }
        rec.ev.push({ t: 'headbump', k });
      } else rec.ev.push({ t: 'bonk', k });
    } else {
      const C = catA ? A : B;
      const c = st.cats[C.id];
      const lost = c.treats > 0;
      if (lost) c.treats--;
      c.stun++;
      clashStun[C.id] = true;
      st.vac.dir = OPP[st.vac.dir];
      rec.ev.push({ t: 'vac', k, i: C.id, lost });
    }
    for (const X of [A, B]) {
      if (X.to) {
        if (X.type === 'cat') rec.cats[X.id].bump[k] = X.to;
        else X.bumpTo = X.to;
      }
      X.to = null;
      X.dest = X.from;
      if (X.type === 'cat' && X.pounce) pounceOn[X.id] = false;
    }
  }

  function doCatch(st, rec, k, p, v, caught) {
    const P = st.cats[p], V = st.cats[v];
    const stolen = V.treats > 0;
    if (stolen) { V.treats--; P.treats++; }
    V.stun++;
    caught[p] = true;
    rec.ev.push({ t: 'catch', k, by: p, vic: v, stolen });
  }

  /* ---------- jednoduchý bot na trénink ---------- */
  function lineDir(st, x, y, tx, ty) {
    if ((x !== tx && y !== ty) || (x === tx && y === ty)) return null;
    const d = x === tx ? (ty > y ? 'down' : 'up') : (tx > x ? 'right' : 'left');
    const [dx, dy] = DIRS[d];
    let cx = x, cy = y;
    for (;;) {
      cx += dx; cy += dy;
      if (!catWalkable(st, cx, cy)) return null;
      if (cx === tx && cy === ty) return d;
    }
  }
  function pounceToward(st, x, y, tx, ty) {
    const opts = [];
    for (const d of DIR_LIST) {
      const [dx, dy] = DIRS[d];
      const m = [x + dx, y + dy], l = [x + 2 * dx, y + 2 * dy];
      if (!catWalkable(st, m[0], m[1]) || !catWalkable(st, l[0], l[1])) continue;
      const dm = Math.abs(m[0] - tx) + Math.abs(m[1] - ty), dl = Math.abs(l[0] - tx) + Math.abs(l[1] - ty);
      if (Math.min(dm, dl) <= 1) opts.push(d);
    }
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
  }
  function botPlan(st, me) {
    const R = Math.random;
    const c = st.cats[me], o = st.cats[1 - me];
    const n = stepsFor(c);
    const see = canSee(st, me, 1 - me);
    let x = c.x, y = c.y, stun = c.stun, laser = c.laser;
    const plan = [];
    const taken = new Set();
    const goals = st.treats.map((t) => [t.x, t.y, 1]).concat(st.items.map((t) => [t.x, t.y, 0.8]));
    if (st.lamp.cd === 0 && !laser) goals.push([st.lamp.x, st.lamp.y, 0.75]);
    for (let s = 0; s < n; s++) {
      if (stun > 0) { plan.push({ a: 'wait' }); stun--; continue; }
      if (laser && see) {
        const d = lineDir(st, x, y, o.x, o.y);
        if (d && R() < 0.65) { plan.push({ a: 'laser', d }); laser = false; continue; }
      }
      if (see && s === 0 && R() < 0.4) {
        const d = pounceToward(st, x, y, o.x, o.y);
        if (d) { plan.push({ a: 'pounce', d }); x += 2 * DIRS[d][0]; y += 2 * DIRS[d][1]; stun = 1; continue; }
      }
      const dist = bfsTiles(st.tiles, x, y);
      let best = null, bestScore = 1e9;
      for (const g of goals) {
        const key = g[0] + ',' + g[1];
        if (taken.has(key)) continue;
        const dd = dist[I(g[0], g[1])];
        if (dd < 0) continue;
        const sc = dd / g[2] + R() * 1.5;
        if (sc < bestScore) { bestScore = sc; best = g; }
      }
      if (!best || (best[0] === x && best[1] === y)) { plan.push({ a: 'wait' }); if (best) taken.add(best[0] + ',' + best[1]); continue; }
      const dg = bfsTiles(st.tiles, best[0], best[1]);
      let bd = null, bv = dg[I(x, y)];
      const order = DIR_LIST.slice().sort(() => R() - 0.5);
      for (const d of order) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
        if (!catWalkable(st, nx, ny)) continue;
        const v = dg[I(nx, ny)];
        if (v >= 0 && v < bv) { bv = v; bd = d; }
      }
      if (!bd) { plan.push({ a: 'wait' }); continue; }
      plan.push({ a: 'walk', d: bd });
      x += DIRS[bd][0]; y += DIRS[bd][1];
      if (x === best[0] && y === best[1]) taken.add(x + ',' + y);
    }
    return plan;
  }

  TT.Rules = {
    W, H, FLOOR, WALL, BOX, LAMP, DIRS, DIR_LIST, CFG,
    newRound, resolveTurn, sanitizePlan, stepsFor, canSee, canSeeAt, inLight,
    tileAt, catWalkable, predictVac, clusterIndex, bfsTiles, botPlan, genMap,
  };
})();
