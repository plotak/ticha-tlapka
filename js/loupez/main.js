/* Noční loupež – obrazovky, lobby, týden nocí, ovládání a synchronizace */
(function () {
  'use strict';
  const TT = window.TT, A = TT.Art, B = TT.Art2, LZ = TT.Loupez, S = TT.Sound;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const NAMES = { leos: { nom: 'Leoš', acc: 'Leoše', ins: 'Leošem' }, antena: { nom: 'Anténa', acc: 'Anténu', ins: 'Anténou' } };
  const ITEM_NAME = { ham: 'šunka', fish: 'rybičky', toy: 'myška' };
  const DAYS_ACC = ['', 'pondělí', 'úterý', 'středu', 'čtvrtek', 'pátek', 'sobotu', 'neděli'];

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* nic */ } },
  };

  const ITEM_ICON = {};
  function itemIcon(kind) {
    if (ITEM_ICON[kind]) return ITEM_ICON[kind];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 60;
    const c = cv.getContext('2d');
    B.drawItem(c, kind, 30, 30, 1.7);
    ITEM_ICON[kind] = cv.toDataURL();
    return ITEM_ICON[kind];
  }

  /* ---------------- obrazovky ---------------- */
  let current = 'scr-menu';
  function show(id) {
    current = id;
    $$('.screen').forEach((e) => e.classList.toggle('active', e.id === id));
    if (id === 'scr-game') requestAnimationFrame(() => { view.resize(); mini.resize(); });
    if (id === 'scr-menu') updateRecord();
  }
  function overlay(html) {
    $('#overlay').classList.remove('hidden');
    const card = $('#overlay-card');
    card.innerHTML = html;
    return card;
  }
  function hideOverlay() { $('#overlay').classList.add('hidden'); }
  let toastTimer = null;
  function toast(html, ms, warn) {
    const t = $('#toast');
    t.innerHTML = html;
    t.classList.toggle('warn', !!warn);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 3200);
  }
  function menuStatus(msg, err) { const el = $('#menu-status'); el.textContent = msg || ''; el.classList.toggle('err', !!err); }
  function lobbyStatus(msg, err) { const el = $('#lobby-status'); el.textContent = msg || ''; el.classList.toggle('err', !!err); }
  function portraitCanvas(cv, size) { cv.width = size * 2; cv.height = size * 2; cv.style.width = size + 'px'; cv.style.height = size + 'px'; }
  function updateRecord() {
    const best = store.get('loupez.best', 0);
    $('#menu-record').textContent = best ? 'Nejlepší týden: ' + best + ' ' + (best === 1 ? 'noc' : best < 5 ? 'noci' : 'nocí') + ' bez chycení' + (best >= 7 ? ' – celý týden! 🏆' : '') : '';
  }

  /* ---------------- vykreslování ---------------- */
  const view = new LZ.View($('#world'));
  const mini = new LZ.View($('#mini'));
  window.addEventListener('resize', () => { view.resize(); mini.resize(); });

  // úvodní scéna: Leoš nese šunku, Anténa radí ze skříně
  const menuCv = $('#menu-scene');
  menuCv.width = 1040; menuCv.height = 520;
  function drawMenu(t) {
    const c = menuCv.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    const w = 520, h = 260;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2e2550'); g.addColorStop(1, '#4a3a78');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3a2f5e'; c.fillRect(0, h * 0.7, w, h * 0.3);
    // lednička se světlem
    const fx = 330, fy = 60;
    const lg = c.createRadialGradient(fx + 40, fy + 90, 10, fx + 40, fy + 90, 170);
    lg.addColorStop(0, 'rgba(255,240,180,0.55)'); lg.addColorStop(1, 'rgba(255,240,180,0)');
    c.fillStyle = lg; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e9eef5'; A.rr(c, fx, fy, 80, 140, 10); c.fill();
    c.fillStyle = '#fff6cf'; A.rr(c, fx + 6, fy + 8, 68, 124, 6); c.fill();
    c.fillStyle = '#dfe6ee'; c.save(); c.translate(fx + 80, fy); c.transform(1, 0.25, 0, 1, 0, 0); A.rr(c, 0, 0, 40, 140, 6); c.fill(); c.restore();
    c.fillStyle = '#cfe0ee'; c.fillRect(fx + 8, fy + 50, 64, 3); c.fillRect(fx + 8, fy + 92, 64, 3);
    B.drawItem(c, 'ham', fx + 40, fy + 36, 1.3);
    // skříň s Anténou
    c.fillStyle = '#8d5f3f'; A.rr(c, 40, 70, 110, 150, 8); c.fill();
    c.fillStyle = '#a5714c'; A.rr(c, 48, 80, 45, 132, 4); c.fill(); A.rr(c, 97, 80, 45, 132, 4); c.fill();
    const blink = (t % 5) > 4.85;
    A.drawCat(c, 'antena', 98, 72, 1.15, { time: t, facing: 1, eyes: blink ? 'closed' : ((t % 6) < 3 ? 'smug' : 'open'), look: 1, noShadow: true, phase: 1 });
    // bublina
    A.drawBubble(c, 140, 22, (t % 8) < 4 ? 'Teď! Doleva!' : 'Stůj! Vrzá to!', 1);
    // Leoš plíživě
    const lx = 230 + Math.sin(t * 0.8) * 30;
    A.drawCat(c, 'leos', lx, 228, 1.25, { time: t, facing: 1, sy: 0.88, sx: 1.08, look: 1, eyes: 'open', phase: 0.3 });
    B.drawItem(c, 'ham', lx + 14, 192, 0.75);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (const [sx, sy] of [[200, 40], [260, 25], [470, 30], [490, 70]]) { A.ell(c, sx, sy, 1.2, 1.2); c.fill(); }
  }
  $$('.cat-card canvas').forEach((cv) => portraitCanvas(cv, 150));

  let lastNow = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0.016;
    lastNow = now;
    const s = now / 1000;
    if (current === 'scr-menu') drawMenu(s);
    else if (current === 'scr-lobby') {
      $$('.cat-card').forEach((card, i) => {
        const kind = card.dataset.cat;
        const bl = ((s + i * 1.7) % 4.6) > 4.45;
        A.drawPortrait(card.querySelector('canvas'), kind, { full: true, time: s + i, eyes: bl ? 'closed' : kind === 'antena' && (s % 6) < 3.5 ? 'smug' : 'open' });
      });
    } else if (current === 'scr-game') {
      if (G.role === 'lookout' && G.target) smoothDyn(dt);
      view.frame(dt);
      if (G.mode === 'solo') mini.frame(dt);
    }
  }
  requestAnimationFrame(loop);

  /* ===================== LOBBY ===================== */
  let L = null, pendingJoin = null;
  const myCat = () => (L.mode === 'guest' ? L.guestCat : L.hostCat);
  function renderLobby() {
    if (!L) return;
    $('#lobby-title').textContent = L.mode === 'host' ? 'Nová hra' : 'Místnost ' + (L.code || '');
    $('#room-box').style.display = L.mode === 'host' ? '' : 'none';
    $('#room-code').textContent = L.code || '····';
    $('#btn-copy').style.display = L.code ? '' : 'none';
    $$('.cat-card').forEach((card) => {
      const mine = card.dataset.cat === myCat();
      card.classList.toggle('mine', mine);
      card.classList.toggle('theirs', !mine);
      card.querySelector('.cat-owner').textContent = mine ? 'Ty' : L.connected ? 'Parťák' : 'volná';
    });
    $('.settings').classList.toggle('locked', L.mode === 'guest');
    $('#set-start').value = String(L.start || 1);
    $('#btn-start').style.display = L.mode === 'guest' ? 'none' : '';
    $('#btn-start').disabled = !L.connected;
  }
  function sendLobby() { if (L && L.link) L.link.send({ t: 'lobby', hostCat: L.hostCat, guestCat: L.guestCat, start: L.start, code: L.code }); }
  function pickCat(who, cat) {
    if (!L || !A.CATS[cat]) return;
    if (who === 'host') { if (cat !== L.hostCat) { L.guestCat = L.hostCat; L.hostCat = cat; } }
    else if (cat !== L.guestCat) { L.hostCat = L.guestCat; L.guestCat = cat; }
    if (L.mode === 'host' && !L.connected && L.pending && L.pending.setCat) L.pending.setCat(L.hostCat);
    sendLobby();
    renderLobby();
  }
  function leaveLobby() {
    if (L) { if (L.pending) L.pending.cancel(); if (L.link && !L.started) L.link.close(); }
    L = null;
    show('scr-menu');
  }
  function lobbyClosed() {
    if (current !== 'scr-lobby' || !L) return;
    const wasGuest = L.mode === 'guest';
    leaveLobby();
    menuStatus(wasGuest ? 'Hostitel zavřel místnost.' : 'Parťák se odpojil. Založ hru znovu.', true);
  }

  $('#btn-host').addEventListener('click', () => {
    S.unlock(); S.play('click'); menuStatus('');
    if (!TT.Net.available()) { menuStatus('Nenačetla se knihovna pro online hru. Zkus obnovit stránku.', true); return; }
    L = { mode: 'host', hostCat: 'leos', guestCat: 'antena', connected: false, code: null, start: 1 };
    show('scr-lobby');
    lobbyStatus('Zakládám místnost…');
    renderLobby();
    L.pending = TT.Net.host({
      onCode(code) { if (!L) return; L.code = code; lobbyStatus('Čekám na parťáka. Místnost uvidí v menu v seznamu, nebo mu pošli kód.'); renderLobby(); },
      onLink(link) {
        if (!L) { link.close(); return; }
        L.link = link; L.connected = true;
        link.onMessage = (m) => { if (m.t === 'hello') sendLobby(); else if (m.t === 'pick') { pickCat('guest', m.cat); S.play('meow', m.cat); } };
        link.onClose = lobbyClosed;
        lobbyStatus('Parťák je tady! 🐾 Vyberte si kočky a jdeme krást.');
        S.play('meow', L.guestCat);
        sendLobby(); renderLobby();
      },
      onError(msg) { lobbyStatus(msg, true); },
    }, { cat: 'leos' });
  });

  function joinGame(raw) {
    const code = String(raw || '').trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { menuStatus('Kód má 4 písmena.', true); return; }
    if (!TT.Net.available()) { menuStatus('Nenačetla se knihovna pro online hru. Zkus obnovit stránku.', true); return; }
    if (L) return;
    menuStatus('Připojuji se k místnosti ' + code + '…');
    $('#btn-join').disabled = true;
    if (pendingJoin) pendingJoin.cancel();
    pendingJoin = TT.Net.join(code, {
      onLink(link) {
        pendingJoin = null;
        $('#btn-join').disabled = false;
        L = { mode: 'guest', link, code, hostCat: 'leos', guestCat: 'antena', connected: true, start: 1 };
        link.onMessage = (m) => {
          if (m.t === 'lobby') { L.hostCat = m.hostCat; L.guestCat = m.guestCat; L.start = m.start; L.code = m.code || L.code; renderLobby(); }
          else if (m.t === 'night') startGuest(m);
        };
        link.onClose = lobbyClosed;
        link.send({ t: 'hello' });
        menuStatus('');
        show('scr-lobby');
        lobbyStatus('Připojeno! Vyber si kočku. Týden spustí ten, kdo místnost založil.');
        renderLobby();
        S.play('meow', 'leos');
      },
      onError(msg) { pendingJoin = null; $('#btn-join').disabled = false; menuStatus(msg, true); },
    });
  }
  $('#btn-join').addEventListener('click', () => { S.unlock(); S.play('click'); joinGame($('#join-code').value); });
  $('#join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') { S.unlock(); joinGame(e.target.value); } });
  $('#join-code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  $('#btn-leave').addEventListener('click', () => { S.play('click'); leaveLobby(); });
  $('#btn-copy').addEventListener('click', () => {
    if (!L || !L.code) return;
    const url = location.protocol.startsWith('http') ? location.origin + location.pathname + '#' + L.code : L.code;
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => lobbyStatus('Zkopírováno! Pošli to parťákovi.'), () => lobbyStatus('Odkaz: ' + url));
    else lobbyStatus('Odkaz: ' + url);
  });
  $$('.cat-card').forEach((card) => card.addEventListener('click', () => {
    if (!L) return;
    const cat = card.dataset.cat;
    if (cat === myCat()) return;
    S.play('meow', cat);
    if (L.mode === 'guest') L.link.send({ t: 'pick', cat }); else pickCat('host', cat);
  }));
  $('#set-start').addEventListener('change', () => { if (!L || L.mode === 'guest') return; L.start = +$('#set-start').value; sendLobby(); });
  $('#btn-start').addEventListener('click', () => {
    if (!L || L.mode !== 'host' || !L.connected) return;
    S.unlock();
    L.started = true;
    startGame({ mode: 'host', link: L.link, me: 0, cats: [L.hostCat, L.guestCat], start: L.start || 1 });
  });
  $('#btn-solo').addEventListener('click', () => {
    S.unlock(); S.play('click'); menuStatus('');
    const cat = Math.random() < 0.5 ? 'leos' : 'antena';
    startGame({ mode: 'solo', link: null, me: 0, cats: [cat, cat === 'leos' ? 'antena' : 'leos'], start: 1 });
  });
  $('#btn-help').addEventListener('click', () => { S.unlock(); showHelp(); });

  /* ===================== HRA ===================== */
  const G = {
    mode: null, link: null, me: 0, cats: ['leos', 'antena'],
    week: { night: 1, lives: 3, attempt: 0, done: 0, start: 1 },
    N: null, nightNo: 1, burglar: 0, role: 'lookout', burglarCat: 'leos',
    sim: null, dyn: null, target: null, phase: 'idle',
    ready: [false, false], readyPh: null, readyNext: null,
    panel: null, sel: null, keys: [], sneak: false, lastSnap: 0, timers: [], simTimer: null, lastTick: 0,
  };
  const later = (fn, ms) => { const id = setTimeout(fn, ms); G.timers.push(id); return id; };
  const send = (m) => { if (G.link) G.link.send(m); };
  const isHostish = () => G.mode === 'host' || G.mode === 'solo';

  function startGame(o) {
    stopGame();
    G.mode = o.mode; G.link = o.link; G.me = o.me; G.cats = o.cats;
    if (G.link) {
      G.link.onMessage = onNet;
      G.link.onClose = () => { if (G.phase !== 'dead' && G.mode) onDisconnect(); };
    }
    show('scr-game');
    S.play('start');
    if (isHostish()) hostStartWeek(o.start || 1);
  }
  function startGuest(firstNight) {
    L.started = true;
    startGame({ mode: 'guest', link: L.link, me: 1, cats: firstNight.cats });
    onNet(firstNight);
  }
  function stopGame() {
    G.timers.forEach(clearTimeout); G.timers = [];
    clearInterval(G.simTimer); G.simTimer = null;
    G.sim = null; G.phase = 'idle'; G.panel = null; closePanel();
  }

  /* ---------- hostitel řídí týden ---------- */
  function hostStartWeek(start) {
    G.week = { night: start, lives: 3, attempt: 0, done: 0, start };
    hostStartNight();
  }
  function hostStartNight() {
    const seed = (Math.random() * 4294967296) >>> 0;
    const burglar = G.mode === 'solo' ? 0 : G.week.attempt % 2;
    const msg = { t: 'night', night: G.week.night, seed, burglar, lives: G.week.lives, cats: G.cats, attempt: G.week.attempt, done: G.week.done, start: G.week.start };
    send(msg);
    setupNight(msg);
    waitReady('brief', () => { send({ t: 'go' }); startPlay(); });
  }
  function hostOnEnd(result, stats) {
    if (G.phase !== 'play') return;
    const win = result === 'win';
    if (win) { G.week.done = G.week.night; G.week.night++; } else G.week.lives--;
    G.week.attempt++;
    const weekWon = G.week.night > 7;
    const over = G.week.lives <= 0 || weekWon;
    const msg = { t: 'result', result, stats, week: Object.assign({}, G.week), over, weekWon };
    send(msg);
    showResult(msg);
    if (!over) waitReady('result', hostStartNight);
  }
  function waitReady(ph, next) { G.readyPh = ph; G.ready = [false, G.mode === 'solo']; G.readyNext = next; }
  function readyFrom(slot, ph) {
    if (ph !== G.readyPh) return;
    G.ready[slot] = true;
    if (G.ready[0] && G.ready[1] && G.readyNext) { const n = G.readyNext; G.readyNext = null; n(); }
  }
  function localReady(ph) { if (isHostish()) readyFrom(0, ph); else send({ t: 'ready', ph }); }

  function onNet(m) {
    switch (m.t) {
      case 'night': setupNight(m); break;
      case 'go': startPlay(); break;
      case 's': if (G.role === 'lookout' && G.phase === 'play') { G.target = m.d; if (!G.dyn) G.dyn = JSON.parse(JSON.stringify(m.d)); } break;
      case 'e': if (G.role === 'lookout') onEvent(m.e, true); break;
      case 'end': if (G.mode === 'host') hostOnEnd(m.result, m.stats); break;
      case 'result': showResult(m); break;
      case 'ready': if (G.mode === 'host') readyFrom(1, m.ph); break;
      case 'again': if (G.mode === 'host' && G.phase === 'over') hostStartWeek(G.week.start); break;
      case 'bye': onDisconnect(); break;
      default: break;
    }
  }

  // hlídka plynule dojíždí za posledním snímkem
  function smoothDyn(dt) {
    const t = G.target;
    if (!G.dyn) G.dyn = JSON.parse(JSON.stringify(t));
    const d = G.dyn;
    const k = Math.min(1, dt * 14);
    const nx = d.x + (t.x - d.x) * k, ny = d.y + (t.y - d.y) * k;
    let v = t.v;
    if (t.v && d.v) v = [d.v[0] + (t.v[0] - d.v[0]) * k, d.v[1] + (t.v[1] - d.v[1]) * k, t.v[2]];
    Object.assign(d, t, { x: Math.abs(t.x - nx) < 0.01 ? t.x : nx, y: Math.abs(t.y - ny) < 0.01 ? t.y : ny, v });
    view.setDyn(d);
  }

  function initialDyn(N) {
    return {
      x: N.pel[0], y: N.pel[1], f: 'down', c: null, sl: 0, ls: false, t: N.time, h: false, sn: false,
      v: N.vac ? [N.vac.x, N.vac.y, N.vac.dir] : null, d: [], fo: false, co: false, tf: false, cb: [],
      so: N.sensors.map(() => false), se: [], av: {},
    };
  }

  /* ---------- příprava noci ---------- */
  function setupNight(m) {
    stopSimOnly();
    G.timers.forEach(clearTimeout); G.timers = [];
    G.nightNo = m.night;
    G.week.lives = m.lives; G.week.night = m.night; G.week.done = m.done || 0; G.week.start = m.start || G.week.start;
    G.cats = m.cats;
    G.N = LZ.genNight(m.seed, m.night);
    G.burglar = m.burglar;
    G.role = G.mode === 'solo' ? 'burglar' : (m.burglar === G.me ? 'burglar' : 'lookout');
    G.burglarCat = G.cats[m.burglar];
    G.dyn = initialDyn(G.N);
    G.target = null;
    G.phase = 'brief';
    closePanel();
    view.setNight(G.N, G.role, G.burglarCat);
    view.setDyn(G.dyn);
    if (G.mode === 'solo') { mini.setNight(G.N, 'lookout', G.burglarCat); mini.setDyn(G.dyn); }
    const showSide = G.role === 'lookout' || G.mode === 'solo';
    $('#side').classList.toggle('hidden', !showSide);
    $('#mini-card').style.display = G.mode === 'solo' ? '' : 'none';
    fillSide();
    requestAnimationFrame(() => { view.resize(); mini.resize(); });
    hud();
    $('#hint').textContent = G.role === 'burglar'
      ? 'Šipky / WASD – chůze · drž Shift – plížení (tišší) · E nebo mezerník – akce'
      : 'Ty jen mluvíš! Lupič vidí jen kousek kolem sebe a neví, kde co je.';
    showBriefing(m);
  }

  function fillSide() {
    const N = G.N;
    const ph = $('#photo');
    ph.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'photo-grid';
    grid.style.gridTemplateColumns = 'repeat(' + N.magnets.cols + ', auto)';
    const size = N.magnets.cols * N.magnets.rows > 6 ? 46 : 54;
    N.magnets.answer.forEach((mi) => grid.appendChild(B.symbolCanvas(N.magnets.mags[mi], size, '#ffffff')));
    ph.appendChild(grid);
    $('#photo-card').style.display = N.items.includes('ham') ? '' : 'none';
    const cd = $('#code');
    cd.innerHTML = '';
    if (N.keypad && N.items.includes('fish')) {
      const seq = document.createElement('div');
      seq.className = 'code-seq';
      N.keypad.code.forEach((bi, k) => {
        const st = document.createElement('div');
        st.className = 'code-step';
        st.appendChild(B.symbolCanvas(N.keypad.buttons[bi], 50, null));
        const n = document.createElement('span'); n.textContent = (k + 1) + '.';
        st.appendChild(n);
        seq.appendChild(st);
      });
      cd.appendChild(seq);
      $('#code-card').style.display = '';
    } else $('#code-card').style.display = 'none';
  }

  function showBriefing(m) {
    const N = G.N;
    const bCat = G.burglarCat, lCat = bCat === 'leos' ? 'antena' : 'leos';
    const iAmBurglar = G.role === 'burglar';
    const hazards = [];
    if (N.vac) hazards.push('🤖 po bytě jezdí vysavač');
    if (N.sensors.length) hazards.push('💡 lampy s čidlem' + (bCat === 'leos' ? ' – Leoš si u nich vypaluje oči a zasekne se' : ''));
    if (N.cups.length && bCat === 'antena') hazards.push('☕ hrnky na stole – Anténa je shodí, když se neplíží');
    hazards.push('🪵 vrzající prkna, ' + (N.creak.length > 40 ? 'hodně' : 'pár'));
    const lives = '❤️'.repeat(G.week.lives) + '🤍'.repeat(Math.max(0, 3 - G.week.lives));
    const roleText = G.mode === 'solo'
      ? '<p class="ov-text">Trénink: plížíš se a zároveň vidíš i to, co by viděla hlídka (vpravo).</p>'
      : '';
    const card = overlay(
      '<div class="ov-kicker">Noc ' + m.night + ' ze 7 · ' + lives + '</div>' +
      '<div class="ov-title">' + N.day + '</div>' +
      (G.mode === 'solo' ? roleText :
        '<div class="brief-roles">' +
        '<div class="brief-role' + (iAmBurglar ? ' me' : '') + '"><canvas data-k="' + bCat + '"></canvas><b>' + NAMES[bCat].nom + ' se plíží' + (iAmBurglar ? ' (ty)' : '') + '</b><span>Vidí jen kousek kolem sebe. Chodí, plíží se, otvírá.</span></div>' +
        '<div class="brief-role' + (!iAmBurglar ? ' me' : '') + '"><canvas data-k="' + lCat + '"></canvas><b>' + NAMES[lCat].nom + ' hlídá' + (!iAmBurglar ? ' (ty)' : '') + '</b><span>Ze skříně vidí celý byt a ví, jak na zámky. Jen mluví.</span></div>' +
        '</div>') +
      '<div class="ov-text">Ukradněte a doneste do pelíšku: <b>' + N.items.map((i) => ITEM_NAME[i]).join(', ') + '</b>. Do 6:00 a bez probuzení páníčka.</div>' +
      '<ul class="brief-list">' + hazards.map((h) => '<li>' + h + '</li>').join('') + '</ul>' +
      '<div class="ov-buttons"><button class="btn big primary" id="ov-ready">' + (iAmBurglar ? 'Jdu na to!' : 'Jsem na skříni!') + '</button></div>' +
      '<div class="ov-small" id="ov-wait"></div>'
    );
    card.querySelectorAll('canvas[data-k]').forEach((cv) => { portraitCanvas(cv, 90); A.drawPortrait(cv, cv.dataset.k, { full: true, eyes: cv.dataset.k === 'antena' ? 'smug' : 'open' }); });
    card.querySelector('#ov-ready').addEventListener('click', (e) => {
      e.target.disabled = true;
      S.play('click');
      $('#ov-wait').textContent = G.mode === 'solo' ? '' : 'Čekám na parťáka…';
      localReady('brief');
    });
  }

  /* ---------- noc běží ---------- */
  function startPlay() {
    hideOverlay();
    G.phase = 'play';
    G.keys = []; G.sneak = false;
    if (G.role === 'burglar') {
      G.sim = new LZ.Sim(G.N, G.burglarCat, { onEvent: (e) => { onEvent(e, false); if (G.mode !== 'solo') send({ t: 'e', e }); } });
      G.lastTick = performance.now();
      G.simTimer = setInterval(simTick, 33);
      toast(G.mode === 'solo' ? 'Najdi cestu podle mapy vpravo. Šipky = chůze, Shift = plížení, E = akce.' : 'Ptej se hlídky, kudy jít. Šipky = chůze, Shift = plížení, E = akce.', 4500);
    } else {
      toast('Naviguj! Lupič je ten se svítícím kroužkem. Hlídej spánek páníčka.', 4500);
    }
    S.play('fridge');
  }
  function stopSimOnly() { clearInterval(G.simTimer); G.simTimer = null; G.sim = null; }

  function simTick() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - G.lastTick) / 1000);
    G.lastTick = now;
    const sim = G.sim;
    if (!sim || G.phase !== 'play') return;
    const dir = G.keys.length ? G.keys[G.keys.length - 1] : null;
    sim.update(dt, { dir, sneak: G.sneak, busy: !!G.panel });
    if (!G.sim) return;
    G.dyn = sim.snapshot();
    view.setDyn(G.dyn);
    if (G.mode === 'solo') mini.setDyn(G.dyn);
    if (G.mode !== 'solo' && now - G.lastSnap > 110) { G.lastSnap = now; send({ t: 's', d: G.dyn }); }
    const tg = sim.target();
    const pr = $('#prompt');
    if (sim.hyp > 0 && !sim.ended) { pr.innerHTML = '👀🔥 ' + NAMES[G.burglarCat].nom + ' si vypaluje oči…'; pr.style.display = 'block'; }
    else if (sim.stun > 0 && !sim.ended) { pr.innerHTML = '😵 leknutí…'; pr.style.display = 'block'; }
    else if (tg && !G.panel && !sim.ended) { pr.innerHTML = '<kbd>E</kbd>' + tg.text; pr.style.display = 'block'; }
    else pr.style.display = 'none';
    hud();
  }

  // HUD každého snímku (lupič volá ze simTick, hlídka z časovače)
  setInterval(() => { if (G.role === 'lookout' && G.phase === 'play') hud(); }, 120);

  function hud() {
    const N = G.N, d = G.role === 'lookout' ? (G.target || G.dyn) : G.dyn;
    if (!N || !d) return;
    const lives = '❤️'.repeat(G.week.lives) + '🤍'.repeat(Math.max(0, 3 - G.week.lives));
    $('#tb-day').textContent = N.day + ' · noc ' + G.nightNo + '/7';
    $('#tb-lives').textContent = lives;
    const el = N.time - d.t, frac = Math.max(0, Math.min(1, el / N.time));
    const mins = Math.floor(frac * 360);
    $('#tb-clock').textContent = Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
    const fill = $('#tb-clockfill');
    fill.style.width = (frac * 100).toFixed(1) + '%';
    fill.classList.toggle('late', frac > 0.8);
    const lCat = G.burglarCat === 'leos' ? 'antena' : 'leos';
    $('#tb-role').textContent = G.mode === 'solo' ? 'Trénink – plížíš se jako ' + NAMES[G.burglarCat].nom
      : G.role === 'burglar' ? 'Plížíš se jako ' + NAMES[G.burglarCat].nom + ' · hlídá ' + NAMES[lCat].nom
        : 'Hlídáš ze skříně · plíží se ' + NAMES[G.burglarCat].nom;
    const items = N.items.map((it) => {
      const done = d.d && d.d.includes(it), carry = d.c === it;
      return '<div class="it' + (done ? ' done' : carry ? ' carry' : '') + '"><img src="' + itemIcon(it) + '" alt="">' + ITEM_NAME[it] + (done ? ' ✓' : carry ? ' · v puse' : '') + '</div>';
    }).join('');
    if ($('#tb-items').dataset.k !== items) { $('#tb-items').innerHTML = items; $('#tb-items').dataset.k = items; }
    if (G.role === 'lookout' || G.mode === 'solo') {
      $('#sleep-fill').style.width = Math.min(100, d.sl) + '%';
      const txt = d.ls ? '⚠️ Převaluje se! Hlavně ticho!' : d.sl > 75 ? '😾 Skoro vzhůru!' : d.sl > 45 ? '😐 Neklidně spí' : '😴 Tvrdě spí';
      $('#sleep-text').textContent = txt + ' (' + Math.round(d.sl) + ' %)';
      $('#sleep-card').classList.toggle('ls', !!d.ls);
    }
  }

  /* ---------- události (zvuky, nápisy) ---------- */
  function onEvent(e, remote) {
    const N = G.N;
    if (!N) return;
    const burg = G.role === 'burglar';
    const bed = N.furn.find((f) => f.kind === 'bed');
    const bx = bed ? bed.x + bed.w / 2 - 0.5 : 0, by = bed ? bed.y : 0;
    const name = NAMES[G.burglarCat].nom;
    switch (e.t) {
      case 'creak': view.addText(e.at[0], e.at[1], 'vrz!', '#ffb067', 24); view.addRing(e.at[0], e.at[1], 'rgba(255,160,80,0.9)'); S.play('creak'); if (G.mode === 'solo') mini.addRing(e.at[0], e.at[1]); break;
      case 'noise':
        if (!burg || G.mode === 'solo') { view.addRing(bx, by, 'rgba(255,90,110,0.8)', 0.6); }
        break;
      case 'ls':
        if (e.on) { S.play('rustle'); if (!burg || G.mode === 'solo') toast('⚠️ Páníček se převaluje! Teď ani hnout!', 2500, true); }
        break;
      case 'mumble': view.addText(bx, by, 'mmm…', '#d9c8ff', 20, 1.6); S.play('mumble'); break;
      case 'sensor': {
        const s = N.sensors[e.k];
        view.addText(s.x, s.y, 'cvak! světlo', '#ffe27a', 20);
        S.play('bulb');
        if (e.leos) { S.play('ritual'); toast('💡 Leoš uviděl rozsvícenou lampu a vypaluje si oči… 🔥👀 Chvíli se nehne.', 3500); }
        break;
      }
      case 'cup': view.addText(e.at[0], e.at[1], 'CINK! 💥', '#ffffff', 26); S.play('crash'); toast('😼 ' + name + ' to nevydržela a shodila hrnek ze stolu!', 3000, true); break;
      case 'vac': view.addText(e.at[0], e.at[1], 'BUM!', '#9ad7ff', 26); S.play('vacuum'); S.play('meow', G.burglarCat, 1.4); toast('🤖 Srážka s vysavačem!', 2200, true); break;
      case 'take': S.play('pop'); if (burg) toast('V puse: <b>' + ITEM_NAME[e.item] + '</b>. Teď hurá do pelíšku!', 2600); break;
      case 'drop': S.play('item'); view.addText(N.pel[0], N.pel[1], ITEM_NAME[e.item] + ' ✓', '#b9ffcf', 22); break;
      case 'open': S.play(e.what === 'fridge' ? 'fridge' : 'unlock'); toast(e.what === 'fridge' ? '🧲 Lednička je otevřená!' : '🔓 Skříňka je otevřená!', 2400); break;
      case 'search': S.play('sniff'); if (e.found) toast('🐭 Myška nalezena!', 2200); else { const f = N.furn[N.hides[e.h].f]; view.addText(f.x + f.w / 2 - 0.5, f.y, 'nic tu není', '#ffffff', 18); } break;
      case 'swap': if (burg) S.play('clink'); break;
      case 'wrong': S.play('rattle'); if (burg) view.addText(G.dyn.x, G.dyn.y, 'chrast!', '#ff9aa8', 22); else toast('🔒 Špatné tlačítko! Zámek zachrastil.', 2200, true); break;
      case 'end':
        if (burg) {
          closePanel();
          $('#prompt').style.display = 'none';
          stopSimOnly();
          if (isHostish()) hostOnEnd(e.result, e.stats);
          else send({ t: 'end', result: e.result, stats: e.stats });
        }
        break;
      default: break;
    }
    void remote;
  }

  /* ---------- konec noci ---------- */
  function showResult(m) {
    stopSimOnly();
    closePanel();
    $('#prompt').style.display = 'none';
    G.phase = m.over ? 'over' : 'result';
    const N = G.N;
    const st = m.stats || {};
    const time = N ? (() => { const frac = Math.min(1, (st.time || 0) / N.time); const mins = Math.floor(frac * 360); return Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0'); })() : '';
    let title, text;
    if (m.result === 'win') { title = 'Hostina! 🍖'; text = 'Všechno je v pelíšku a páníček nic netuší.'; S.play('win'); later(() => S.play('purr'), 500); }
    else if (m.result === 'caught') { title = 'Páníček se probudil! 😾'; text = '„Kdo to tu dělá v noci bordel?!“'; S.play('caught'); }
    else { title = 'Zazvonil budík ⏰'; text = 'Ráno přišlo dřív než hostina.'; S.play('alarm'); }
    const lives = '❤️'.repeat(m.week.lives) + '🤍'.repeat(Math.max(0, 3 - m.week.lives));
    const stats = '<div class="ov-small">Čas ' + time + ' · vrznutí ' + (st.creaks || 0) + '× · páníček nejvíc ' + (st.maxSleep || 0) + ' % · špatná tlačítka ' + (st.wrong || 0) + '×</div>';
    let html = '<div class="ov-kicker">' + (N ? N.day : '') + ' · ' + lives + '</div><div class="ov-title">' + title + '</div><p class="ov-text">' + text + '</p>' + stats;
    if (m.over) {
      const nights = m.week.done ? m.week.done - (m.week.start || 1) + 1 : 0;
      const best = Math.max(store.get('loupez.best', 0), nights);
      store.set('loupez.best', best);
      html += m.weekWon
        ? '<p class="ov-text"><b>🏆 Celý týden bez chycení! Leoš a Anténa jsou nejlepší zloději v republice.</b></p>'
        : '<p class="ov-text">Konec týdne – zvládli jste <b>' + nights + '</b> ' + (nights === 1 ? 'noc' : nights > 1 && nights < 5 ? 'noci' : 'nocí') + '.</p>';
      html += '<div class="ov-buttons"><button class="btn big primary" id="ov-again">Nový týden</button><button class="btn ghost" id="ov-menu">Do menu</button></div><div class="ov-small" id="ov-wait"></div>';
      const card = overlay(html);
      card.querySelector('#ov-again').addEventListener('click', (e) => {
        e.target.disabled = true; S.play('click');
        if (isHostish()) hostStartWeek(G.week.start || 1);
        else { send({ t: 'again' }); $('#ov-wait').textContent = 'Čekám na hostitele…'; }
      });
      card.querySelector('#ov-menu').addEventListener('click', toMenu);
    } else {
      const nextDay = LZ.NIGHTS[m.week.night - 1].day;
      const swap = G.mode === 'solo' ? '' : '<div class="ov-small">Příští noc se role prohodí.</div>';
      html += swap + '<div class="ov-buttons"><button class="btn big primary" id="ov-next">' + (m.result === 'win' ? 'Další noc: ' + nextDay : 'Zkusit znovu (' + nextDay + ')') + '</button></div><div class="ov-small" id="ov-wait"></div>';
      const card = overlay(html);
      card.querySelector('#ov-next').addEventListener('click', (e) => {
        e.target.disabled = true; S.play('click');
        $('#ov-wait').textContent = G.mode === 'solo' ? '' : 'Čekám na parťáka…';
        localReady('result');
      });
    }
  }

  function onDisconnect() {
    if (!G.mode) return;
    stopGame();
    G.phase = 'dead';
    const card = overlay('<div class="ov-title">Spojení se přerušilo 😿</div><p class="ov-text">Parťák odešel nebo vypadl internet.</p><div class="ov-buttons"><button class="btn big primary" id="ov-menu">Do menu</button></div>');
    card.querySelector('#ov-menu').addEventListener('click', toMenu);
  }
  function toMenu() {
    stopGame();
    if (G.link) { G.link.onClose = null; G.link.close(); }
    G.link = null; G.mode = null; G.N = null;
    L = null;
    hideOverlay();
    $('#join-code').value = '';
    show('scr-menu');
  }

  /* ---------- panely: magnetky a zámek ---------- */
  function closePanel() {
    G.panel = null; G.sel = null;
    const p = $('#panel');
    if (p) { p.classList.add('hidden'); p.innerHTML = ''; }
  }
  function openMagnets() {
    G.panel = 'magnets'; G.sel = null;
    renderMagnets();
  }
  function renderMagnets() {
    const N = G.N, sim = G.sim;
    const p = $('#panel');
    p.classList.remove('hidden');
    const size = N.magnets.cols * N.magnets.rows > 6 ? 54 : 62;
    p.innerHTML = '<h3>Magnetky na ledničce</h3><div class="pn-note">Klikni na dvě magnetky a prohodí se. Hlídka ví, jak mají viset.</div>';
    const grid = document.createElement('div');
    grid.className = 'pn-grid fridge';
    grid.style.gridTemplateColumns = 'repeat(' + N.magnets.cols + ', auto)';
    sim.mag.forEach((mi, pos) => {
      const b = document.createElement('button');
      b.className = 'pn-btn' + (G.sel === pos ? ' sel' : '');
      b.appendChild(B.symbolCanvas(N.magnets.mags[mi], size, '#ffffff'));
      b.addEventListener('click', () => {
        if (G.sel == null) { G.sel = pos; S.play('click'); renderMagnets(); return; }
        if (G.sel === pos) { G.sel = null; renderMagnets(); return; }
        const ok = sim.magSwap(G.sel, pos);
        G.sel = null;
        if (ok) { closePanel(); return; }
        if (G.panel === 'magnets') renderMagnets();
      });
      grid.appendChild(b);
    });
    p.appendChild(grid);
    const close = document.createElement('button');
    close.className = 'btn small'; close.textContent = 'Zavřít (Esc)';
    close.addEventListener('click', closePanel);
    p.appendChild(close);
  }
  function openKeypad() { G.panel = 'keypad'; renderKeypad(); }
  function renderKeypad() {
    const N = G.N, sim = G.sim;
    const p = $('#panel');
    p.classList.remove('hidden');
    p.innerHTML = '<h3>Kódový zámek</h3><div class="pn-note">Mačkej tlačítka ve správném pořadí. Hlídka má lísteček s kódem. Špatné tlačítko zachrastí!</div>';
    const dots = document.createElement('div');
    dots.className = 'pn-dots';
    for (let i = 0; i < N.keypad.code.length; i++) { const s = document.createElement('span'); if (i < sim.kp) s.className = 'on'; dots.appendChild(s); }
    p.appendChild(dots);
    const grid = document.createElement('div');
    grid.className = 'pn-grid lock';
    grid.style.gridTemplateColumns = 'repeat(' + N.keypad.cols + ', auto)';
    N.keypad.buttons.forEach((sym, i) => {
      const b = document.createElement('button');
      b.className = 'pn-btn';
      b.appendChild(B.symbolCanvas(sym, 52, null));
      b.addEventListener('click', () => {
        const r = sim.keyPress(i);
        if (r === 'open') { closePanel(); return; }
        if (r === 'ok') S.play('beep');
        if (r === 'wrong') { p.classList.remove('pn-shake'); void p.offsetWidth; p.classList.add('pn-shake'); }
        if (G.panel === 'keypad') renderKeypad();
      });
      grid.appendChild(b);
    });
    p.appendChild(grid);
    const close = document.createElement('button');
    close.className = 'btn small'; close.textContent = 'Zavřít (Esc)';
    close.addEventListener('click', closePanel);
    p.appendChild(close);
  }

  /* ---------- ovládání ---------- */
  const DIRKEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  function interact() {
    if (!G.sim || G.phase !== 'play' || G.panel) return;
    const r = G.sim.interact();
    if (!r) return;
    if (r.k === 'magnets') openMagnets();
    else if (r.k === 'keypad') openKeypad();
    else if (r.k === 'full') toast('V puse už něco máš – nejdřív to dones do pelíšku.', 2200);
  }
  document.addEventListener('keydown', (e) => {
    if (current !== 'scr-game') return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT') return;
    if (e.key === 'm' || e.key === 'M') { toggleMute(); return; }
    if (G.role !== 'burglar') return;
    if (e.key === 'Shift') { G.sneak = true; return; }
    const d = DIRKEY[e.key];
    if (d) {
      e.preventDefault();
      if (!G.keys.includes(d)) G.keys.push(d);
      return;
    }
    if (e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) interact(); return; }
    if (e.key === 'Escape') closePanel();
  });
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Shift') { G.sneak = false; return; }
    const d = DIRKEY[e.key];
    if (d) G.keys = G.keys.filter((k) => k !== d);
    // Shift mění velikost písmen – uvolnit i druhou variantu
    if (e.key && e.key.length === 1) { const o = DIRKEY[e.key.toLowerCase()] || DIRKEY[e.key.toUpperCase()]; if (o) G.keys = G.keys.filter((k) => k !== o); }
  });
  window.addEventListener('blur', () => { G.keys = []; G.sneak = false; });

  function toggleMute() { const m = S.toggle(); $('#btn-mute').textContent = m ? '🔇' : '🔊'; }
  $('#btn-mute').textContent = S.muted ? '🔇' : '🔊';
  $('#btn-mute').addEventListener('click', toggleMute);
  $('#btn-ghelp').addEventListener('click', showHelp);
  function overlay2(html) {
    $('#overlay2').classList.remove('hidden');
    const card = $('#overlay2-card');
    card.innerHTML = html;
    return card;
  }
  function hideOverlay2() { $('#overlay2').classList.add('hidden'); }
  $('#btn-quit').addEventListener('click', () => {
    const card = overlay2('<div class="ov-title">Odejít z loupeže?</div><p class="ov-text">' + (G.mode === 'solo' ? 'Trénink skončí.' : 'Parťákovi se hra ukončí taky.') + '</p><div class="ov-buttons"><button class="btn big primary" id="ov-stay">Krást dál</button><button class="btn ghost" id="ov-leave">Odejít</button></div>');
    card.querySelector('#ov-stay').addEventListener('click', hideOverlay2);
    card.querySelector('#ov-leave').addEventListener('click', () => { hideOverlay2(); toMenu(); });
  });

  function showHelp() {
    const card = overlay2(
      '<div class="ov-title">Jak se krade</div><div class="help">' +
      '<h3>Princip</h3><ul>' +
      '<li>Jeden se <b>plíží</b> (lupič), druhý <b>hlídá ze skříně</b>. Po každé noci se role prohodí.</li>' +
      '<li>Lupič vidí ve tmě jen kousek kolem sebe. Hlídka vidí celý byt, ale <b>nemůže nic dělat, jen mluvit</b>.</li>' +
      '<li>Ukradněte věci ze seznamu a doneste je do pelíšku. Do 6:00 a bez toho, aby se páníček probudil.</li>' +
      '<li>Týden má 7 nocí, každá je těžší. Máte 3 životy.</li></ul>' +
      '<h3>Lupič</h3><ul>' +
      '<li><kbd>Šipky</kbd>/<kbd>WASD</kbd> chůze, drž <kbd>Shift</kbd> = plížení (pomalejší, ale tišší), <kbd>E</kbd>/<kbd>mezerník</kbd> = akce.</li>' +
      '<li>V puse uneseš jen jednu věc najednou.</li>' +
      '<li><b>Lednička</b> má magnetky přeházené – prohazuj je, dokud nebudou jako na hlídčině fotce.</li>' +
      '<li><b>Skříňka</b> má kódový zámek – mačkej symboly v pořadí z hlídčina lístečku. Pozor na podobné symboly!</li>' +
      '<li><b>Myška</b> je schovaná pod nějakým nábytkem. Hrabání na špatném místě dělá hluk.</li></ul>' +
      '<h3>Hlídka</h3><ul>' +
      '<li>Vidíš <b>vrzající prkna</b> (oranžová), <b>lampy s čidlem</b> (žlutá), <b>cestu vysavače</b> a kde je <b>myška</b> (✕).</li>' +
      '<li>Hlídej <b>spánek páníčka</b>. Když se převaluje, každý zvuk ho budí dvakrát víc – zavelte „stůj!“.</li>' +
      '<li>Leoš se u rozsvícené lampy zasekne a vypaluje si oči. Anténa shodí hrnek, když jde kolem stolu a neplíží se.</li></ul>' +
      '</div><div class="ov-buttons"><button class="btn big primary" id="ov-close">Jasně</button></div>'
    );
    card.querySelector('#ov-close').addEventListener('click', () => { S.play('click'); hideOverlay2(); });
  }

  /* ---------- seznam místností ---------- */
  let roomsKey = null;
  function renderRooms(list) {
    const box = $('#room-list');
    const key = list.slice(0, 5).map((r) => r.code + r.cat).join(',');
    if (key === roomsKey) return;
    roomsKey = key;
    if (!list.length) { box.innerHTML = '<div class="room-empty">Zatím tu nic není. Až parťák klikne na „Založit hru“, místnost se tu objeví.</div>'; return; }
    box.innerHTML = '';
    for (const r of list.slice(0, 5)) {
      const row = document.createElement('div');
      row.className = 'room-row';
      row.innerHTML = '<canvas></canvas><div class="room-text">' + NAMES[r.cat].nom + ' chystá loupež<small>' + r.code + '</small></div><button class="btn small primary">Připojit</button>';
      const cv = row.querySelector('canvas');
      portraitCanvas(cv, 40);
      A.drawPortrait(cv, r.cat, {});
      row.querySelector('button').addEventListener('click', () => { S.unlock(); S.play('click'); $('#join-code').value = r.code; joinGame(r.code); });
      box.appendChild(row);
    }
  }
  if (TT.Net.available()) {
    TT.Net.watchRooms(renderRooms);
    TT.Net.onStatus((n) => { const el = $('#net-status'); el.textContent = n > 0 ? '' : 'Připojuji se k serveru…'; el.classList.remove('bad'); });
    setTimeout(() => { if (TT.Net.bus().connected() === 0) { const el = $('#net-status'); el.textContent = 'Nejde se připojit k serveru. Zkontroluj internet a obnov stránku.'; el.classList.add('bad'); } }, 12000);
  } else $('#room-list').innerHTML = '<div class="room-empty">Nenačetla se knihovna pro online hru. Zkus obnovit stránku.</div>';

  updateRecord();
  window.addEventListener('pagehide', () => {
    if (G.link) G.link.close();
    else if (L && L.link) L.link.close();
    else if (L && L.pending) L.pending.cancel();
  });
  const hashCode = (location.hash || '').replace('#', '').toUpperCase();
  if (/^[A-Z]{4}$/.test(hashCode)) {
    $('#join-code').value = hashCode;
    history.replaceState(null, '', location.pathname + location.search);
    menuStatus('Klikni na „Připojit se“ a jdeme krást.');
    $('#btn-join').classList.add('primary');
  }
  TT.debug = { G, view, mini, get L() { return L; } };
})();
