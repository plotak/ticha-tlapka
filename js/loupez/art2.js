/* Noční loupež – kreslení věcí navíc (kuchyň, ložnice, páníček, symboly hádanek) */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const A = TT.Art;
  const { ell, rr } = A;
  const PI = Math.PI;
  const B = (TT.Art2 = {});

  B.COL = { r: '#ef5a6f', b: '#4d8fe8', g: '#43b36a', y: '#f2bd2c', p: '#9b6fe0' };
  B.COL_NAME = { r: 'červená', b: 'modrá', g: 'zelená', y: 'žlutá', p: 'fialová' };

  /* ---------------- symboly ---------------- */
  function shapePath(c, s, r) {
    c.beginPath();
    switch (s) {
      case 'heart':
        c.moveTo(0, r * 0.85);
        c.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.65, -r * 1.05, 0, -r * 0.42);
        c.bezierCurveTo(r * 0.65, -r * 1.05, r * 1.25, -r * 0.05, 0, r * 0.85);
        break;
      case 'star':
        for (let i = 0; i < 10; i++) {
          const a = -PI / 2 + (i * PI) / 5, q = i % 2 ? r * 0.45 : r;
          if (i) c.lineTo(Math.cos(a) * q, Math.sin(a) * q); else c.moveTo(Math.cos(a) * q, Math.sin(a) * q);
        }
        break;
      case 'moon':
        c.arc(0, 0, r * 0.9, PI * 0.25, PI * 1.75, false);
        c.arc(r * 0.42, -r * 0.05, r * 0.68, PI * 1.62, PI * 0.38, true);
        break;
      case 'drop':
        c.moveTo(0, -r);
        c.bezierCurveTo(r * 0.5, -r * 0.35, r * 0.85, r * 0.1, r * 0.75, r * 0.45);
        c.arc(0, r * 0.3, r * 0.75, 0.2, PI - 0.2);
        c.bezierCurveTo(-r * 0.85, r * 0.1, -r * 0.5, -r * 0.35, 0, -r);
        break;
      case 'circle': c.arc(0, 0, r * 0.82, 0, PI * 2); break;
      case 'square': { const q = r * 0.75, k = r * 0.22; c.moveTo(-q + k, -q); c.arcTo(q, -q, q, q, k); c.arcTo(q, q, -q, q, k); c.arcTo(-q, q, -q, -q, k); c.arcTo(-q, -q, q, -q, k); break; }
      case 'triangle': c.moveTo(0, -r * 0.9); c.lineTo(r * 0.92, r * 0.72); c.lineTo(-r * 0.92, r * 0.72); break;
      case 'fish':
        c.moveTo(-r * 0.95, 0);
        c.quadraticCurveTo(-r * 0.3, -r * 0.75, r * 0.35, -r * 0.1);
        c.lineTo(r * 0.95, -r * 0.6); c.lineTo(r * 0.8, 0); c.lineTo(r * 0.95, r * 0.6); c.lineTo(r * 0.35, r * 0.1);
        c.quadraticCurveTo(-r * 0.3, r * 0.75, -r * 0.95, 0);
        break;
      case 'paw':
        c.ellipse(0, r * 0.3, r * 0.48, r * 0.4, 0, 0, PI * 2);
        for (const [x, y] of [[-0.62, -0.18], [-0.24, -0.62], [0.24, -0.62], [0.62, -0.18]]) { c.moveTo(x * r + r * 0.2, y * r); c.ellipse(x * r, y * r, r * 0.2, r * 0.25, 0, 0, PI * 2); }
        break;
      case 'flower':
        for (let i = 0; i < 5; i++) { const a = (i * 2 * PI) / 5 - PI / 2; const x = Math.cos(a) * r * 0.5, y = Math.sin(a) * r * 0.5; c.moveTo(x + r * 0.38, y); c.arc(x, y, r * 0.38, 0, PI * 2); }
        break;
      case 'leaf':
        c.moveTo(-r * 0.85, r * 0.85);
        c.quadraticCurveTo(-r * 0.9, -r * 0.7, r * 0.9, -r * 0.9);
        c.quadraticCurveTo(r * 0.7, r * 0.9, -r * 0.85, r * 0.85);
        break;
      case 'bolt':
        c.moveTo(r * 0.2, -r); c.lineTo(-r * 0.6, r * 0.12); c.lineTo(-r * 0.02, r * 0.12); c.lineTo(-r * 0.25, r); c.lineTo(r * 0.62, -r * 0.18); c.lineTo(r * 0.05, -r * 0.18);
        break;
      default: c.arc(0, 0, r * 0.8, 0, PI * 2);
    }
    c.closePath();
  }
  // sym = {s: tvar, c: barva, p: vzor 0 plné / 1 pruhy / 2 puntíky}
  B.drawSymbol = function (c, sym, x, y, r) {
    c.save();
    c.translate(x, y);
    shapePath(c, sym.s, r);
    c.fillStyle = B.COL[sym.c] || '#888';
    c.fill('nonzero');
    if (sym.p) {
      c.save();
      shapePath(c, sym.s, r);
      c.clip('nonzero');
      c.fillStyle = 'rgba(255,255,255,0.75)';
      if (sym.p === 1) {
        c.rotate(-PI / 4);
        for (let k = -r * 2; k < r * 2; k += r * 0.36) c.fillRect(k, -r * 2, r * 0.15, r * 4);
      } else {
        for (let yy = -r; yy <= r; yy += r * 0.42) for (let xx = -r; xx <= r; xx += r * 0.42) { ell(c, xx + ((yy / r) * 3 % 2 ? r * 0.21 : 0), yy, r * 0.09, r * 0.09); c.fill(); }
      }
      c.restore();
    }
    shapePath(c, sym.s, r);
    c.lineWidth = Math.max(1.2, r * 0.09);
    c.strokeStyle = 'rgba(40,25,60,0.75)';
    c.lineJoin = 'round';
    c.stroke();
    c.restore();
  };
  B.symbolCanvas = function (sym, size, bg) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size * 2;
    cv.style.width = cv.style.height = size + 'px';
    const c = cv.getContext('2d');
    c.scale(2, 2);
    if (bg) { c.fillStyle = bg; ell(c, size / 2, size / 2, size / 2 - 1, size / 2 - 1); c.fill(); }
    B.drawSymbol(c, sym, size / 2, size / 2, size * 0.36);
    return cv;
  };

  /* ---------------- předměty k ukradení ---------------- */
  B.drawItem = function (c, kind, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (kind === 'ham') {
      c.fillStyle = '#f3a3a8'; ell(c, -2, 0, 11, 8, -0.3); c.fill();
      c.fillStyle = '#fbd3cf'; ell(c, -4, -2, 6, 4, -0.3); c.fill();
      c.strokeStyle = '#d97b84'; c.lineWidth = 1.2; ell(c, -2, 0, 11, 8, -0.3); c.stroke();
      c.fillStyle = '#fff6e8'; rr(c, 6, 1, 9, 4, 2); c.fill();
      ell(c, 15, 1.5, 2.8, 2.8); c.fill(); ell(c, 15, 4.8, 2.8, 2.8); c.fill();
    } else if (kind === 'fish') {
      c.fillStyle = '#7fb9e8'; rr(c, -10, -11, 20, 22, 5); c.fill();
      c.fillStyle = '#5c9ad0'; c.fillRect(-10, -11, 20, 5);
      A.drawTreat(c, 0, 3, 0.62, 0, true);
    } else if (kind === 'toy') {
      c.strokeStyle = '#c9a0b0'; c.lineWidth = 1.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(9, 2); c.quadraticCurveTo(16, 4, 15, 10); c.stroke();
      c.fillStyle = '#b9b3c4'; ell(c, 0, 1, 10, 7); c.fill();
      c.fillStyle = '#f2a6c0'; ell(c, -6, -5, 3.5, 3.5); c.fill(); ell(c, 0, -6, 3.5, 3.5); c.fill();
      c.fillStyle = '#3a2f45'; ell(c, -8, 0, 1.3, 1.3); c.fill();
      c.fillStyle = '#f2a6c0'; ell(c, -10.5, 2, 1.6, 1.4); c.fill();
    }
    c.restore();
  };

  /* ---------------- nábytek ---------------- */
  function frame(c, f) {
    // lokální souřadnice: střed kusu, L = delší strana vodorovně, zeď "nahoře"
    const w = f.w * 64, h = f.h * 64;
    const long = f.w >= f.h;
    let ang;
    if (f.w === f.h) ang = { up: 0, right: PI / 2, down: PI, left: -PI / 2 }[f.side] || 0;
    else if (long) ang = f.side === 'down' ? PI : 0;
    else ang = f.side === 'left' ? -PI / 2 : PI / 2;
    c.translate(f.x * 64 + w / 2, f.y * 64 + h / 2);
    c.rotate(ang);
    const L = long ? w : h, S = long ? h : w;
    return { L, S };
  }

  function fridge(c, f, st) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 5, Y = -S / 2 + 3, w = L - 10, h = S - 8;
    c.fillStyle = 'rgba(40,30,60,0.2)'; rr(c, X + 3, Y + 5, w, h, 8); c.fill();
    c.fillStyle = '#eef3f8'; rr(c, X, Y, w, h, 8); c.fill();
    c.fillStyle = '#d5dde8'; rr(c, X, Y + h - 10, w, 10, 6); c.fill();
    if (st && st.open) {
      c.fillStyle = 'rgba(255,248,200,0.9)'; rr(c, X + 4, Y + 4, w - 8, h - 16, 5); c.fill();
      c.fillStyle = '#f5f9fc'; c.save(); c.translate(X + w - 2, Y + h - 10); c.rotate(0.9); rr(c, -4, -2, 8, -(h - 12), 4); c.fill(); c.restore();
      if (st.ham) B.drawItem(c, 'ham', 0, -2, 1);
    } else {
      c.strokeStyle = '#c3cdd9'; c.lineWidth = 2; c.beginPath(); c.moveTo(X + 4, Y + h * 0.42); c.lineTo(X + w - 4, Y + h * 0.42); c.stroke();
      c.fillStyle = '#b6c1cf'; rr(c, X + w - 10, Y + 8, 4, 12, 2); c.fill();
      const dots = [[-12, -6, 'r'], [-2, -12, 'b'], [8, -4, 'y'], [-6, 6, 'g'], [6, 8, 'p']];
      for (const [dx, dy, col] of dots) { c.fillStyle = B.COL[col]; ell(c, dx, dy, 3.4, 3.4); c.fill(); }
      c.fillStyle = '#ffd36b'; rr(c, -5, Y + h - 8, 10, 5, 2); c.fill();
    }
  }
  function counter(c, f) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 3, Y = -S / 2 + 3, w = L - 6, h = S - 12;
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, X + 3, Y + 5, w, h, 6); c.fill();
    c.fillStyle = '#f4efe6'; rr(c, X, Y, w, h, 6); c.fill();
    c.fillStyle = '#d8cbb3'; c.fillRect(X, Y + h - 6, w, 6);
    // dřez
    c.fillStyle = '#c9d2dc'; rr(c, X + 10, Y + 9, 30, h - 22, 6); c.fill();
    c.fillStyle = '#aeb9c6'; ell(c, X + 25, Y + h / 2 - 2, 3, 3); c.fill();
    // sporák
    if (w > 120) {
      c.fillStyle = '#3d3a48'; rr(c, X + w - 56, Y + 8, 46, h - 20, 5); c.fill();
      c.strokeStyle = '#7a7690'; c.lineWidth = 2;
      for (const [dx, dy] of [[-13, -7], [10, -7], [-13, 8], [10, 8]]) { ell(c, X + w - 33 + dx, Y + h / 2 - 2 + dy, 6, 5); c.stroke(); }
    }
    // konvice
    c.fillStyle = '#9ed0c8'; ell(c, X + w * 0.5, Y + h / 2 - 2, 8, 8); c.fill();
  }
  function cabinet(c, f, st) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 7, Y = -S / 2 + 4, w = L - 14, h = S - 10;
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, X + 3, Y + 5, w, h, 6); c.fill();
    c.fillStyle = '#c99a68'; rr(c, X, Y, w, h, 6); c.fill();
    c.fillStyle = '#ddb07e'; rr(c, X + 4, Y + 4, w - 8, h - 8, 4); c.fill();
    if (st && st.open) {
      c.fillStyle = '#6b4a35'; rr(c, X + 6, Y + 6, w - 12, h - 12, 3); c.fill();
      if (st.fish) B.drawItem(c, 'fish', 0, 2, 0.95);
    } else {
      c.fillStyle = '#4a4660'; rr(c, -11, -9, 22, 18, 4); c.fill();
      c.fillStyle = '#9ef0b0';
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { ell(c, -6 + i * 6, -3 + j * 6, 1.6, 1.6); c.fill(); }
    }
  }
  function ktable(c, f) {
    const x = f.x * 64, y = f.y * 64, w = f.w * 64, h = f.h * 64;
    c.fillStyle = '#f2c9d2';
    for (const [cx, cy] of [[x + w / 2, y + 9], [x + w / 2, y + h - 9], [x + 9, y + h / 2], [x + w - 9, y + h / 2]]) { rr(c, cx - 11, cy - 7, 22, 14, 5); c.fill(); }
    c.fillStyle = 'rgba(40,30,60,0.18)'; ell(c, x + w / 2 + 3, y + h / 2 + 5, w * 0.36, h * 0.34); c.fill();
    c.fillStyle = '#e8d3a8'; ell(c, x + w / 2, y + h / 2, w * 0.36, h * 0.34); c.fill();
    c.fillStyle = '#ffffff'; ell(c, x + w / 2 - 12, y + h / 2 - 4, 9, 9); c.fill();
    c.fillStyle = '#f5d76e'; ell(c, x + w / 2 + 14, y + h / 2 + 6, 6, 6); c.fill();
  }
  function bed(c, f, st) {
    const w = f.w * 64, h = f.h * 64;
    const portrait = f.h > f.w;
    // hlava u zdi
    let headAng;
    if (portrait) headAng = f.side === 'down' ? PI : 0;
    else headAng = f.side === 'right' ? PI / 2 : -PI / 2;
    c.translate(f.x * 64 + w / 2, f.y * 64 + h / 2);
    c.rotate(headAng);
    const BW = portrait ? w : h, BL = portrait ? h : w; // šířka × délka postele (hlava nahoře)
    const X = -BW / 2 + 4, Y = -BL / 2 + 3;
    c.fillStyle = 'rgba(40,30,60,0.2)'; rr(c, X + 4, Y + 6, BW - 8, BL - 6, 12); c.fill();
    c.fillStyle = '#b07c54'; rr(c, X, Y, BW - 8, BL - 6, 12); c.fill();
    c.fillStyle = '#fffaf2'; rr(c, X + 5, Y + 12, BW - 18, BL - 22, 9); c.fill();
    c.fillStyle = '#ffffff'; rr(c, X + 12, Y + 16, BW - 32, 26, 10); c.fill();
    // páníček
    const awake = st && st.sleep > 80;
    c.fillStyle = '#6b4a35'; ell(c, 0, Y + 30, 13, 12); c.fill();
    c.fillStyle = '#f6d2bd'; ell(c, 0, Y + 34, 10, 9); c.fill();
    c.strokeStyle = '#6b4a35'; c.lineWidth = 1.4; c.lineCap = 'round';
    if (awake) { c.fillStyle = '#3a2a20'; ell(c, -4, Y + 34, 1.4, 1.8); c.fill(); ell(c, 4, Y + 34, 1.4, 1.8); c.fill(); }
    else { c.beginPath(); c.arc(-4, Y + 33, 2.4, 0.2, PI - 0.2); c.stroke(); c.beginPath(); c.arc(4, Y + 33, 2.4, 0.2, PI - 0.2); c.stroke(); }
    // peřina
    const lsWob = st && st.ls ? Math.sin(st.t * 6) * 2 : 0;
    c.fillStyle = '#9fb7ef'; rr(c, X + 6, Y + 44 + lsWob, BW - 20, BL - 56, 12); c.fill();
    c.fillStyle = '#b8caf5'; ell(c, -4, Y + 44 + (BL - 56) * 0.45 + lsWob, BW * 0.28, (BL - 56) * 0.3); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2; c.setLineDash([4, 5]);
    rr(c, X + 11, Y + 49 + lsWob, BW - 30, BL - 66, 9); c.stroke(); c.setLineDash([]);
  }
  function nightstand(c, f) {
    const { L, S } = frame(c, f);
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, -L / 2 + 10, -S / 2 + 12, L - 16, S - 18, 7); c.fill();
    c.fillStyle = '#d8b386'; rr(c, -L / 2 + 7, -S / 2 + 8, L - 14, S - 16, 7); c.fill();
    c.fillStyle = '#9b86cf'; ell(c, 0, -2, 7, 7); c.fill();
    c.fillStyle = '#e9e2d0'; ell(c, 0, -2, 11, 11); c.fill();
    c.strokeStyle = '#cfc6b0'; c.lineWidth = 2; ell(c, 0, -2, 9, 9); c.stroke();
  }
  function bath(c, f) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 3, Y = -S / 2 + 3, w = L - 6, h = S - 8;
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, X + 3, Y + 5, w, h, 16); c.fill();
    c.fillStyle = '#ffffff'; rr(c, X, Y, w, h, 16); c.fill();
    c.fillStyle = '#9fd8f2'; rr(c, X + 6, Y + 6, w - 12, h - 12, 12); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [dx, dy, r] of [[0.3, 0.4, 5], [0.38, 0.6, 3.5], [0.62, 0.45, 4.5], [0.7, 0.65, 3]]) { ell(c, X + w * dx, Y + h * dy, r, r); c.fill(); }
    c.fillStyle = '#ffd84d'; ell(c, X + w * 0.5, Y + h * 0.5, 4.5, 3.5); c.fill();
    c.fillStyle = '#b9c3cf'; rr(c, X + w - 14, Y + 8, 6, 12, 2); c.fill();
  }
  function washer(c, f) {
    const { L, S } = frame(c, f);
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, -L / 2 + 9, -S / 2 + 10, L - 14, S - 14, 8); c.fill();
    c.fillStyle = '#f5f7fa'; rr(c, -L / 2 + 6, -S / 2 + 6, L - 12, S - 12, 8); c.fill();
    c.fillStyle = '#cfd6df'; ell(c, 0, 3, 15, 15); c.fill();
    c.fillStyle = '#8fc6ee'; ell(c, 0, 3, 11, 11); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 3, 6, 0.3, 2.6); c.stroke();
    c.fillStyle = '#9aa6b4'; ell(c, -12, -16, 2.5, 2.5); c.fill(); ell(c, -5, -16, 2.5, 2.5); c.fill();
  }
  function sink(c, f) {
    const { L, S } = frame(c, f);
    c.fillStyle = 'rgba(40,30,60,0.15)'; ell(c, 3, 4, L * 0.34, S * 0.28); c.fill();
    c.fillStyle = '#ffffff'; ell(c, 0, 2, L * 0.34, S * 0.28); c.fill();
    c.fillStyle = '#cde7f5'; ell(c, 0, 4, L * 0.24, S * 0.18); c.fill();
    c.fillStyle = '#b9c3cf'; rr(c, -3, -S / 2 + 6, 6, 12, 2); c.fill();
    c.fillStyle = '#d6ecf7'; rr(c, -L / 2 + 8, -S / 2 + 2, L - 16, 5, 2); c.fill();
  }
  function shoerack(c, f) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 4, Y = -S / 2 + 8, w = L - 8, h = S - 18;
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, X + 3, Y + 5, w, h, 5); c.fill();
    c.fillStyle = '#b98a5c'; rr(c, X, Y, w, h, 5); c.fill();
    const cols = ['#ef5a6f', '#4d8fe8', '#3d3a48', '#f2bd2c', '#43b36a'];
    for (let i = 0; i < Math.floor(w / 24); i++) {
      c.fillStyle = cols[(i + f.v) % cols.length];
      ell(c, X + 12 + i * 24 - 4, Y + h / 2, 5, 10); c.fill();
      ell(c, X + 12 + i * 24 + 5, Y + h / 2, 5, 10); c.fill();
    }
  }
  function desk(c, f) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 4, Y = -S / 2 + 4, w = L - 8, h = S - 12;
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, X + 3, Y + 5, w, h, 6); c.fill();
    c.fillStyle = '#e4c79e'; rr(c, X, Y, w, h, 6); c.fill();
    c.fillStyle = '#5b5870'; rr(c, X + w * 0.2, Y + 8, w * 0.32, h - 18, 4); c.fill();
    c.fillStyle = '#9fd0f0'; rr(c, X + w * 0.22, Y + 10, w * 0.28, h - 24, 3); c.fill();
    c.fillStyle = '#ffffff'; c.save(); c.translate(X + w * 0.72, Y + h / 2); c.rotate(0.2); c.fillRect(-9, -11, 18, 22); c.restore();
  }
  function tvstand(c, f) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 4, Y = -S / 2 + 8, w = L - 8, h = S - 20;
    c.fillStyle = 'rgba(40,30,60,0.18)'; rr(c, X + 3, Y + 5, w, h, 6); c.fill();
    c.fillStyle = '#c99a68'; rr(c, X, Y, w, h, 6); c.fill();
    c.fillStyle = '#26232f'; rr(c, X + 12, Y - 4, w - 24, 9, 3); c.fill();
    c.fillStyle = 'rgba(160,190,255,0.35)'; c.fillRect(X + 16, Y - 2, (w - 32) * 0.4, 3);
    c.fillStyle = '#f5e6c8'; ell(c, X + w - 16, Y + h / 2 + 3, 5, 5); c.fill();
  }
  function wardrobe2(c, f) {
    const { L, S } = frame(c, f);
    const X = -L / 2 + 4, Y = -S / 2 + 4, w = L - 8, h = S - 8;
    c.fillStyle = 'rgba(40,30,60,0.2)'; rr(c, X + 3, Y + 5, w, h, 6); c.fill();
    c.fillStyle = '#9c6a45'; rr(c, X, Y, w, h, 6); c.fill();
    c.fillStyle = '#b07c54'; rr(c, X + 4, Y + 4, w - 8, h - 8, 4); c.fill();
    c.fillStyle = '#f5ddb0'; rr(c, X + w * 0.15, Y + 9, w * 0.28, h - 18, 4); c.fill();
    c.fillStyle = '#e8b4c4'; rr(c, X + w * 0.55, Y + 10, w * 0.3, h - 20, 4); c.fill();
  }

  B.drawPiece = function (c, f, st) {
    c.save();
    switch (f.kind) {
      case 'fridge': fridge(c, f, st); break;
      case 'counter': counter(c, f, st); break;
      case 'cabinet': cabinet(c, f, st); break;
      case 'ktable': ktable(c, f, st); break;
      case 'bed': bed(c, f, st); break;
      case 'nightstand': nightstand(c, f, st); break;
      case 'bath': bath(c, f, st); break;
      case 'washer': washer(c, f, st); break;
      case 'sink': sink(c, f, st); break;
      case 'shoerack': shoerack(c, f, st); break;
      case 'desk': desk(c, f, st); break;
      case 'tvstand': tvstand(c, f, st); break;
      case 'wardrobe': wardrobe2(c, f, st); break;
      default: {
        // kusy z Tiché tlapky
        const flip = f.w === f.h ? f.side === 'down' : (f.w > f.h ? f.side === 'down' : f.side === 'left');
        A.drawFurniture(c, { kind: f.kind, x: f.x, y: f.y, w: f.w, h: f.h, vert: f.h > f.w, flip, v: f.v }, 0, 0, 64);
      }
    }
    c.restore();
  };

  B.drawPelisek = function (c, x, y, t) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(40,30,60,0.2)'; ell(c, 2, 5, 26, 20); c.fill();
    c.fillStyle = '#c9a3e8'; ell(c, 0, 0, 26, 21); c.fill();
    c.fillStyle = '#f3e6ff'; ell(c, 0, 2, 18, 13); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2; c.setLineDash([3, 4]); ell(c, 0, 0, 22, 17); c.stroke(); c.setLineDash([]);
    A.drawPaw(c, 0, 3, 0.5, 'rgba(201,163,232,0.7)');
    c.restore();
  };
  B.drawCup = function (c, x, y, broken) {
    c.save(); c.translate(x, y);
    if (broken) {
      c.fillStyle = '#ffffff';
      for (const [dx, dy, a] of [[-6, -2, 0.3], [4, 3, 1.2], [7, -5, 2], [-2, 6, 2.6]]) { c.save(); c.translate(dx, dy); c.rotate(a); c.beginPath(); c.moveTo(0, -3); c.lineTo(3, 2); c.lineTo(-3, 2); c.closePath(); c.fill(); c.restore(); }
      c.fillStyle = 'rgba(140,90,50,0.5)'; ell(c, 0, 0, 9, 5); c.fill();
    } else {
      c.fillStyle = 'rgba(40,30,60,0.2)'; ell(c, 2, 3, 7, 7); c.fill();
      c.fillStyle = '#ffffff'; ell(c, 0, 0, 7, 7); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.beginPath(); c.arc(8, 0, 3.5, -1.3, 1.3); c.stroke();
      c.fillStyle = '#8a5a35'; ell(c, 0, 0, 5, 5); c.fill();
    }
    c.restore();
  };
  B.drawSensor = function (c, x, y, wall, on, t) {
    const off = { up: [0, -22], down: [0, 22], left: [-22, 0], right: [22, 0] }[wall] || [0, 0];
    c.save(); c.translate(x + off[0], y + off[1]);
    if (on) {
      const g = c.createRadialGradient(0, 0, 3, 0, 0, 90);
      g.addColorStop(0, 'rgba(255,230,140,0.7)'); g.addColorStop(1, 'rgba(255,230,140,0)');
      c.fillStyle = g; ell(c, 0, 0, 90, 90); c.fill();
    }
    c.fillStyle = on ? '#fff3c0' : '#eceaf2'; ell(c, 0, 0, 7, 7); c.fill();
    c.strokeStyle = '#9a93b0'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = on ? '#ffcc33' : '#d24b6a'; ell(c, 0, 0, 2.2, 2.2); c.fill();
    c.restore();
  };
})();
