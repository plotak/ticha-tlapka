/* Tichá tlapka – kreslení (kočky, nábytek, předměty). Všechno vektorově v canvasu. */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const A = (TT.Art = {});
  const PI = Math.PI;

  const CATS = {
    leos: {
      name: 'Leoš', full: 'Napoleon', base: '#2d2b35', dark: '#1c1b22', white: '#fbfaf6',
      eye: '#f2cb3a', nose: '#f3a3b0', lid: '#e7e1d6', inner: '#f2b3c0', innerDark: '#a77d89',
      ui: '#5b5870', pitch: 0.82,
      v: { found: 'našel', caught: 'chytil', won: 'vyhrál', got: 'dostal', lost: 'ztratil', was: 'byl' },
    },
    antena: {
      name: 'Anténa', full: 'Athena', base: '#f2a04c', dark: '#d47c2a', white: '#fffaf1',
      eye: '#e8922a', nose: '#f2a6a0', lid: '#6b3d17', inner: '#f6b8b0', innerDark: '#f6b8b0',
      ui: '#e98a2f', pitch: 1.15,
      v: { found: 'našla', caught: 'chytila', won: 'vyhrála', got: 'dostala', lost: 'ztratila', was: 'byla' },
    },
  };
  A.CATS = CATS;

  function ell(c, x, y, rx, ry, rot) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, PI * 2);
  }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  A.ell = ell;
  A.rr = rr;

  /* ===================== KOČKY ===================== */
  A.drawEyes = function (c, kind, mode, look, t) {
    const C = CATS[kind];
    for (const [ex, ey] of [[-7, -1.2], [7, -1.2]]) {
      if (mode === 'closed' || mode === 'blink') {
        c.strokeStyle = C.lid; c.lineWidth = 1.5; c.lineCap = 'round';
        c.beginPath(); c.arc(ex, ey - 1.5, 3.6, 0.2 * PI, 0.8 * PI); c.stroke();
        continue;
      }
      if (mode === 'happy') {
        c.strokeStyle = C.lid; c.lineWidth = 1.7; c.lineCap = 'round';
        c.beginPath(); c.arc(ex, ey + 2, 3.4, 1.15 * PI, 1.85 * PI); c.stroke();
        continue;
      }
      if (mode === 'dizzy') {
        c.strokeStyle = C.lid; c.lineWidth = 1.1; c.lineCap = 'round';
        c.beginPath();
        for (let a = 0; a < 4 * PI; a += 0.3) {
          const r = 0.4 + a * 0.27;
          const px = ex + Math.cos(a + t * 7) * r, py = ey + Math.sin(a + t * 7) * r;
          if (a === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
        continue;
      }
      let iris = C.eye, glow = null;
      if (mode === 'laser') { iris = '#ff3358'; glow = '#ff2d55'; }
      if (mode === 'glow') { iris = '#ffd75e'; glow = '#ff9d00'; }
      c.save();
      if (mode === 'smug') { c.beginPath(); c.rect(ex - 6, ey - 0.4, 12, 8); c.clip(); }
      if (glow) { c.shadowColor = glow; c.shadowBlur = 9; }
      c.fillStyle = iris; ell(c, ex, ey, 4, 4.5); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(30,20,10,0.55)'; c.lineWidth = 0.8; c.stroke();
      c.fillStyle = mode === 'laser' ? '#7a0020' : '#16110d';
      const pw = mode === 'laser' || mode === 'glow' ? 0.9 : 1.75;
      ell(c, ex + look * 1.3, ey + 0.2, pw, 3.2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.95)'; ell(c, ex + look * 1.3 + 1.2, ey - 1.6, 1.1, 1.1); c.fill();
      c.restore();
      if (mode === 'smug') {
        c.strokeStyle = C.lid; c.lineWidth = 1.5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(ex - 4.4, ey - 0.4); c.lineTo(ex + 4.4, ey - 0.4); c.stroke();
      }
    }
  };

  // hlava v lokálních souřadnicích (střed hlavy = 0,0)
  A.drawHead = function (c, kind, o) {
    const C = CATS[kind];
    o = o || {};
    const big = kind === 'antena';
    const ear = (sd, fill, inner) => {
      c.fillStyle = fill;
      c.beginPath();
      if (big) { c.moveTo(sd * 16.8, -3); c.lineTo(sd * 16, -27.5); c.lineTo(sd * 3, -14); }
      else { c.moveTo(sd * 16, -5); c.lineTo(sd * 14, -24); c.lineTo(sd * 4, -14); }
      c.closePath(); c.fill();
      c.lineJoin = 'round'; c.lineWidth = 2.6; c.strokeStyle = fill; c.stroke();
      c.fillStyle = inner;
      c.beginPath();
      if (big) { c.moveTo(sd * 14, -7.5); c.lineTo(sd * 14.4, -23); c.lineTo(sd * 6.5, -14); }
      else { c.moveTo(sd * 13.5, -8.5); c.lineTo(sd * 12.8, -20); c.lineTo(sd * 6.8, -14); }
      c.closePath(); c.fill();
    };
    if (kind === 'leos') { ear(-1, C.white, C.inner); ear(1, C.base, C.innerDark); }
    else { ear(-1, C.base, C.inner); ear(1, C.base, C.inner); }

    ell(c, 0, 0, 17.5, 15.5);
    c.fillStyle = kind === 'leos' ? C.white : C.base;
    c.fill();
    c.save();
    ell(c, 0, 0, 17.5, 15.5);
    c.clip();
    if (kind === 'leos') {
      c.fillStyle = C.base;
      c.fillRect(-20, -20, 40, 13.5);
      ell(c, -7.5, -3, 7, 5.2); c.fill();
      ell(c, 8, -3, 7.8, 6); c.fill();
      ell(c, 15, 0, 5, 8); c.fill();
      c.fillStyle = C.white;
      c.beginPath();
      c.moveTo(-2.6, -17); c.lineTo(0.6, -17);
      c.quadraticCurveTo(1.2, -8, 1.6, -4); c.lineTo(0, 1); c.lineTo(-1.8, -4);
      c.quadraticCurveTo(-2.4, -9, -2.6, -17);
      c.closePath(); c.fill();
    } else {
      c.fillStyle = C.white;
      c.beginPath();
      c.moveTo(-1.6, -16); c.lineTo(1.6, -16);
      c.quadraticCurveTo(3, -7, 5, -3); c.quadraticCurveTo(11, 2, 12, 16);
      c.lineTo(-12, 16); c.quadraticCurveTo(-11, 2, -5, -3); c.quadraticCurveTo(-3, -7, -1.6, -16);
      c.closePath(); c.fill();
      ell(c, 0, 7, 9.5, 7); c.fill();
      c.strokeStyle = C.dark; c.lineWidth = 1.5; c.lineCap = 'round';
      for (const sd of [-1, 1]) {
        c.beginPath();
        c.moveTo(sd * 5.5, -13); c.lineTo(sd * 7.5, -9.5);
        c.moveTo(sd * 9, -12); c.lineTo(sd * 10.5, -8.5);
        c.moveTo(sd * 12.5, -9); c.lineTo(sd * 13.5, -6);
        c.stroke();
      }
      c.fillStyle = C.base; ell(c, -3.4, 4.9, 2.3, 1.6); c.fill(); // zrzavý knírek
    }
    c.restore();

    c.fillStyle = 'rgba(255,120,140,0.28)';
    ell(c, -11, 4.5, 3.2, 2); c.fill();
    ell(c, 11, 4.5, 3.2, 2); c.fill();

    A.drawEyes(c, kind, o.eyes || 'open', o.look || 0, o.time || 0);

    c.fillStyle = C.nose;
    c.beginPath(); c.moveTo(-2.3, 2.6); c.quadraticCurveTo(0, 1.9, 2.3, 2.6); c.lineTo(0, 5); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(110,60,60,0.75)'; c.lineWidth = 0.9; c.lineCap = 'round';
    if (o.mouth === 'open') {
      c.fillStyle = '#9b3d4a'; ell(c, 0, 7.6, 2.7, 2.4); c.fill();
      c.fillStyle = '#f28a9a'; ell(c, 0, 8.6, 1.6, 1); c.fill();
    } else {
      c.beginPath(); c.moveTo(-2.8, 6); c.quadraticCurveTo(-1.4, 7.8, 0, 5.4); c.quadraticCurveTo(1.4, 7.8, 2.8, 6); c.stroke();
    }
    c.strokeStyle = kind === 'leos' ? 'rgba(150,140,130,0.55)' : 'rgba(255,255,255,0.8)';
    c.lineWidth = 0.6;
    c.beginPath();
    for (const sd of [-1, 1]) {
      c.moveTo(sd * 7, 4.5); c.lineTo(sd * 19, 2.5);
      c.moveTo(sd * 7, 6); c.lineTo(sd * 19, 7.5);
    }
    c.stroke();
  };

  // celá kočka; (x,y) = místo, kde stojí tlapky
  A.drawCat = function (c, kind, x, y, s, o) {
    o = o || {};
    const C = CATS[kind];
    const t = o.time || 0;
    const f = o.facing || 1;
    c.save();
    c.translate(x, y);
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    if (!o.noShadow) {
      const ss = o.shadowScale || 1;
      c.fillStyle = 'rgba(70,40,20,0.20)';
      ell(c, 0, 1, 16 * s * ss, 4.5 * s * ss); c.fill();
    }
    c.translate(0, -(o.lift || 0));
    c.scale(s * (o.sx || 1), s * (o.sy || 1));

    const sway = Math.sin(t * 2.3 + (o.phase || 0)) * 4;
    const side = -f;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = C.base; c.lineWidth = 6;
    c.beginPath();
    c.moveTo(side * 11, -7);
    c.bezierCurveTo(side * 24, -5, side * (27 + sway * 0.3), -20, side * (19 + sway), -31);
    c.stroke();
    if (kind === 'antena') {
      c.save(); c.setLineDash([3.5, 4]); c.strokeStyle = C.dark; c.lineWidth = 6.2; c.stroke(); c.restore();
    }

    c.fillStyle = C.base; ell(c, 0, -14, 16, 15); c.fill();
    if (kind === 'antena') {
      c.strokeStyle = C.dark; c.lineWidth = 1.8;
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(sd * (15.2 - i * 0.6), -23 + i * 5);
          c.quadraticCurveTo(sd * (11 - i * 0.3), -21 + i * 5, sd * (12.2 - i * 0.5), -17.5 + i * 5);
          c.stroke();
        }
      }
    }
    c.fillStyle = C.white;
    if (kind === 'leos') ell(c, 0, -11, 12, 13); else ell(c, 0, -11, 9.5, 12.5);
    c.fill();
    c.fillStyle = C.white;
    ell(c, -6.2, -2.6, 5, 3.6); c.fill();
    ell(c, 6.2, -2.6, 5, 3.6); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = 0.8;
    c.beginPath();
    for (const px of [-6.2, 6.2]) { c.moveTo(px - 1.4, -1.2); c.lineTo(px - 1.4, -3); c.moveTo(px + 1.4, -1.2); c.lineTo(px + 1.4, -3); }
    c.stroke();

    c.save();
    c.translate(f * 0.6 + (o.headX || 0), -35 + (o.headY || 0));
    if (o.tilt) c.rotate(o.tilt);
    A.drawHead(c, kind, o);
    c.restore();
    c.restore();
  };

  A.drawCatHead = function (c, kind, x, y, s, o) {
    c.save(); c.translate(x, y); c.scale(s, s); A.drawHead(c, kind, o || {}); c.restore();
  };

  // portrét do malého canvasu (HUD, výběr kočky)
  A.drawPortrait = function (cv, kind, o) {
    o = o || {};
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    c.clearRect(0, 0, w, h);
    if (!o.noBg) {
      const g = c.createRadialGradient(w / 2, h * 0.45, 4, w / 2, h / 2, w * 0.55);
      g.addColorStop(0, kind === 'leos' ? '#e9e4f7' : '#ffe9d1');
      g.addColorStop(1, kind === 'leos' ? '#cfc6ee' : '#ffd0a3');
      c.fillStyle = g;
      ell(c, w / 2, h / 2, w / 2, h / 2); c.fill();
    }
    if (o.full) A.drawCat(c, kind, w / 2, h * 0.9, h / 70, { time: o.time || 0, eyes: o.eyes, noShadow: false });
    else A.drawCatHead(c, kind, w / 2, h * 0.6, w / 44, { eyes: o.eyes || 'open', time: o.time || 0 });
  };

  /* ===================== MÍSTNOST ===================== */
  A.drawFloor = function (c, ox, oy, W, H, TS) {
    const cols = ['#f1d9b5', '#ecd1a8', '#f4dfbd'];
    const ph = TS / 2;
    c.save();
    c.beginPath(); c.rect(ox, oy, W * TS, H * TS); c.clip();
    for (let r = 0; r < H * 2; r++) {
      const y = oy + r * ph;
      let x = ox - ((r * 37) % 3) * TS * 0.5;
      let i = 0;
      while (x < ox + W * TS) {
        const len = TS * (1.5 + ((r * 7 + i * 13) % 4) * 0.5);
        c.fillStyle = cols[(r + i) % 3];
        c.fillRect(x, y, len, ph);
        c.fillStyle = 'rgba(150,100,50,0.16)';
        c.fillRect(x + len - 1, y + 3, 2, ph - 6);
        c.fillStyle = 'rgba(160,110,60,0.07)';
        c.fillRect(x + len * 0.3, y + ph * 0.45, len * 0.25, 1.2);
        x += len; i++;
      }
      c.fillStyle = 'rgba(150,100,50,0.14)';
      c.fillRect(ox, y + ph - 1, W * TS, 1.5);
    }
    c.restore();
  };

  A.drawGridMarks = function (c, ox, oy, W, H, TS) {
    c.fillStyle = 'rgba(120,75,35,0.22)';
    for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
      const px = ox + x * TS, py = oy + y * TS;
      c.fillRect(px - 3, py - 0.75, 6, 1.5);
      c.fillRect(px - 0.75, py - 3, 1.5, 6);
    }
  };

  A.drawRug = function (c, r, ox, oy, TS) {
    const x = ox + r.x * TS + 6, y = oy + r.y * TS + 6, w = r.w * TS - 12, h = r.h * TS - 12;
    c.save();
    c.fillStyle = 'rgba(90,50,20,0.10)'; rr(c, x + 2, y + 3, w, h, 14); c.fill();
    c.fillStyle = r.c; rr(c, x, y, w, h, 14); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2; c.setLineDash([6, 5]);
    rr(c, x + 6, y + 6, w - 12, h - 12, 9); c.stroke();
    c.setLineDash([]);
    c.beginPath(); rr(c, x + 8, y + 8, w - 16, h - 16, 8); c.clip();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    if (r.pat === 0) {
      for (let yy = y + 16; yy < y + h; yy += 16) for (let xx = x + 16; xx < x + w; xx += 16) { ell(c, xx, yy, 2.4, 2.4); c.fill(); }
    } else if (r.pat === 1) {
      for (let xx = x + 10; xx < x + w; xx += 14) c.fillRect(xx, y, 5, h);
    } else {
      for (let yy = y + 20; yy < y + h; yy += 26) for (let xx = x + 18; xx < x + w; xx += 28) A.drawPaw(c, xx, yy, 0.55, 'rgba(255,255,255,0.5)');
    }
    c.restore();
  };

  A.drawWalls = function (c, CW, CH, ox, oy, W, H, TS, night) {
    const wall = night ? '#5d4f86' : '#cdb9e8';
    const wallDark = night ? '#463a6b' : '#a98fd2';
    c.fillStyle = wall;
    c.fillRect(0, 0, CW, oy);
    c.fillRect(0, 0, ox, CH);
    c.fillRect(ox + W * TS, 0, CW - ox - W * TS, CH);
    c.fillRect(0, oy + H * TS, CW, CH - oy - H * TS);
    // tapeta – puntíky
    c.fillStyle = night ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.35)';
    for (let x = 8; x < CW; x += 18) { ell(c, x, 9 + ((x / 18) % 2) * 8, 2, 2); c.fill(); }
    // lišta
    c.fillStyle = wallDark;
    c.fillRect(ox - 4, oy - 4, W * TS + 8, 4);
    c.fillRect(ox - 4, oy + H * TS, W * TS + 8, 4);
    c.fillRect(ox - 4, oy - 4, 4, H * TS + 8);
    c.fillRect(ox + W * TS, oy - 4, 4, H * TS + 8);
    // okno
    const wx = ox + TS * 2.2, ww = TS * 2.2;
    c.fillStyle = '#fff8ee'; rr(c, wx - 4, 2, ww + 8, oy - 4, 4); c.fill();
    c.fillStyle = night ? '#1f2350' : '#bfe6ff'; c.fillRect(wx, 5, ww, oy - 10);
    if (night) {
      c.fillStyle = '#fff3c4'; ell(c, wx + ww * 0.72, 13, 6, 6); c.fill();
      c.fillStyle = '#1f2350'; ell(c, wx + ww * 0.72 + 3, 11, 5, 5); c.fill();
      c.fillStyle = '#fff'; for (const [sx, sy] of [[0.15, 9], [0.35, 17], [0.5, 8]]) { ell(c, wx + ww * sx, sy, 1, 1); c.fill(); }
    } else {
      c.fillStyle = 'rgba(255,255,255,0.8)'; ell(c, wx + ww * 0.3, 14, 9, 4); c.fill(); ell(c, wx + ww * 0.38, 11, 6, 4); c.fill();
    }
    c.fillStyle = '#fff8ee'; c.fillRect(wx + ww / 2 - 1.5, 5, 3, oy - 10);
    // obrázek s rybou
    const px = ox + W * TS - TS * 3.4;
    c.fillStyle = '#c99a5b'; rr(c, px, 4, 44, oy - 8, 3); c.fill();
    c.fillStyle = '#e9f6ff'; c.fillRect(px + 4, 7, 36, oy - 14);
    A.drawTreat(c, px + 22, 15, 0.75, 0, true);
  };

  A.drawPaw = function (c, x, y, s, col) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = col;
    ell(c, 0, 3, 6, 5); c.fill();
    ell(c, -6.5, -3, 2.6, 3.2, -0.3); c.fill();
    ell(c, -2.2, -6.5, 2.6, 3.2, -0.1); c.fill();
    ell(c, 2.2, -6.5, 2.6, 3.2, 0.1); c.fill();
    ell(c, 6.5, -3, 2.6, 3.2, 0.3); c.fill();
    c.restore();
  };

  /* ===================== NÁBYTEK ===================== */
  const BOOKS = ['#e86f6f', '#6fa8e8', '#f2c14e', '#7cc68a', '#b98be0', '#f28fb3', '#5bc0be'];

  function sofa(c, L, S, f) {
    const X = -L / 2 + 4, Y = -S / 2 + 4, Lw = L - 8, Sw = S - 8;
    const n = Math.round(L / 64);
    const hue = ['#6dbab3', '#8fa8e0', '#e59aa8'][f.v % 3];
    const dark = ['#579f99', '#7590cc', '#cf7f8e'][f.v % 3];
    const light = ['#8ad2ca', '#aac0f0', '#f3b5c1'][f.v % 3];
    c.fillStyle = hue; rr(c, X, Y, Lw, Sw, 11); c.fill();
    c.fillStyle = dark; rr(c, X, Y, Lw, 14, 9); c.fill();
    rr(c, X, Y, 12, Sw, 9); c.fill();
    rr(c, X + Lw - 12, Y, 12, Sw, 9); c.fill();
    const cw = (Lw - 24) / n;
    for (let i = 0; i < n; i++) {
      c.fillStyle = light; rr(c, X + 12 + i * cw + 1.5, Y + 15, cw - 3, Sw - 18, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.3)'; rr(c, X + 12 + i * cw + 5, Y + 18, cw - 16, 4, 2); c.fill();
    }
    c.save(); c.translate(X + 24, Y + 24); c.rotate(0.35);
    c.fillStyle = '#fff1a8'; rr(c, -8, -8, 16, 16, 4); c.fill();
    c.strokeStyle = '#f2c94c'; c.lineWidth = 1.5; c.stroke();
    c.restore();
  }
  function wardrobe(c, L, S) {
    const X = -L / 2 + 4, Y = -S / 2 + 4, Lw = L - 8, Sw = S - 8;
    c.fillStyle = '#9c6a45'; rr(c, X, Y, Lw, Sw, 6); c.fill();
    c.fillStyle = '#b07c54'; rr(c, X + 4, Y + 4, Lw - 8, Sw - 8, 4); c.fill();
    c.strokeStyle = 'rgba(80,45,20,0.35)'; c.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(X + 4, Y + 4 + (Sw - 8) * i / 4); c.lineTo(X + Lw - 4, Y + 4 + (Sw - 8) * i / 4); c.stroke(); }
    c.fillStyle = '#f5ddb0'; rr(c, X + Lw * 0.55, Y + 8, Lw * 0.3, Sw - 16, 4); c.fill();
    c.strokeStyle = '#d9b77f'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#e6c58f'; c.fillRect(X + Lw * 0.55, Y + Sw / 2 - 2, Lw * 0.3, 4);
  }
  function shelf(c, L, S, f) {
    const X = -L / 2 + 5, Y = -S / 2 + 6, Lw = L - 10, Sw = S - 12;
    c.fillStyle = '#b7835a'; rr(c, X, Y, Lw, Sw, 5); c.fill();
    c.fillStyle = '#8f6140'; rr(c, X + 3, Y + 3, Lw - 6, Sw - 6, 3); c.fill();
    let acc = 0, i = f.v;
    while (acc < Lw - 26) {
      const wi = 5 + (i * 7) % 5;
      c.fillStyle = BOOKS[i % BOOKS.length];
      c.fillRect(X + 4 + acc, Y + 5 + (i % 3), wi - 1, Sw - 10 - (i % 3));
      acc += wi; i++;
    }
    c.fillStyle = '#d9774b'; ell(c, X + Lw - 11, Y + Sw / 2, 8, 8); c.fill();
    c.fillStyle = '#6aba73';
    for (let k = 0; k < 5; k++) { ell(c, X + Lw - 11 + Math.cos(k * 1.26) * 5, Y + Sw / 2 + Math.sin(k * 1.26) * 5, 5, 2.6, k * 1.26); c.fill(); }
  }
  function table(c, x, y, w, h, f) {
    c.fillStyle = '#c48b57'; rr(c, x + 7, y + 7, w - 14, h - 14, 16); c.fill();
    c.fillStyle = '#dba571'; rr(c, x + 12, y + 12, w - 24, h - 24, 12); c.fill();
    c.strokeStyle = 'rgba(150,95,50,0.25)'; c.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + 18, y + 26 + i * 22); c.quadraticCurveTo(x + w / 2, y + 22 + i * 22, x + w - 18, y + 27 + i * 22); c.stroke(); }
    // hrnek
    const mx = x + w * 0.3, my = y + h * 0.32;
    c.fillStyle = '#ffffff'; ell(c, mx, my, 8, 8); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(mx + 9, my, 4, -1.2, 1.2); c.stroke();
    c.fillStyle = '#8a5a35'; ell(c, mx, my, 5.5, 5.5); c.fill();
    // talíř s rybí kostrou
    const px = x + w * 0.64, py = y + h * 0.64;
    c.fillStyle = '#ffffff'; ell(c, px, py, 13, 13); c.fill();
    c.strokeStyle = '#e3e8ef'; c.lineWidth = 1.5; ell(c, px, py, 9.5, 9.5); c.stroke();
    c.strokeStyle = '#b9b3a8'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(px - 7, py); c.lineTo(px + 6, py);
    for (let i = -4; i <= 3; i += 2.5) { c.moveTo(px + i, py - 4); c.lineTo(px + i, py + 4); }
    c.stroke();
    c.beginPath(); c.moveTo(px + 6, py); c.lineTo(px + 9, py - 3); c.lineTo(px + 9, py + 3); c.closePath(); c.stroke();
    if (f.v % 2) {
      c.fillStyle = '#9ad0f0'; ell(c, x + w * 0.7, y + h * 0.28, 6, 6); c.fill();
      c.fillStyle = '#f48fb1'; for (let k = 0; k < 5; k++) { ell(c, x + w * 0.7 + Math.cos(k * 1.26) * 4, y + h * 0.28 + Math.sin(k * 1.26) * 4, 3, 3); c.fill(); }
      c.fillStyle = '#ffd54f'; ell(c, x + w * 0.7, y + h * 0.28, 2.2, 2.2); c.fill();
    }
  }
  function plant(c, x, y, w, h, f) {
    const cx = x + w / 2, cy = y + h / 2;
    c.fillStyle = '#c9653c'; ell(c, cx, cy, 17, 17); c.fill();
    c.fillStyle = '#e48a5e'; ell(c, cx, cy, 15, 15); c.fill();
    c.fillStyle = '#6b4a35'; ell(c, cx, cy, 11.5, 11.5); c.fill();
    const n = 7, rot = (f.v % 10) * 0.3;
    for (let k = 0; k < n; k++) {
      const a = rot + (k * PI * 2) / n;
      c.fillStyle = k % 2 ? '#5fae6a' : '#78c784';
      ell(c, cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 13, 5.5, a); c.fill();
      c.strokeStyle = 'rgba(40,100,50,0.4)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3); c.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22); c.stroke();
    }
    c.fillStyle = '#8fd49a'; ell(c, cx, cy, 5, 5); c.fill();
  }
  function armchair(c, x, y, w, h, f) {
    c.save(); c.translate(x + w / 2, y + h / 2); if (f.flip) c.rotate(PI);
    const hue = ['#f2a3b6', '#a7c7f2', '#f6c77d'][f.v % 3], dark = ['#e087a0', '#88aee6', '#e9ae5c'][f.v % 3], light = ['#f8c3d0', '#c5dbf7', '#fadb9f'][f.v % 3];
    c.fillStyle = hue; rr(c, -26, -26, 52, 52, 13); c.fill();
    c.fillStyle = dark; rr(c, -26, -26, 52, 13, 10); c.fill();
    rr(c, -26, -26, 11, 52, 9); c.fill();
    rr(c, 15, -26, 11, 52, 9); c.fill();
    c.fillStyle = light; rr(c, -13, -11, 26, 32, 8); c.fill();
    c.restore();
  }
  function tower(c, x, y, w, h) {
    const cx = x + w / 2, cy = y + h / 2;
    c.fillStyle = '#d8c3a0'; rr(c, x + 7, y + 7, w - 14, h - 14, 10); c.fill();
    c.fillStyle = '#cbb08a'; ell(c, cx, cy, 20, 20); c.fill();
    c.strokeStyle = '#a88a5c'; c.lineWidth = 2; c.setLineDash([2, 2.5]);
    ell(c, cx, cy, 15, 15); c.stroke(); ell(c, cx, cy, 11.5, 11.5); c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#f0e4c8'; ell(c, cx, cy, 8, 8); c.fill();
    c.fillStyle = '#b89463'; ell(c, cx, cy, 3.5, 3.5); c.fill();
    c.strokeStyle = '#8c7a66'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(cx + 14, cy + 10); c.quadraticCurveTo(cx + 22, cy + 16, cx + 20, cy + 22); c.stroke();
    c.fillStyle = '#f06292'; ell(c, cx + 20, cy + 23, 4.5, 4.5); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.6)'; ell(c, cx + 18.6, cy + 21.6, 1.5, 1.5); c.fill();
  }

  A.drawFurniture = function (c, f, ox, oy, TS) {
    const x = ox + f.x * TS, y = oy + f.y * TS, w = f.w * TS, h = f.h * TS;
    c.save();
    c.fillStyle = 'rgba(80,45,20,0.17)';
    rr(c, x + 7, y + 10, w - 9, h - 9, 12); c.fill();
    if (f.kind === 'sofa' || f.kind === 'wardrobe' || f.kind === 'shelf') {
      const L = f.vert ? h : w, S = f.vert ? w : h;
      c.translate(x + w / 2, y + h / 2);
      c.rotate((f.vert ? PI / 2 : 0) + (f.flip ? PI : 0));
      if (f.kind === 'sofa') sofa(c, L, S, f);
      else if (f.kind === 'wardrobe') wardrobe(c, L, S, f);
      else shelf(c, L, S, f);
    } else if (f.kind === 'table') table(c, x, y, w, h, f);
    else if (f.kind === 'plant') plant(c, x, y, w, h, f);
    else if (f.kind === 'armchair') armchair(c, x, y, w, h, f);
    else if (f.kind === 'tower') tower(c, x, y, w, h, f);
    c.restore();
  };

  /* ===================== LAMPA (noční stolek) ===================== */
  A.drawLampGlow = function (c, cx, cy, TS, t, strength) {
    const r = TS * 1.6;
    const g = c.createRadialGradient(cx, cy, 4, cx, cy, r);
    const a = (0.34 + Math.sin(t * 2) * 0.03) * strength;
    g.addColorStop(0, 'rgba(255,220,130,' + a + ')');
    g.addColorStop(1, 'rgba(255,220,130,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(cx, cy, r, 0, PI * 2); c.fill();
  };
  // noční stolek (dolní část dlaždice) – kreslí se pod kočkou
  A.drawLamp = function (c, x, y, TS, on, t, cd) {
    c.save();
    c.fillStyle = 'rgba(80,45,20,0.2)'; rr(c, x + 8, y + 22, TS - 10, TS - 18, 8); c.fill();
    c.fillStyle = '#c99a68'; rr(c, x + 5, y + 18, TS - 10, TS - 20, 8); c.fill();
    c.fillStyle = '#e8c597'; rr(c, x + 5, y + 14, TS - 10, TS - 30, 8); c.fill();
    c.fillStyle = '#b8875a'; rr(c, x + 14, y + TS - 15, TS - 28, 8, 3); c.fill();
    c.fillStyle = '#f5e2c0'; ell(c, x + TS / 2, y + TS - 11, 3, 2); c.fill();
    if (!on && cd > 0) {
      c.fillStyle = 'rgba(90,70,140,0.9)'; ell(c, x + 13, y + 12, 9, 9); c.fill();
      c.fillStyle = '#fff'; c.font = '800 12px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(cd), x + 13, y + 13);
    }
    c.restore();
  };
  // samotná lampa na stolku (kreslí se jako entita, ať ji kočka může zakrýt)
  A.drawLampTop = function (c, x, y, TS, on, t) {
    const lx = x + TS / 2 + 13, by = y + 30;
    c.save();
    c.fillStyle = '#8e7cc3'; ell(c, lx, by, 8, 3); c.fill();
    c.fillRect(lx - 1.5, by - 18, 3, 18);
    if (on) { c.shadowColor = '#ffcf5a'; c.shadowBlur = 22; }
    c.fillStyle = on ? '#fff4cf' : '#d6cfc2';
    c.beginPath(); c.moveTo(lx - 13, by - 14); c.lineTo(lx + 13, by - 14); c.lineTo(lx + 8, by - 32); c.lineTo(lx - 8, by - 32); c.closePath(); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = on ? '#f1cf7a' : '#b9b1a3'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = on ? '#ffe27a' : '#aaa293'; ell(c, lx, by - 14, 12.5, 2.6); c.fill();
    if (on) {
      const a = 0.35 + Math.sin(t * 3) * 0.08;
      c.fillStyle = 'rgba(255,236,150,' + a + ')';
      c.beginPath(); c.moveTo(lx - 12, by - 14); c.lineTo(lx + 12, by - 14); c.lineTo(lx + 20, by + 2); c.lineTo(lx - 20, by + 2); c.closePath(); c.fill();
    }
    c.restore();
  };

  /* ===================== KRABICE ===================== */
  // (cx, by) = střed a spodní hrana dlaždice
  A.drawBox = function (c, cx, by, o) {
    o = o || {};
    c.save();
    c.translate(cx, by - 6);
    if (o.wiggle) c.rotate(o.wiggle);
    c.fillStyle = 'rgba(80,45,20,0.18)'; ell(c, 0, 0, 27, 6); c.fill();
    c.fillStyle = '#c38c55'; rr(c, -25, -19, 50, 19, 3); c.fill();
    c.fillStyle = '#d9a66c'; rr(c, -25, -45, 50, 28, 3); c.fill();
    c.fillStyle = '#e7bb84';
    c.beginPath(); c.moveTo(-25, -45); c.lineTo(-19, -40); c.lineTo(-27, -53); c.lineTo(-33, -47); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(25, -45); c.lineTo(19, -40); c.lineTo(27, -53); c.lineTo(33, -47); c.closePath(); c.fill();
    c.fillStyle = '#6e4626'; rr(c, -19, -41, 38, 20, 3); c.fill();
    if (o.peek) {
      c.save();
      c.beginPath(); c.rect(-30, -90, 60, 68); c.clip();
      A.drawCatHead(c, o.peek, 0, -24, 0.72, { eyes: o.peekEyes || 'open', time: o.time || 0, look: o.look || 0 });
      c.restore();
    }
    c.fillStyle = '#c38c55'; c.fillRect(-25, -22, 50, 4);
    c.fillStyle = 'rgba(255,240,200,0.55)'; c.fillRect(-4, -19, 8, 19);
    c.strokeStyle = 'rgba(110,70,35,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-25, -19); c.lineTo(25, -19); c.stroke();
    if (o.q) {
      c.fillStyle = 'rgba(255,255,255,0.92)'; ell(c, 0, -58, 9, 9); c.fill();
      c.fillStyle = '#7a5bb5'; c.font = '800 14px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('?', 0, -57);
    }
    c.restore();
  };

  /* ===================== PŘEDMĚTY ===================== */
  A.drawTreat = function (c, x, y, s, t, still) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (!still) { c.fillStyle = 'rgba(80,40,10,0.18)'; ell(c, 0, 11, 10, 3); c.fill(); c.translate(0, Math.sin(t * 3) * 2 - 2); }
    c.rotate(-0.15);
    c.fillStyle = '#f08a3c';
    c.beginPath(); c.moveTo(7, 0); c.lineTo(15, -7); c.lineTo(14, 7); c.closePath(); c.fill();
    c.fillStyle = '#ffb061'; ell(c, 0, 0, 10.5, 6.8); c.fill();
    c.strokeStyle = '#c8642a'; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = 'rgba(200,100,40,0.55)'; c.lineWidth = 0.9;
    c.beginPath(); c.arc(1, 0, 4, -0.9, 0.9); c.stroke();
    c.beginPath(); c.arc(5, 0, 4, -0.9, 0.9); c.stroke();
    c.fillStyle = '#3a2416'; ell(c, -5.6, -1.5, 1.3, 1.3); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)'; ell(c, -2, -3.4, 3, 1.2, -0.2); c.fill();
    c.restore();
    if (!still) {
      const tw = (Math.sin(t * 4 + x) + 1) / 2;
      if (tw > 0.6) A.drawSparkle(c, x + 11 * s, y - 10 * s, 4 * (tw - 0.6) * 2.5 * s, '#fff6c2');
    }
  };
  A.drawSparkle = function (c, x, y, r, col) {
    c.save(); c.fillStyle = col; c.beginPath();
    c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
    c.fill(); c.restore();
  };
  A.drawStar = function (c, x, y, r, col, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -PI / 2 + (i * PI) / 5, rr2 = i % 2 ? r * 0.45 : r;
      if (i === 0) c.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); else c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
    }
    c.closePath(); c.fill(); c.restore();
  };
  A.drawCatnip = function (c, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(40,80,30,0.18)'; ell(c, 0, 11, 11, 3); c.fill();
    c.translate(0, Math.sin(t * 2.5) * 1.5 - 2);
    c.strokeStyle = '#4f8a3c'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 9); c.quadraticCurveTo(-1, 0, 1, -8); c.stroke();
    const leaf = (lx, ly, a, sz) => {
      c.save(); c.translate(lx, ly); c.rotate(a);
      c.fillStyle = '#7bd07b'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(sz * 0.6, -sz * 0.6, 0, -sz); c.quadraticCurveTo(-sz * 0.6, -sz * 0.6, 0, 0); c.fill();
      c.strokeStyle = '#4f9a4f'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -sz * 0.85); c.stroke();
      c.restore();
    };
    leaf(0, 2, -1.1, 11); leaf(0, 2, 1.1, 11); leaf(1, -6, 0.1, 10); leaf(0, 6, -1.6, 8); leaf(0, 6, 1.6, 8);
    c.restore();
    const a = t * 2;
    A.drawSparkle(c, x + Math.cos(a) * 14 * s, y - 6 * s + Math.sin(a) * 8 * s, 3 * s, '#d7ffb0');
  };
  A.drawAntennaItem = function (c, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(40,30,60,0.18)'; ell(c, 0, 11, 11, 3); c.fill();
    c.translate(0, Math.sin(t * 2.5) * 1.5 - 2);
    c.strokeStyle = '#7d7a96'; c.lineWidth = 1.8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-2, 2); c.lineTo(-9, -12); c.moveTo(2, 2); c.lineTo(9, -12); c.stroke();
    c.fillStyle = '#f06292'; ell(c, -9, -12, 2.6, 2.6); c.fill(); ell(c, 9, -12, 2.6, 2.6); c.fill();
    c.fillStyle = '#8e8bb0'; c.beginPath(); c.ellipse(0, 6, 9, 6, 0, PI, 0); c.fill();
    c.fillRect(-9, 6, 18, 3);
    c.fillStyle = '#b7b4d6'; ell(c, -3, 2, 3, 1.5); c.fill();
    const ph = (t * 1.5) % 1;
    c.strokeStyle = 'rgba(120,90,220,' + (1 - ph) + ')'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(0, -14, 6 + ph * 10, -PI * 0.8, -PI * 0.2); c.stroke();
    c.restore();
  };
  A.drawVacuum = function (c, x, y, s, dir, t) {
    const ang = { up: -PI / 2, right: 0, down: PI / 2, left: PI }[dir] || 0;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(30,30,40,0.22)'; ell(c, 2, 4, 23, 21); c.fill();
    c.rotate(ang);
    c.fillStyle = '#8f98a3'; ell(c, 0, 0, 22, 22); c.fill();
    c.fillStyle = '#c9d0d8'; ell(c, -1, 0, 19, 19); c.fill();
    c.strokeStyle = '#5d6672'; c.lineWidth = 4.5; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, 20, -1.1, 1.1); c.stroke();
    c.fillStyle = '#e8ecf0'; ell(c, -5, 0, 8, 8); c.fill();
    c.fillStyle = Math.sin(t * 6) > 0 ? '#4fc3f7' : '#1e88b8'; ell(c, -5, 0, 2.5, 2.5); c.fill();
    c.fillStyle = '#2b2f36'; ell(c, 9, -5, 2.2, 3); c.fill(); ell(c, 9, 5, 2.2, 3); c.fill();
    c.fillStyle = '#fff'; ell(c, 9.6, -5.8, 0.8, 0.8); c.fill(); ell(c, 9.6, 4.2, 0.8, 0.8); c.fill();
    c.restore();
  };

  /* ===================== BUBLINY, IKONY ===================== */
  A.drawBubble = function (c, x, y, text, alpha) {
    c.save();
    c.globalAlpha *= alpha == null ? 1 : alpha;
    c.font = '700 15px "Baloo 2", system-ui, sans-serif';
    const w = Math.max(44, c.measureText(text).width + 22), h = 30;
    const bx = x - w / 2, by = y - h - 9;
    c.fillStyle = 'rgba(60,40,80,0.18)'; rr(c, bx + 2, by + 3, w, h, 14); c.fill();
    c.fillStyle = '#ffffff'; rr(c, bx, by, w, h, 14); c.fill();
    c.beginPath(); c.moveTo(x - 7, by + h - 1); c.lineTo(x, by + h + 8); c.lineTo(x + 7, by + h - 1); c.closePath(); c.fill();
    c.strokeStyle = '#d9c8f0'; c.lineWidth = 1.5; rr(c, bx, by, w, h, 14); c.stroke();
    c.fillStyle = '#4a3a66'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, x, by + h / 2 + 1);
    c.restore();
  };

  A.icon = function (kind, size) {
    const cv = document.createElement('canvas');
    const k = 2;
    cv.width = cv.height = size * k;
    const c = cv.getContext('2d');
    c.scale(k, k);
    const m = size / 2;
    if (kind === 'fish') A.drawTreat(c, m - 2, m, size / 30, 0, true);
    else if (kind === 'fishEmpty') { c.globalAlpha = 0.25; c.filter = 'grayscale(1)'; A.drawTreat(c, m - 2, m, size / 30, 0, true); }
    else if (kind === 'paw') A.drawPaw(c, m, m + 1, size / 22, '#8a63d2');
    else if (kind === 'pawEmpty') A.drawPaw(c, m, m + 1, size / 22, 'rgba(138,99,210,0.22)');
    else if (kind === 'catnip') A.drawCatnip(c, m, m + 2, size / 30, 0);
    else if (kind === 'antenna') A.drawAntennaItem(c, m, m + 3, size / 30, 0.3);
    else if (kind === 'star') A.drawStar(c, m, m, size * 0.42, '#ffcf3f');
    return cv.toDataURL();
  };

  /* ===================== ÚVODNÍ SCÉNA: Leošův večerní rituál ===================== */
  A.drawMenuScene = function (cv, t) {
    const c = cv.getContext('2d');
    const w = cv.lw || cv.width, h = cv.lh || cv.height;
    c.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0);
    c.clearRect(0, 0, w, h);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#4b3f7a'); sky.addColorStop(1, '#6e5aa0');
    c.fillStyle = sky; c.fillRect(0, 0, w, h * 0.68);
    c.fillStyle = '#e8cfa6'; c.fillRect(0, h * 0.68, w, h * 0.32);
    c.fillStyle = 'rgba(150,100,50,0.15)';
    for (let y = h * 0.68 + 14; y < h; y += 14) c.fillRect(0, y, w, 1.5);
    // okno s měsícem
    c.fillStyle = '#fff8ee'; rr(c, 34, 22, 112, 92, 6); c.fill();
    c.fillStyle = '#1f2350'; c.fillRect(40, 28, 100, 80);
    c.fillStyle = '#fff3c4'; ell(c, 112, 52, 12, 12); c.fill();
    c.fillStyle = '#1f2350'; ell(c, 118, 48, 10, 10); c.fill();
    c.fillStyle = '#fff'; for (const [sx, sy] of [[55, 40], [72, 85], [90, 48], [128, 95]]) { ell(c, sx, sy, 1.2, 1.2); c.fill(); }
    c.fillStyle = '#fff8ee'; c.fillRect(88, 28, 4, 80); c.fillRect(40, 66, 100, 4);
    // záře lampy
    const lx = w * 0.56, ly = h * 0.36;
    const g = c.createRadialGradient(lx, ly, 6, lx, ly, 170);
    g.addColorStop(0, 'rgba(255,214,120,' + (0.6 + Math.sin(t * 2) * 0.05) + ')');
    g.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // noční stolek
    const sx = w * 0.42, sy = h * 0.54;
    c.fillStyle = '#c99b6a'; rr(c, sx, sy, 120, 70, 8); c.fill();
    c.fillStyle = '#ddb383'; rr(c, sx - 6, sy - 8, 132, 14, 6); c.fill();
    c.fillStyle = '#b98a5a'; rr(c, sx + 14, sy + 22, 92, 18, 4); c.fill();
    c.fillStyle = '#f5e2c0'; ell(c, sx + 60, sy + 31, 5, 3); c.fill();
    // lampa
    c.fillStyle = '#9b86cf'; rr(c, lx - 3, ly + 10, 6, sy - ly - 14, 3); c.fill();
    ell(c, lx, sy - 6, 14, 4); c.fill();
    c.shadowColor = '#ffcf5a'; c.shadowBlur = 30;
    c.fillStyle = '#fff4cf';
    c.beginPath(); c.moveTo(lx - 18, ly + 12); c.lineTo(lx + 18, ly + 12); c.lineTo(lx + 11, ly - 16); c.lineTo(lx - 11, ly - 16); c.closePath(); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#ffe27a'; ell(c, lx, ly + 12, 16, 3.5); c.fill();
    // Leoš na stolku kouká do lampy
    const blinkL = (t % 6) > 5.85;
    A.drawCat(c, 'leos', sx + 28, sy - 6, 1.35, { time: t, facing: 1, eyes: blinkL ? 'closed' : 'glow', headX: 2.5, headY: -1, tilt: -0.28, look: 1, phase: 0.5, noShadow: true });
    // Anténa vedle
    const smug = (t % 5) < 3.2;
    A.drawCat(c, 'antena', w * 0.83, h * 0.93, 1.45, { time: t, facing: -1, eyes: smug ? 'smug' : ((t % 5) > 4.85 ? 'closed' : 'open'), look: -1, phase: 2 });
    // ohníčky z očí
    const ph = (t * 1.3) % 1;
    c.globalAlpha = 1 - ph;
    A.drawSparkle(c, sx + 46 + ph * 24, sy - 60 - ph * 30, 4 + ph * 3, '#ffb347');
    A.drawSparkle(c, sx + 40 + ph * 14, sy - 66 - ph * 40, 3, '#ffd75e');
    c.globalAlpha = 1;
  };
})();
