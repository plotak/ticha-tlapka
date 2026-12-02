/* Noční loupež – generování bytu, nocí a hádanek (deterministicky ze semínka) */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});

  const W = 22, H = 14;
  const FLOOR = 0, WALL = 1, FURN = 3;
  const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  const DL = ['up', 'right', 'down', 'left'];

  function rnd(s) {
    s.rng = (s.rng + 0x6d2b79f5) >>> 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rndInt = (s, n) => Math.floor(rnd(s) * Math.max(1, n));
  const pick = (s, a) => a[rndInt(s, a.length)];
  function shuffle(s, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rndInt(s, i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const I = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  /* ---------------- týden ---------------- */
  // magnets: [sloupce, řádky, obtížnost], keypad: [délka kódu, obtížnost]
  const NIGHTS = [
    { day: 'Pondělí', items: ['ham'], magnets: [3, 2, 0], keypad: null, creak: 0.07, vac: false, sensors: 0, cups: 1, time: 210 },
    { day: 'Úterý', items: ['ham', 'fish'], magnets: [3, 2, 0], keypad: [3, 0], creak: 0.09, vac: false, sensors: 1, cups: 1, time: 270 },
    { day: 'Středa', items: ['ham', 'toy'], magnets: [3, 2, 1], keypad: null, creak: 0.10, vac: true, sensors: 1, cups: 2, time: 270 },
    { day: 'Čtvrtek', items: ['ham', 'fish', 'toy'], magnets: [3, 2, 1], keypad: [3, 1], creak: 0.11, vac: false, sensors: 1, cups: 2, time: 340 },
    { day: 'Pátek', items: ['ham', 'fish', 'toy'], magnets: [3, 3, 1], keypad: [3, 1], creak: 0.12, vac: true, sensors: 2, cups: 2, time: 350 },
    { day: 'Sobota', items: ['ham', 'fish', 'toy'], magnets: [3, 3, 1], keypad: [4, 2], creak: 0.13, vac: true, sensors: 2, cups: 2, time: 350 },
    { day: 'Neděle', items: ['ham', 'fish', 'toy'], magnets: [3, 3, 2], keypad: [4, 2], creak: 0.15, vac: true, sensors: 2, cups: 3, time: 330 },
  ];

  const ROOM_NAMES = { living: 'Obývák', kitchen: 'Kuchyň', bedroom: 'Ložnice', bathroom: 'Koupelna', hall: 'Chodba', study: 'Pracovna' };
  const ITEM_INFO = {
    ham: { name: 'šunka', where: 'v ledničce' },
    fish: { name: 'rybičky', where: 've skříňce' },
    toy: { name: 'myška', where: 'schovaná pod nábytkem' },
  };

  /* ---------------- symboly pro hádanky ---------------- */
  const SHAPES = ['heart', 'star', 'moon', 'drop', 'circle', 'square', 'triangle', 'fish', 'paw', 'flower', 'leaf', 'bolt'];
  const SHAPE_NAMES = { heart: 'srdce', star: 'hvězda', moon: 'měsíc', drop: 'kapka', circle: 'kolečko', square: 'čtverec', triangle: 'trojúhelník', fish: 'ryba', paw: 'tlapka', flower: 'kytka', leaf: 'list', bolt: 'blesk' };
  const COLORS = ['r', 'b', 'g', 'y', 'p'];
  const symKey = (m) => m.s + '|' + m.c + '|' + m.p;

  function genMagnets(R, cols, rows, d) {
    const N = cols * rows;
    const mags = [];
    const seen = new Set();
    const add = (m) => { const k = symKey(m); if (seen.has(k)) return false; seen.add(k); mags.push(m); return true; };
    if (d === 0) {
      for (const s of shuffle(R, SHAPES).slice(0, N)) add({ s, c: pick(R, COLORS), p: 0 });
    } else if (d === 1) {
      const shapes = shuffle(R, SHAPES).slice(0, Math.ceil(N / 2) + 1);
      const colors = shuffle(R, COLORS).slice(0, 3);
      for (let g = 0; mags.length < N && g < 500; g++) add({ s: pick(R, shapes), c: pick(R, colors), p: 0 });
    } else {
      const shapes = shuffle(R, SHAPES).slice(0, 3);
      const colors = shuffle(R, COLORS).slice(0, 3);
      for (let g = 0; mags.length < N && g < 800; g++) add({ s: pick(R, shapes), c: pick(R, colors), p: rndInt(R, 3) });
    }
    const idx = mags.map((_, i) => i);
    const answer = shuffle(R, idx);
    let start = shuffle(R, idx);
    for (let g = 0; g < 50; g++) {
      const wrong = start.filter((v, i) => v !== answer[i]).length;
      if (wrong >= Math.ceil(N * 0.7)) break;
      start = shuffle(R, idx);
    }
    return { cols, rows, mags, answer, start };
  }

  function genKeypad(R, len, d) {
    const n = len >= 4 ? 12 : 9;
    const btns = [];
    const seen = new Set();
    const add = (m) => { const k = symKey(m); if (seen.has(k)) return false; seen.add(k); btns.push(m); return true; };
    const target = [];
    const shapes = shuffle(R, SHAPES);
    for (let i = 0; i < len; i++) {
      const m = { s: shapes[i], c: pick(R, COLORS), p: d >= 2 ? rndInt(R, 3) : 0 };
      add(m);
      target.push(symKey(m));
    }
    // zrádné podobné symboly
    for (let i = 0; i < len && btns.length < n; i++) {
      const t = btns[i];
      if (d >= 1) add({ s: t.s, c: pick(R, COLORS.filter((c) => c !== t.c)), p: t.p });
      if (d >= 2 && btns.length < n) add({ s: t.s, c: t.c, p: (t.p + 1 + rndInt(R, 2)) % 3 });
      if (btns.length < n) add({ s: pick(R, SHAPES.filter((s) => s !== t.s)), c: t.c, p: d >= 2 ? rndInt(R, 3) : 0 });
    }
    for (let g = 0; btns.length < n && g < 500; g++) add({ s: pick(R, SHAPES), c: pick(R, COLORS), p: d >= 2 ? rndInt(R, 3) : 0 });
    const buttons = shuffle(R, btns);
    const code = target.map((k) => buttons.findIndex((b) => symKey(b) === k));
    return { buttons, code, cols: n === 12 ? 4 : 3 };
  }

  /* ---------------- rozdělení bytu na místnosti ---------------- */
  function bsp(R) {
    const tiles = new Array(W * H).fill(FLOOR);
    for (let x = 0; x < W; x++) { tiles[I(x, 0)] = WALL; tiles[I(x, H - 1)] = WALL; }
    for (let y = 0; y < H; y++) { tiles[I(0, y)] = WALL; tiles[I(W - 1, y)] = WALL; }
    const rects = [{ x: 1, y: 1, w: W - 2, h: H - 2 }];
    const doors = [];
    const target = 5 + (rnd(R) < 0.45 ? 1 : 0);
    for (let guard = 0; rects.length < target && guard < 40; guard++) {
      rects.sort((a, b) => b.w * b.h - a.w * a.h);
      let done = false;
      for (let ri = 0; ri < rects.length && !done; ri++) {
        const r = rects[ri];
        const canV = r.w >= 9, canH = r.h >= 7;
        if (!canV && !canH) continue;
        const ratio = r.w / r.h;
        const vert = canV && (!canH || ratio > 1.3 || (ratio > 0.8 && rnd(R) < 0.5));
        for (let attempt = 0; attempt < 8 && !done; attempt++) {
          if (vert) {
            const wx = r.x + 4 + rndInt(R, r.w - 8);
            if (doors.some((d) => d[0] === wx && (d[1] === r.y - 1 || d[1] === r.y + r.h))) continue;
            for (let y = r.y; y < r.y + r.h; y++) tiles[I(wx, y)] = WALL;
            const dy = r.y + 1 + rndInt(R, r.h - 2);
            tiles[I(wx, dy)] = FLOOR;
            doors.push([wx, dy]);
            rects.splice(ri, 1, { x: r.x, y: r.y, w: wx - r.x, h: r.h }, { x: wx + 1, y: r.y, w: r.x + r.w - wx - 1, h: r.h });
            done = true;
          } else {
            const wy = r.y + 3 + rndInt(R, r.h - 6);
            if (doors.some((d) => d[1] === wy && (d[0] === r.x - 1 || d[0] === r.x + r.w))) continue;
            for (let x = r.x; x < r.x + r.w; x++) tiles[I(x, wy)] = WALL;
            const dx = r.x + 1 + rndInt(R, r.w - 2);
            tiles[I(dx, wy)] = FLOOR;
            doors.push([dx, wy]);
            rects.splice(ri, 1, { x: r.x, y: r.y, w: r.w, h: wy - r.y }, { x: r.x, y: wy + 1, w: r.w, h: r.y + r.h - wy - 1 });
            done = true;
          }
        }
      }
      if (!done) break;
    }
    return { tiles, rects, doors };
  }

  function bfs(tiles, sx, sy, passable) {
    const d = new Int16Array(W * H).fill(-1);
    if (!passable(sx, sy)) return d;
    const q = [I(sx, sy)];
    d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], x = c % W, y = (c / W) | 0;
      for (const k of DL) {
        const nx = x + DIRS[k][0], ny = y + DIRS[k][1];
        if (!inB(nx, ny) || !passable(nx, ny)) continue;
        const n = I(nx, ny);
        if (d[n] >= 0) continue;
        d[n] = d[c] + 1;
        q.push(n);
      }
    }
    return d;
  }

  const PIECES = {
    living: [['sofa', 3, 1, 1], ['tvstand', 2, 1, 1], ['table', 2, 2, 0], ['armchair', 1, 1, 1], ['plant', 1, 1, 1], ['shelf', 2, 1, 1]],
    kitchen: [['fridge', 1, 1, 1], ['counter', 3, 1, 1], ['cabinet', 1, 1, 1], ['ktable', 2, 2, 0], ['plant', 1, 1, 1]],
    bedroom: [['bed', 2, 3, 1], ['wardrobe', 2, 1, 1], ['nightstand', 1, 1, 1], ['plant', 1, 1, 1], ['armchair', 1, 1, 1]],
    bathroom: [['bath', 2, 1, 1], ['washer', 1, 1, 1], ['sink', 1, 1, 1]],
    hall: [['shoerack', 2, 1, 1], ['shelf', 2, 1, 1], ['plant', 1, 1, 1]],
    study: [['desk', 2, 1, 1], ['shelf', 2, 1, 1], ['armchair', 1, 1, 1], ['plant', 1, 1, 1], ['tower', 1, 1, 0]],
  };
  const HIDE_KINDS = { bed: 'pod postelí', sofa: 'pod gaučem', wardrobe: 'pod skříní', armchair: 'pod křeslem', washer: 'za pračkou', shoerack: 'v botníku', desk: 'pod stolem', tvstand: 'za televizí', shelf: 'za knihovnou', bath: 'za vanou' };
  const CUP_KINDS = ['table', 'ktable', 'desk', 'counter', 'nightstand', 'tvstand'];

  function genNight(seed, nightNo) {
    const cfg = NIGHTS[Math.max(0, Math.min(NIGHTS.length - 1, nightNo - 1))];
    const R = { rng: seed >>> 0 || 1 };
    for (let attempt = 0; attempt < 300; attempt++) {
      const res = tryGen(R, cfg);
      if (res) { res.seed = seed; res.nightNo = nightNo; res.cfg = cfg; return res; }
    }
    throw new Error('Nepodařilo se vygenerovat byt');
  }

  function tryGen(R, cfg) {
    const { tiles, rects, doors } = bsp(R);
    if (rects.length < 4) return null;
    const rooms = rects.map((r) => Object.assign({}, r, { type: null }));
    const roomAt = new Int8Array(W * H).fill(-1);
    rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) roomAt[I(x, y)] = i; });
    for (const [dx, dy] of doors) roomAt[I(dx, dy)] = -2;

    // typy místností
    const byArea = rooms.map((r, i) => i).sort((a, b) => rooms[b].w * rooms[b].h - rooms[a].w * rooms[a].h);
    rooms[byArea[0]].type = 'living';
    const rest = shuffle(R, byArea.slice(1));
    const big = rest.filter((i) => rooms[i].w >= 4 && rooms[i].h >= 4 && rooms[i].w * rooms[i].h >= 16);
    if (big.length < 2) return null;
    rooms[big[0]].type = 'kitchen';
    rooms[big[1]].type = 'bedroom';
    const left = byArea.slice(1).filter((i) => !rooms[i].type);
    left.sort((a, b) => rooms[a].w * rooms[a].h - rooms[b].w * rooms[b].h);
    if (left.length) rooms[left[0]].type = 'bathroom';
    for (let k = 1; k < left.length; k++) rooms[left[k]].type = k % 2 ? 'hall' : 'study';
    rooms.forEach((r) => { r.name = ROOM_NAMES[r.type]; });

    const reserved = new Set();
    for (const [dx, dy] of doors) {
      reserved.add(I(dx, dy));
      for (const k of DL) { const nx = dx + DIRS[k][0], ny = dy + DIRS[k][1]; if (inB(nx, ny) && tiles[I(nx, ny)] === FLOOR) reserved.add(I(nx, ny)); }
    }
    const furn = [];
    const passable = (x, y) => inB(x, y) && tiles[I(x, y)] === FLOOR;
    const connected = () => {
      let sx = -1, sy = -1, total = 0;
      for (let i = 0; i < W * H; i++) if (tiles[i] === FLOOR) { total++; if (sx < 0) { sx = i % W; sy = (i / W) | 0; } }
      const d = bfs(tiles, sx, sy, passable);
      let n = 0;
      for (let i = 0; i < W * H; i++) if (tiles[i] === FLOOR && d[i] >= 0) n++;
      return n === total;
    };

    // pelíšek v obýváku u zdi
    const living = rooms.find((r) => r.type === 'living');
    const pelCands = [];
    for (let y = living.y; y < living.y + living.h; y++) for (let x = living.x; x < living.x + living.w; x++) {
      if (reserved.has(I(x, y))) continue;
      const nearWall = DL.some((k) => tiles[I(x + DIRS[k][0], y + DIRS[k][1])] === WALL);
      if (nearWall) pelCands.push([x, y]);
    }
    if (!pelCands.length) return null;
    const pel = pick(R, pelCands);
    reserved.add(I(pel[0], pel[1]));
    for (const k of DL) { const nx = pel[0] + DIRS[k][0], ny = pel[1] + DIRS[k][1]; if (passable(nx, ny)) reserved.add(I(nx, ny)); }

    function place(room, kind, w, h, wallHug) {
      for (let t = 0; t < 40; t++) {
        let ww = w, hh = h, vert = false;
        if (w !== h && rnd(R) < 0.5) { ww = h; hh = w; vert = true; }
        if (ww > room.w || hh > room.h) continue;
        const x = room.x + rndInt(R, room.w - ww + 1), y = room.y + rndInt(R, room.h - hh + 1);
        if (wallHug && !(x === room.x || y === room.y || x + ww === room.x + room.w || y + hh === room.y + room.h)) continue;
        if (!wallHug && (x === room.x || y === room.y || x + ww === room.x + room.w || y + hh === room.y + room.h) && rnd(R) < 0.7) continue;
        const cells = [];
        let ok = true;
        for (let j = 0; j < hh && ok; j++) for (let i = 0; i < ww; i++) {
          const c = I(x + i, y + j);
          if (tiles[c] !== FLOOR || reserved.has(c)) { ok = false; break; }
          cells.push(c);
        }
        if (!ok) continue;
        cells.forEach((c) => { tiles[c] = FURN; });
        if (!connected()) { cells.forEach((c) => { tiles[c] = FLOOR; }); continue; }
        // na kterou stranu je "zeď" (kvůli otočení)
        let side = 'up';
        if (y === room.y) side = 'up'; else if (y + hh === room.y + room.h) side = 'down'; else if (x === room.x) side = 'left'; else if (x + ww === room.x + room.w) side = 'right';
        const f = { kind, x, y, w: ww, h: hh, vert, side, room: rooms.indexOf(room), v: rndInt(R, 1000) };
        furn.push(f);
        return f;
      }
      return null;
    }

    // povinné kusy nejdřív
    const kitchen = rooms.find((r) => r.type === 'kitchen');
    const bedroom = rooms.find((r) => r.type === 'bedroom');
    const fridge = place(kitchen, 'fridge', 1, 1, true);
    if (!fridge) return null;
    let cabinet = null;
    if (cfg.items.includes('fish')) {
      cabinet = place(kitchen, 'cabinet', 1, 1, true) || place(living, 'cabinet', 1, 1, true);
      if (!cabinet) return null;
    }
    const bed = place(bedroom, 'bed', 2, 3, true);
    if (!bed) return null;
    for (const room of rooms) {
      for (const [kind, w, h, hug] of PIECES[room.type]) {
        if (kind === 'fridge' || kind === 'cabinet' || kind === 'bed') continue;
        if (rnd(R) < 0.85) place(room, kind, w, h, !!hug);
      }
    }

    const walk = (x, y) => passable(x, y);
    const adjFloor = (f) => {
      const out = [];
      for (let y = f.y - 1; y <= f.y + f.h; y++) for (let x = f.x - 1; x <= f.x + f.w; x++) {
        const inside = x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h;
        const diag = (x < f.x || x >= f.x + f.w) && (y < f.y || y >= f.y + f.h);
        if (inside || diag) continue;
        if (walk(x, y)) out.push([x, y]);
      }
      return out;
    };
    if (!adjFloor(fridge).length || (cabinet && !adjFloor(cabinet).length)) return null;

    // úkryty pro myšku
    let hides = [];
    const hideCands = shuffle(R, furn.filter((f) => HIDE_KINDS[f.kind] && adjFloor(f).length));
    const usedRooms = new Set();
    for (const f of hideCands) { if (hides.length >= 3) break; if (usedRooms.has(f.room) && hideCands.length > 4) continue; usedRooms.add(f.room); hides.push(f); }
    if (cfg.items.includes('toy') && hides.length < 2) return null;
    hides = hides.map((f) => ({ f: furn.indexOf(f), label: HIDE_KINDS[f.kind] + ' (' + rooms[f.room].name.toLowerCase() + ')' }));
    const toyHide = hides.length ? rndInt(R, hides.length) : -1;

    // hrnky na hraně stolu (Anténa je shodí)
    const cups = [];
    for (const f of shuffle(R, furn.filter((ff) => CUP_KINDS.includes(ff.kind)))) {
      if (cups.length >= cfg.cups) break;
      const adj = adjFloor(f).filter(([x, y]) => !reserved.has(I(x, y)) || true);
      if (!adj.length) continue;
      const [tx, ty] = pick(R, adj);
      // dlaždice stolu sousedící s tímto místem
      let cx = Math.max(f.x, Math.min(f.x + f.w - 1, tx)), cy = Math.max(f.y, Math.min(f.y + f.h - 1, ty));
      cups.push({ x: cx, y: cy, tx, ty, f: furn.indexOf(f) });
    }

    // vrzající prkna
    const creak = new Set();
    const pelI = I(pel[0], pel[1]);
    const bedRoom = rooms.indexOf(bedroom);
    for (let i = 0; i < W * H; i++) {
      if (tiles[i] !== FLOOR || i === pelI) continue;
      let p = cfg.creak;
      if (roomAt[i] === bedRoom) p *= 1.8;
      if (roomAt[i] === -2) p = 0.35;
      if (rnd(R) < p) creak.add(i);
    }
    // ať vždycky existuje cesta s nanejvýš jedním vrznutím
    const targets = [adjFloor(fridge)];
    if (cabinet) targets.push(adjFloor(cabinet));
    if (toyHide >= 0 && cfg.items.includes('toy')) targets.push(adjFloor(furn[hides[toyHide].f]));
    for (const tg of targets) {
      for (let fix = 0; fix < 20; fix++) {
        const path = minCreakPath(tiles, creak, pel, tg);
        if (!path) return null;
        const onPath = path.filter((c) => creak.has(c));
        if (onPath.length <= 1) break;
        creak.delete(onPath[rndInt(R, onPath.length)]);
      }
    }

    // lampy s čidlem
    const sensors = [];
    const sensorRooms = rooms.map((r, i) => i).filter((i) => rooms[i].type !== 'bedroom' && rooms[i].type !== 'bathroom');
    for (let g = 0; sensors.length < cfg.sensors && g < 100; g++) {
      const ri = pick(R, sensorRooms);
      const r = rooms[ri];
      const x = r.x + rndInt(R, r.w), y = r.y + rndInt(R, r.h);
      if (!walk(x, y) || I(x, y) === pelI) continue;
      const wallDir = DL.find((k) => tiles[I(x + DIRS[k][0], y + DIRS[k][1])] === WALL);
      if (!wallDir) continue;
      if (sensors.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) < 5)) continue;
      const zone = [];
      for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (walk(xx, yy) && I(xx, yy) !== pelI) zone.push(I(xx, yy));
      sensors.push({ x, y, wall: wallDir, zone });
    }

    // vysavač
    let vac = null;
    if (cfg.vac) {
      const vRooms = rooms.map((r, i) => i).filter((i) => ['living', 'hall', 'study', 'kitchen'].includes(rooms[i].type));
      for (let g = 0; g < 80 && !vac; g++) {
        const ri = pick(R, vRooms), r = rooms[ri];
        const x = r.x + rndInt(R, r.w), y = r.y + rndInt(R, r.h);
        if (!walk(x, y) || roomAt[I(x, y)] !== ri) continue;
        if (Math.abs(x - pel[0]) + Math.abs(y - pel[1]) < 4) continue;
        vac = { x, y, dir: pick(R, DL), room: ri };
      }
    }

    const magnets = genMagnets(R, cfg.magnets[0], cfg.magnets[1], cfg.magnets[2]);
    const keypad = cfg.keypad ? genKeypad(R, cfg.keypad[0], cfg.keypad[1]) : null;

    return {
      W, H, tiles, rooms, roomAt: Array.from(roomAt), doors, furn, pel,
      fridge: furn.indexOf(fridge), cabinet: cabinet ? furn.indexOf(cabinet) : -1,
      hides, toyHide, cups, creak: Array.from(creak), sensors, vac,
      magnets, keypad, items: cfg.items.slice(), time: cfg.time, day: cfg.day,
    };
  }

  // 0-1 BFS: cesta s nejmenším počtem vrzajících prken
  function minCreakPath(tiles, creak, from, targets) {
    const dist = new Int16Array(W * H).fill(9999);
    const par = new Int32Array(W * H).fill(-1);
    const s = I(from[0], from[1]);
    dist[s] = 0;
    const dq = [s];
    const tset = new Set(targets.map(([x, y]) => I(x, y)));
    while (dq.length) {
      const c = dq.shift();
      if (tset.has(c)) {
        const path = [];
        for (let p = c; p >= 0; p = par[p]) path.push(p);
        return path;
      }
      const x = c % W, y = (c / W) | 0;
      for (const k of DL) {
        const nx = x + DIRS[k][0], ny = y + DIRS[k][1];
        if (!inB(nx, ny) || tiles[I(nx, ny)] !== FLOOR) continue;
        const n = I(nx, ny);
        const w = creak.has(n) ? 1 : 0;
        if (dist[c] + w < dist[n]) {
          dist[n] = dist[c] + w;
          par[n] = c;
          if (w) dq.push(n); else dq.unshift(n);
        }
      }
    }
    return null;
  }

  TT.Loupez = TT.Loupez || {};
  Object.assign(TT.Loupez, {
    W, H, FLOOR, WALL, FURN, DIRS, DL, I, NIGHTS, ITEM_INFO, SHAPES, SHAPE_NAMES, COLORS, ROOM_NAMES,
    genNight, symKey,
  });
})();
