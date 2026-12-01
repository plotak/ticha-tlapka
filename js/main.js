/* Tichá tlapka – obrazovky, lobby, ovládání a HUD */
(function () {
  'use strict';
  const TT = window.TT, R = TT.Rules, A = TT.Art, S = TT.Sound;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const NAMES = {
    leos: { nom: 'Leoš', acc: 'Leoše' },
    antena: { nom: 'Anténa', acc: 'Anténu' },
  };
  const CORNER = ['vlevo dole', 'vpravo nahoře'];
  const EMOTES = [
    { text: 'Mňau!', snd: 'meow' },
    { text: 'Ssss! 😾', snd: 'hiss' },
    { text: 'Prrr ❤', snd: 'purr' },
    { text: 'Hahaha 😹', snd: 'laugh' },
    { text: 'To bylo schválně 😼', snd: 'meow', p: 0.78 },
    { text: 'Kde je lampa?! 💡', snd: 'bulb' },
  ];
  const EVENTS = {
    none: { icon: '🛋️', name: 'Klidný večer', text: 'Žádná zvláštní událost. Jen vy dva, krabice a pamlsky.' },
    night: { icon: '🌙', name: 'Noc', text: 'Zhasnuto. Vidíte jen kousek kolem sebe a kolem lampy. Pamlsky ale cítíte všude.' },
    vacuum: { icon: '🤖', name: 'Vysavač', text: 'Po bytě jezdí robotický vysavač a luxuje pamlsky. Kdo mu vleze do cesty, lekne se a jeden pamlsek ztratí. Kudy pojede, ukazuje modrá tečkovaná čára.' },
  };
  const ARROW = { up: '↑', right: '→', down: '↓', left: '←' };

  const ICON = {};
  function makeIcons() {
    ICON.fish = A.icon('fish', 26);
    ICON.fishEmpty = A.icon('fishEmpty', 26);
    ICON.paw = A.icon('paw', 20);
    ICON.pawEmpty = A.icon('pawEmpty', 20);
  }

  /* ---------------- drobnosti ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* nic */ } },
  };
  function loadRecord() { return store.get('tt.record', { leos: 0, antena: 0 }); }
  function updateRecordLine() {
    const r = loadRecord();
    $('#menu-record').textContent = r.leos + r.antena > 0 ? 'Vyhrané zápasy na tomhle počítači: Leoš ' + r.leos + ' × Anténa ' + r.antena : '';
  }

  let current = 'scr-menu';
  function show(id) {
    current = id;
    $$('.screen').forEach((e) => e.classList.toggle('active', e.id === id));
    if (id === 'scr-game') requestAnimationFrame(() => renderer.resize());
    if (id === 'scr-menu') updateRecordLine();
  }
  function overlay(html, opts) {
    const o = $('#overlay');
    o.classList.remove('hidden');
    o.classList.toggle('soft', !!(opts && opts.soft));
    const card = $('#overlay-card');
    card.innerHTML = html;
    return card;
  }
  function hideOverlay() { $('#overlay').classList.add('hidden'); }
  let toastTimer = null;
  function toast(html, ms) {
    const t = $('#toast');
    t.innerHTML = html;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 3500);
  }
  function menuStatus(msg, err) {
    const el = $('#menu-status');
    el.textContent = msg || '';
    el.classList.toggle('err', !!err);
  }
  function lobbyStatus(msg, err) {
    const el = $('#lobby-status');
    el.textContent = msg || '';
    el.classList.toggle('err', !!err);
  }
  function portraitCanvas(cv, size) { cv.width = size * 2; cv.height = size * 2; cv.style.width = size + 'px'; cv.style.height = size + 'px'; }

  /* ---------------- renderer ---------------- */
  const renderer = new TT.Renderer($('#board'));
  window.addEventListener('resize', () => renderer.resize());

  /* ---------------- menu a lobby animace ---------------- */
  const menuCv = $('#menu-scene');
  menuCv.lw = 520; menuCv.lh = 260;
  menuCv.width = 1040; menuCv.height = 520;
  $$('.cat-card canvas').forEach((cv) => portraitCanvas(cv, 150));
  function uiLoop(now) {
    requestAnimationFrame(uiLoop);
    const s = now / 1000;
    if (current === 'scr-menu') A.drawMenuScene(menuCv, s);
    else if (current === 'scr-lobby') {
      $$('.cat-card').forEach((card, i) => {
        const kind = card.dataset.cat;
        const bl = ((s + i * 1.7) % 4.6) > 4.45;
        const eyes = bl ? 'closed' : kind === 'antena' && ((s % 6) < 3.5) ? 'smug' : (kind === 'leos' && card.classList.contains('mine') && (s % 5) < 1.2 ? 'glow' : 'open');
        A.drawPortrait(card.querySelector('canvas'), kind, { full: true, time: s + i, eyes });
      });
    }
  }
  requestAnimationFrame(uiLoop);

  /* ===================== LOBBY ===================== */
  let L = null;          // stav lobby
  let pendingJoin = null;

  function readSettings() {
    return { time: +$('#set-time').value, rounds: +$('#set-rounds').value, target: +$('#set-target').value, events: $('#set-events').checked };
  }
  function writeSettings(s) {
    $('#set-time').value = String(s.time);
    $('#set-rounds').value = String(s.rounds);
    $('#set-target').value = String(s.target);
    $('#set-events').checked = !!s.events;
  }
  function saveSettingsPref() { store.set('tt.settings', readSettings()); }
  (function loadSettingsPref() { const s = store.get('tt.settings', null); if (s) { try { writeSettings(s); } catch (e) { /* nic */ } } })();

  const myCat = () => (L.mode === 'guest' ? L.guestCat : L.hostCat);
  const theirCat = () => (L.mode === 'guest' ? L.hostCat : L.guestCat);

  function renderLobby() {
    if (!L) return;
    $('#lobby-title').textContent = L.mode === 'bot' ? 'Trénink s botem' : L.mode === 'host' ? 'Nová hra' : 'Místnost ' + (L.code || '');
    $('#room-box').style.display = L.mode === 'host' ? '' : 'none';
    $('#room-code').textContent = L.code || '····';
    $('#btn-copy').style.display = L.code ? '' : 'none';
    $$('.cat-card').forEach((card) => {
      const kind = card.dataset.cat;
      const mine = kind === myCat();
      card.classList.toggle('mine', mine);
      card.classList.toggle('theirs', !mine);
      const owner = mine ? 'Ty' : L.mode === 'bot' ? 'Bot' : L.connected ? 'Soupeř' : 'volná';
      card.querySelector('.cat-owner').textContent = owner;
    });
    $('.settings').classList.toggle('locked', L.mode === 'guest');
    const start = $('#btn-start');
    start.style.display = L.mode === 'guest' ? 'none' : '';
    start.disabled = !(L.mode === 'bot' || L.connected);
  }

  function sendLobby() {
    if (L && L.link) L.link.send({ t: 'lobby', hostCat: L.hostCat, guestCat: L.guestCat, settings: L.settings, code: L.code });
  }
  function pickCat(who, cat) {
    if (!L || !A.CATS[cat]) return;
    if (who === 'host') { if (cat !== L.hostCat) { L.guestCat = L.hostCat; L.hostCat = cat; } }
    else if (cat !== L.guestCat) { L.hostCat = L.guestCat; L.guestCat = cat; }
    if (L.mode === 'host' && !L.connected && L.pending && L.pending.setCat) L.pending.setCat(L.hostCat);
    sendLobby();
    renderLobby();
  }
  function lobbyHostMsg(m) {
    if (m.t === 'hello') sendLobby();
    else if (m.t === 'pick') { pickCat('guest', m.cat); S.play('meow', m.cat); }
  }
  function lobbyGuestMsg(m) {
    if (m.t === 'lobby') {
      L.hostCat = m.hostCat; L.guestCat = m.guestCat; L.settings = m.settings; L.code = m.code || L.code;
      writeSettings(m.settings);
      renderLobby();
    } else if (m.t === 'full') {
      leaveLobby();
      menuStatus('Místnost je už plná.', true);
    } else if (m.t === 'roundStart') {
      startGuestGame(m);
    }
  }
  function lobbyClosed() {
    if (current !== 'scr-lobby' || !L) return;
    const wasGuest = L.mode === 'guest';
    leaveLobby();
    menuStatus(wasGuest ? 'Hostitel zavřel místnost.' : 'Soupeř se odpojil. Založ hru znovu.', true);
  }
  function leaveLobby() {
    if (L) {
      if (L.pending) L.pending.cancel();
      if (L.link && !L.started) L.link.close();
    }
    L = null;
    show('scr-menu');
  }

  $('#btn-host').addEventListener('click', () => {
    S.unlock(); S.play('click');
    menuStatus('');
    if (!TT.Net.available()) { menuStatus('Nenačetla se knihovna pro online hru. Jsi online? Zkus obnovit stránku.', true); return; }
    L = { mode: 'host', hostCat: 'leos', guestCat: 'antena', settings: readSettings(), connected: false, code: null };
    show('scr-lobby');
    lobbyStatus('Zakládám místnost…');
    renderLobby();
    L.pending = TT.Net.host({
      onCode(code) {
        if (!L) return;
        L.code = code;
        lobbyStatus('Čekám na soupeře. Místnost uvidí v menu v seznamu, nebo mu pošli kód.');
        renderLobby();
      },
      onLink(link) {
        if (!L) { link.close(); return; }
        L.link = link;
        L.connected = true;
        link.onMessage = lobbyHostMsg;
        link.onClose = lobbyClosed;
        lobbyStatus('Soupeř je tady! 🐾 Vyberte si kočky a začněte.');
        S.play('meow', L.guestCat);
        sendLobby();
        renderLobby();
      },
      onError(msg) { lobbyStatus(msg, true); },
    }, { cat: L.hostCat });
  });

  function joinGame(raw) {
    const code = String(raw || '').trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { menuStatus('Kód má 4 písmena.', true); return; }
    if (!TT.Net.available()) { menuStatus('Nenačetla se knihovna pro online hru. Jsi online? Zkus obnovit stránku.', true); return; }
    if (L) return;
    menuStatus('Připojuji se k místnosti ' + code + '…');
    $('#btn-join').disabled = true;
    if (pendingJoin) pendingJoin.cancel();
    pendingJoin = TT.Net.join(code, {
      onLink(link) {
        pendingJoin = null;
        $('#btn-join').disabled = false;
        L = { mode: 'guest', link, code, hostCat: 'leos', guestCat: 'antena', settings: readSettings(), connected: true };
        link.onMessage = lobbyGuestMsg;
        link.onClose = lobbyClosed;
        link.send({ t: 'hello' });
        menuStatus('');
        show('scr-lobby');
        lobbyStatus('Připojeno! Vyber si kočku. Hru spustí ten, kdo místnost založil.');
        renderLobby();
        S.play('meow', 'leos');
      },
      onError(msg) {
        pendingJoin = null;
        $('#btn-join').disabled = false;
        menuStatus(msg, true);
      },
    });
  }
  $('#btn-join').addEventListener('click', () => { S.unlock(); S.play('click'); joinGame($('#join-code').value); });
  $('#join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') { S.unlock(); joinGame(e.target.value); } });
  $('#join-code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });

  $('#btn-bot').addEventListener('click', () => {
    S.unlock(); S.play('click');
    menuStatus('');
    L = { mode: 'bot', hostCat: 'leos', guestCat: 'antena', settings: readSettings(), connected: true };
    show('scr-lobby');
    lobbyStatus('Bot hraje jednoduše, ale nespí. Hodí se na vyzkoušení pravidel.');
    renderLobby();
  });
  $('#btn-help').addEventListener('click', () => { S.unlock(); showHelp(); });
  $('#btn-leave').addEventListener('click', () => { S.play('click'); leaveLobby(); });
  $('#btn-copy').addEventListener('click', () => {
    if (!L || !L.code) return;
    const url = location.protocol.startsWith('http') ? location.origin + location.pathname + '#' + L.code : L.code;
    const done = () => { lobbyStatus('Zkopírováno! Pošli to soupeři.'); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => lobbyStatus('Odkaz: ' + url));
    else lobbyStatus('Odkaz: ' + url);
  });
  $$('.cat-card').forEach((card) => card.addEventListener('click', () => {
    if (!L) return;
    const cat = card.dataset.cat;
    if (cat === myCat()) return;
    S.play('meow', cat);
    if (L.mode === 'guest') L.link.send({ t: 'pick', cat });
    else pickCat('host', cat);
  }));
  $$('.settings select, .settings input').forEach((el) => el.addEventListener('change', () => {
    if (!L || L.mode === 'guest') return;
    L.settings = readSettings();
    saveSettingsPref();
    sendLobby();
  }));
  $('#btn-start').addEventListener('click', () => {
    if (!L) return;
    S.unlock();
    L.settings = readSettings();
    saveSettingsPref();
    if (L.mode === 'bot') {
      startSession(new TT.HostSession({ ui: G, settings: L.settings, cats: [L.hostCat, L.guestCat], bot: true }));
    } else if (L.mode === 'host' && L.connected && L.link) {
      L.started = true;
      startSession(new TT.HostSession({ ui: G, link: L.link, settings: L.settings, cats: [L.hostCat, L.guestCat] }));
    }
  });

  function startSession(sess) {
    G.reset(sess);
    show('scr-game');
    S.play('start');
    sess.start();
  }
  function startGuestGame(firstMsg) {
    L.started = true;
    const sess = new TT.GuestSession({ ui: G, link: L.link });
    G.reset(sess);
    show('scr-game');
    S.play('start');
    sess.handle(firstMsg);
  }

  /* ===================== HRA ===================== */
  const G = {
    session: null, me: 0, st: null, info: null, plan: [], steps: 3, stunSlots: 0, mode: 'walk',
    locked: true, deadline: 0, dur: 30, phase: 'idle', oppLocked: false, hover: null,
    lastTreats: [0, 0], bot: false, lastEmote: 0, timers: [],
  };
  G.reset = function (sess) {
    G.timers.forEach(clearTimeout);
    G.timers = [];
    G.session = sess; G.me = sess.me; G.bot = sess.bot;
    G.phase = 'idle'; G.locked = true; G.plan = []; G.st = null;
  };
  const later = (fn, ms) => { const id = setTimeout(fn, ms); G.timers.push(id); return id; };

  const catOf = (slot) => G.st.cats[slot].kind;
  const nameOf = (slot) => NAMES[catOf(slot)].nom;
  function who(slot) { return slot === G.me ? 'ty' : G.bot ? 'bot' : 'soupeř'; }

  /* ---------- HUD ---------- */
  function hudFaces() {
    for (let s = 0; s < 2; s++) {
      const cv = $('#pl' + s + ' .face');
      portraitCanvas(cv, 58);
      A.drawPortrait(cv, catOf(s), {});
    }
  }
  function hud(snapCats) {
    if (!G.st) return;
    const st = G.st;
    const target = st.target;
    const need = Math.ceil(((G.info && G.info.rounds) || 1) / 2);
    const wins = (G.info && G.info.wins) || [0, 0];
    for (let s = 0; s < 2; s++) {
      const el = $('#pl' + s);
      const c = snapCats ? snapCats[s] : st.cats[s];
      let status = '';
      if (G.phase === 'plan') {
        const done = s === G.me ? G.locked : G.oppLocked;
        status = done ? '<span class="st ok">✓ hotovo</span>' : '<span class="st">přemýšlí…</span>';
      }
      el.querySelector('.pl-name').innerHTML = (s === 1 ? status : '') + NAMES[st.cats[s].kind].nom + '<small>(' + who(s) + ')</small>' + (s === 0 ? status : '');
      const tr = el.querySelector('.pl-treats');
      const n = Math.max(0, c.treats);
      const prev = G.lastTreats[s];
      let html = '';
      for (let i = 0; i < target; i++) html += '<img src="' + (i < n ? ICON.fish : ICON.fishEmpty) + '" class="' + (i < n && i >= prev ? 'pop' : '') + '" alt="">';
      if (n > target) html += '<span class="extra">+' + (n - target) + '</span>';
      tr.innerHTML = html;
      G.lastTreats[s] = n;
      const b = [];
      if (c.laser) b.push('<span style="color:#e0204a">👀 laser</span>');
      if (c.signal > 0) b.push('<span>📡 signál</span>');
      if (c.bonusNext || (!snapCats && st.cats[s].bonus)) b.push('<span style="color:#3e9a4a">🌿 4 kroky</span>');
      if (c.stun > 0) b.push('<span>💫 omráčen' + (st.cats[s].kind === 'antena' ? 'a' : '') + '</span>');
      el.querySelector('.pl-badges').innerHTML = b.join('');
      let rh = '';
      for (let i = 0; i < need; i++) rh += '<img src="' + (i < wins[s] ? ICON.paw : ICON.pawEmpty) + '" alt="">';
      el.querySelector('.pl-rounds').innerHTML = need > 1 ? rh : '';
    }
  }
  function updateCenter() {
    if (!G.st || !G.info) return;
    const st = G.st;
    let t = 'Kolo ' + G.info.round + ' · ';
    t += st.sudden ? '⚡ Náhlá smrt' : 'Tah ' + Math.min(st.turn, st.maxTurns) + ' / ' + st.maxTurns;
    $('#turn-label').textContent = t;
    const ev = EVENTS[st.mod];
    $('#event-label').textContent = ev.icon + ' ' + ev.name + ' · kdo první sní ' + st.target + ' 🐟';
  }

  /* ---------- plán ---------- */
  function planLabel(p) {
    if (p.stun) return '💫';
    if (p.a === 'walk') return ARROW[p.d];
    if (p.a === 'pounce') return '⤴' + ARROW[p.d];
    if (p.a === 'laser') return '👀' + ARROW[p.d];
    return 'zzz';
  }
  function canPlan() { return G.phase === 'plan' && !G.locked; }
  function laserAvail() { return G.st && G.st.cats[G.me].laser && !G.plan.some((p) => p.a === 'laser'); }
  function updatePlanUI() {
    const slots = $('#plan-slots');
    let html = '';
    const n = Math.max(G.steps, 3);
    for (let i = 0; i < n; i++) {
      const p = G.plan[i];
      if (p) html += '<div class="slot filled ' + (p.stun ? 'stun' : p.a) + '">' + planLabel(p) + '</div>';
      else html += '<div class="slot' + (i === G.plan.length && canPlan() ? ' next' : '') + '">' + (i + 1) + '</div>';
    }
    slots.innerHTML = html;
    const cp = canPlan();
    if (G.mode === 'laser' && !laserAvail()) G.mode = 'walk';
    $$('.act').forEach((b) => {
      const m = b.dataset.mode;
      b.classList.toggle('on', !!m && m === G.mode && cp);
      b.disabled = !cp || (m === 'laser' && !laserAvail()) || (b.dataset.do === 'undo' && G.plan.length <= G.stunSlots);
    });
    $('#actions [data-mode="laser"]').style.display = G.st && (G.st.cats[G.me].laser) ? '' : 'none';
    const done = $('#btn-done');
    done.disabled = !cp;
    done.classList.toggle('ready', cp && G.plan.length >= G.steps);
    let hint = '';
    if (G.phase === 'plan') {
      if (G.locked) hint = G.oppLocked ? 'Oba máte hotovo…' : 'Odesláno. Čekám na soupeře…';
      else if (G.stunSlots && G.plan.length === G.stunSlots) hint = '💫 Motá se ti hlava – první krok vynecháš.';
      else if (G.plan.length >= G.steps) hint = 'Hotovo? Potvrď Enterem.';
      else if (G.mode === 'laser') hint = 'Klikni do řady, kam vystřelit laser (nebo L + šipka).';
      else hint = G.oppLocked ? 'Soupeř už má hotovo!' : 'Zelená = krok, oranžová = skok, klik na sebe = čekat.';
    } else if (G.phase === 'anim') hint = 'Přehrávám tahy…';
    $('#plan-hint').textContent = hint;
    if (renderer.planning) {
      renderer.planning.plan = G.plan;
      renderer.planning.steps = G.steps;
      renderer.planning.mode = G.mode;
      renderer.planning.locked = G.locked;
    }
  }
  function setMode(m) {
    if (!canPlan()) return;
    if (m === 'laser' && !laserAvail()) return;
    G.mode = m;
    S.play('click');
    updatePlanUI();
  }
  function curPos() {
    const pts = TT.Renderer.simPlan(G.st, G.me, G.plan);
    return pts[pts.length - 1];
  }
  function tryAdd(act, d) {
    if (!canPlan() || G.plan.length >= G.steps) return false;
    const cur = curPos();
    const o = TT.Renderer.options(G.st, cur[0], cur[1], laserAvail());
    if (act === 'walk' && !o.walk.some((w) => w.d === d)) return false;
    if (act === 'pounce' && !o.pounce.some((w) => w.d === d)) return false;
    if (act === 'laser' && !o.laser.some((w) => w.d === d)) return false;
    G.plan.push(act === 'wait' ? { a: 'wait' } : { a: act, d });
    if (act === 'pounce' || act === 'laser') G.mode = 'walk';
    S.play('plan');
    updatePlanUI();
    return true;
  }
  function undo() {
    if (!canPlan() || G.plan.length <= G.stunSlots) return;
    G.plan.pop();
    S.play('undo');
    updatePlanUI();
  }
  function submit() {
    if (!canPlan()) return;
    G.locked = true;
    G.mode = 'walk';
    G.session.submitPlan(G.plan.map((p) => (p.a === 'wait' ? { a: 'wait' } : { a: p.a, d: p.d })));
    S.play('lock');
    updatePlanUI();
    hud();
  }
  function clickAction(t) {
    if (!t || !canPlan() || G.plan.length >= G.steps) return null;
    const cur = curPos();
    const o = TT.Renderer.options(G.st, cur[0], cur[1], laserAvail());
    if (G.mode === 'laser') {
      for (const l of o.laser) if (l.cells.some(([x, y]) => x === t[0] && y === t[1])) return { act: 'laser', d: l.d };
      return null;
    }
    if (t[0] === cur[0] && t[1] === cur[1]) return { act: 'wait' };
    for (const w of o.walk) if (w.x === t[0] && w.y === t[1]) return { act: 'walk', d: w.d };
    for (const w of o.pounce) if (w.x === t[0] && w.y === t[1]) return { act: 'pounce', d: w.d };
    return null;
  }

  // časovač
  setInterval(() => {
    const fill = $('#timer-fill');
    if (G.phase !== 'plan') { fill.style.width = '0%'; fill.classList.remove('warn'); return; }
    const rem = G.deadline - performance.now();
    const frac = Math.max(0, rem / (G.dur * 1000));
    fill.style.width = (frac * 100).toFixed(1) + '%';
    fill.classList.toggle('warn', rem < 6000);
    const sec = Math.ceil(rem / 1000);
    if (!G.locked && sec <= 5 && sec >= 1 && sec !== G.lastTick) { G.lastTick = sec; S.play('tick'); }
    if (rem <= 0 && !G.locked) submit();
  }, 100);

  /* ---------- reakce ---------- */
  function emote(i) {
    if (!G.session || !EMOTES[i] || G.phase === 'dead') return;
    const now = performance.now();
    if (now - G.lastEmote < 700) return;
    G.lastEmote = now;
    G.session.emote(i);
  }
  $('#emotes').innerHTML = EMOTES.map((e, i) => '<button class="emote" data-e="' + i + '"><kbd>' + (i + 1) + '</kbd>' + e.text + '</button>').join('');
  $$('.emote').forEach((b) => b.addEventListener('click', () => emote(+b.dataset.e)));

  /* ---------- callbacky ze session ---------- */
  G.onRoundStart = function (info) {
    G.info = info;
    G.st = info.state;
    G.phase = 'intro';
    G.locked = true;
    G.plan = [];
    G.lastTreats = [0, 0];
    G.mode = 'walk';
    renderer.anim = null;
    renderer.planning = null;
    renderer.setState(G.st, G.me, true);
    hudFaces();
    hud();
    updateCenter();
    updatePlanUI();
    $('#toast').classList.remove('show');
    const ev = EVENTS[G.st.mod];
    const kind = catOf(G.me);
    const need = Math.ceil(info.rounds / 2);
    const firstEver = !store.get('tt.seenTutorial', false);
    const card = overlay(
      '<div class="ov-kicker">Kolo ' + info.round + (info.rounds > 1 ? ' · hraje se na ' + need + ' vítězná kola' : '') + '</div>' +
      '<div class="ov-title">Hraješ za ' + NAMES[kind].acc + '</div>' +
      '<div class="ov-text">Začínáš ' + CORNER[G.me] + '. Kdo první sní ' + G.st.target + ' 🐟, vyhrává kolo.</div>' +
      '<div class="ov-event"><span class="ev-icon">' + ev.icon + '</span><div><b>' + ev.name + '</b><p>' + ev.text + '</p></div></div>' +
      (firstEver ? '<div class="ov-small">Poprvé? Pravidla najdeš pod otazníkem vpravo dole.</div>' : '') +
      '<div class="ov-buttons"><button class="btn big primary" id="ov-go">Jdeme na to!</button></div>'
    );
    let sent = false;
    const go = () => { if (sent) return; sent = true; hideOverlay(); G.session && G.session.ready('intro'); };
    card.querySelector('#ov-go').addEventListener('click', () => { S.play('click'); go(); });
    later(go, 6000);
  };

  G.onPlanStart = function (turn, dur) {
    G.phase = 'plan';
    G.locked = false;
    G.oppLocked = false;
    G.mode = 'walk';
    G.lastTick = -1;
    const c = G.st.cats[G.me];
    G.steps = R.stepsFor(c);
    G.stunSlots = Math.min(c.stun, G.steps);
    G.plan = [];
    for (let i = 0; i < G.stunSlots; i++) G.plan.push({ a: 'wait', stun: true });
    G.dur = dur;
    G.deadline = performance.now() + dur * 1000;
    renderer.planning = { plan: G.plan, steps: G.steps, mode: G.mode, hover: G.hover, locked: false };
    hideOverlay();
    updatePlanUI();
    hud();
    updateCenter();
    const seen = store.get('tt.seenTutorial', 0);
    if (seen < 3 && G.st.turn <= 2) {
      toast('Naplánuj ' + G.steps + ' kroky: klikni na <b style="color:#3ea463">zelené</b> pole (krok) nebo <b style="color:#e57d2a">oranžové</b> (skok o 2). Pak dej <b>Hotovo</b>.', 6500);
      if (G.st.turn === 2) store.set('tt.seenTutorial', seen + 1);
    } else if (G.stunSlots) toast('💫 ' + nameOf(G.me) + ' se ještě vzpamatovává – první krok vynecháš.', 3000);
    else if (c.laser && !G.hadLaser) toast('👀 Máš laserové oči! Zmáčkni <b>L</b> a šipku (nebo tlačítko Laser).', 3500);
    G.hadLaser = c.laser;
  };

  G.onPlanStatus = function (locked) {
    const was = G.oppLocked;
    G.oppLocked = !!locked[1 - G.me];
    if (G.oppLocked && !was && !G.locked) S.play('pop');
    hud();
    updatePlanUI();
  };

  G.onTurn = function (res) {
    G.phase = 'anim';
    G.locked = true;
    renderer.planning = null;
    const prev = G.st;
    G.st = res.state;
    updatePlanUI();
    renderer.onStep = (snap) => { hud(snap.cats); };
    renderer.onEvent = eventToast;
    renderer.playTurn(res, prev, () => {
      if (G.phase !== 'anim') return;
      G.phase = 'wait';
      hud();
      updateCenter();
      updatePlanUI();
      G.session && G.session.ready('anim');
    });
  };

  function eventToast(e) {
    const st = G.st;
    const kind = st.cats[e.i] ? st.cats[e.i].kind : null;
    const C = kind ? A.CATS[kind] : null;
    const mine = e.i === G.me;
    if (e.t === 'ritual') {
      let msg = kind === 'leos'
        ? '💡 Leoš si zase vypaluje oči do lampy. Konečně! Strašně mu to chybělo.'
        : '💡 Anténa vyzkoušela Leošův večerní rituál a zírá do lampy.';
      msg += mine ? '<br><b>Máš laserové oči</b>: v dalším tahu L + šipka.' : '<br>Pozor, má laserové oči!';
      toast(msg, 5000);
    } else if (e.t === 'item' && e.kind === 'catnip') {
      toast('🌿 ' + C.name + ' ' + C.v.found + ' šantu! Příští tah má <b>4 kroky</b>.', 3800);
    } else if (e.t === 'item' && e.kind === 'antenna') {
      toast('📡 ' + C.name + ' chytá signál. ' + (mine ? 'Pár tahů vidíš soupeře všude – i v krabici a ve tmě.' : 'Pár tahů tě uvidí všude, i v krabici!'), 4200);
    } else if (e.t === 'sudden') {
      toast('⚡ <b>Náhlá smrt!</b> Kdo první získá náskok, vyhrává.', 4500);
    }
  }

  G.onRoundEnd = function (info) {
    G.phase = info.over ? 'over' : 'roundEnd';
    renderer.planning = null;
    G.info.wins = info.wins;
    hud();
    const w = info.winner;
    const wk = info.cats[w];
    const C = A.CATS[wk];
    const iWon = w === G.me;
    S.play(iWon ? 'win' : 'lose');
    later(() => S.play('meow', wk), 450);
    const n0 = NAMES[info.cats[0]].nom, n1 = NAMES[info.cats[1]].nom;
    if (!info.over) {
      const card = overlay(
        '<div class="ov-kicker">Konec kola ' + info.round + '</div>' +
        '<canvas class="ov-portrait"></canvas>' +
        '<div class="ov-title">' + C.name + ' ' + C.v.won + ' kolo!</div>' +
        '<div class="ov-score">' + n0 + ' ' + info.score[0] + ' : ' + info.score[1] + ' ' + n1 + '</div>' +
        '<div class="ov-small">' + (info.timeUp ? 'Došly tahy, rozhodly pamlsky. ' : '') + 'Stav zápasu ' + info.wins[0] + ' : ' + info.wins[1] + ' · další kolo za chvilku…</div>'
      );
      const cv = card.querySelector('canvas'); portraitCanvas(cv, 140);
      A.drawPortrait(cv, wk, { full: true, eyes: 'happy' });
      later(() => { hideOverlay(); G.session && G.session.ready('roundEnd'); }, 4800);
    } else {
      const r = loadRecord();
      r[wk] = (r[wk] || 0) + 1;
      store.set('tt.record', r);
      const card = overlay(
        '<div class="ov-kicker">Konec zápasu</div>' +
        '<canvas class="ov-portrait"></canvas>' +
        '<div class="ov-title">🏆 ' + C.name + ' ' + C.v.won + ' zápas!</div>' +
        '<div class="ov-score">' + n0 + ' ' + info.wins[0] + ' : ' + info.wins[1] + ' ' + n1 + '</div>' +
        '<div class="ov-small">Poslední kolo ' + info.score[0] + ' : ' + info.score[1] + ' na pamlsky' + (info.timeUp ? ' (došly tahy)' : '') + '.</div>' +
        '<div class="ov-small">Celkem na tomhle počítači: Leoš ' + r.leos + ' × Anténa ' + r.antena + '</div>' +
        '<div class="ov-buttons"><button class="btn big primary" id="ov-rematch">Odveta</button><button class="btn ghost" id="ov-menu">Do menu</button></div>' +
        '<div class="ov-small" id="ov-rstatus"></div>'
      );
      const cv = card.querySelector('canvas'); portraitCanvas(cv, 140);
      A.drawPortrait(cv, wk, { full: true, eyes: 'happy' });
      card.querySelector('#ov-rematch').addEventListener('click', (e) => { e.target.disabled = true; S.play('click'); G.session && G.session.rematch(); });
      card.querySelector('#ov-menu').addEventListener('click', () => { S.play('click'); toMenu(); });
    }
  };

  G.onRematchStatus = function (flags) {
    const el = $('#ov-rstatus');
    if (!el) return;
    el.textContent = flags[G.me] ? (G.bot ? '' : 'Čekám, jestli chce odvetu i soupeř…') : flags[1 - G.me] ? 'Soupeř chce odvetu! 😼' : '';
  };

  G.onEmote = function (slot, id) {
    const e = EMOTES[id];
    if (!e || !G.st) return;
    renderer.bubble(slot, e.text);
    S.play(e.snd, catOf(slot), e.p);
  };

  G.onDisconnect = function () {
    G.phase = 'dead';
    renderer.planning = null;
    const card = overlay(
      '<div class="ov-title">Spojení se přerušilo 😿</div>' +
      '<p class="ov-text">Soupeř odešel nebo vypadl internet.</p>' +
      '<div class="ov-buttons"><button class="btn big primary" id="ov-menu">Do menu</button></div>'
    );
    card.querySelector('#ov-menu').addEventListener('click', toMenu);
  };

  function toMenu() {
    G.timers.forEach(clearTimeout);
    G.timers = [];
    if (G.session) G.session.leave();
    G.session = null;
    G.phase = 'idle';
    renderer.planning = null;
    renderer.anim = null;
    L = null;
    hideOverlay();
    $('#join-code').value = '';
    show('scr-menu');
  }

  /* ---------- ovládání ---------- */
  const board = $('#board');
  board.addEventListener('mousemove', (e) => {
    const t = renderer.tileFromEvent(e);
    G.hover = t;
    if (renderer.planning) renderer.planning.hover = t;
    board.classList.toggle('pointer', !!clickAction(t));
  });
  board.addEventListener('mouseleave', () => { G.hover = null; if (renderer.planning) renderer.planning.hover = null; });
  board.addEventListener('click', (e) => {
    const a = clickAction(renderer.tileFromEvent(e));
    if (a) tryAdd(a.act, a.d);
  });
  board.addEventListener('contextmenu', (e) => { e.preventDefault(); undo(); });

  $$('.act').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mode) setMode(G.mode === b.dataset.mode && b.dataset.mode !== 'walk' ? 'walk' : b.dataset.mode);
    else if (b.dataset.do === 'wait') tryAdd('wait');
    else if (b.dataset.do === 'undo') undo();
  }));
  $('#btn-done').addEventListener('click', submit);
  $('#btn-mute').addEventListener('click', toggleMute);
  $('#btn-ghelp').addEventListener('click', showHelp);
  $('#btn-quit').addEventListener('click', () => {
    const card = overlay(
      '<div class="ov-title">Odejít ze hry?</div>' +
      '<p class="ov-text">' + (G.bot ? 'Trénink skončí.' : 'Soupeři se hra ukončí taky.') + '</p>' +
      '<div class="ov-buttons"><button class="btn big primary" id="ov-stay">Hrát dál</button><button class="btn ghost" id="ov-menu">Odejít</button></div>'
    );
    card.querySelector('#ov-stay').addEventListener('click', hideOverlay);
    card.querySelector('#ov-menu').addEventListener('click', toMenu);
  });
  function toggleMute() {
    const m = S.toggle();
    $('#btn-mute').textContent = m ? '🔇' : '🔊';
  }
  $('#btn-mute').textContent = S.muted ? '🔇' : '🔊';

  const DIRKEY = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
  };
  document.addEventListener('keydown', (e) => {
    if (current !== 'scr-game') return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k >= '1' && k <= '6') { emote(+k - 1); return; }
    if (k === 'm' || k === 'M') { toggleMute(); return; }
    if (DIRKEY[k]) {
      e.preventDefault();
      let act = G.mode;
      if (e.shiftKey) act = 'pounce';
      tryAdd(act, DIRKEY[k]);
      return;
    }
    if (k === 'l' || k === 'L') { setMode(G.mode === 'laser' ? 'walk' : 'laser'); return; }
    if (k === ' ') { e.preventDefault(); setMode(G.mode === 'pounce' ? 'walk' : 'pounce'); return; }
    if (k === 'c' || k === 'C' || k === '.') { tryAdd('wait'); return; }
    if (k === 'Backspace' || k === 'z' || k === 'Z') { e.preventDefault(); undo(); return; }
    if (k === 'Enter') { e.preventDefault(); submit(); return; }
    if (k === 'Escape') { if (G.mode !== 'walk') setMode('walk'); }
  });

  /* ---------- pravidla ---------- */
  function showHelp() {
    const card = overlay(
      '<div class="ov-title">Jak se hraje</div>' +
      '<div class="help">' +
      '<h3>Princip</h3><ul>' +
      '<li>Každý tah si <b>oba naráz a potají</b> naplánujete 3 kroky. Pak se oba plány přehrají současně.</li>' +
      '<li>Sbírej 🐟 pamlsky. Kdo jich má první 5, vyhrává kolo.</li>' +
      '<li>Pamlsky se objevují hlavně tam, kam to máte zhruba stejně daleko. Půjde o to, kdo koho přečte.</li></ul>' +
      '<h3>Kroky</h3><ul>' +
      '<li><b>Krok</b> o 1 pole – <kbd>šipky</kbd>/<kbd>WASD</kbd> nebo klik na zelené pole.</li>' +
      '<li><b>Skok</b> o 2 pole – <kbd>Shift</kbd> + šipka nebo klik na oranžové pole. Když skočíš na soupeře nebo mu do cesty, <b>ukradneš mu pamlsek</b> a omráčíš ho. Když netrefíš, motá se ti hlava a další krok vynecháš.</li>' +
      '<li><b>Čekat</b> – <kbd>C</kbd> nebo klik na vlastní kočku. <b>Zpět</b> – <kbd>Backspace</kbd> nebo pravé tlačítko.</li>' +
      '<li>Když vlezete na stejné pole (nebo se prohodíte), oba se odrazíte. Bonk!</li></ul>' +
      '<h3>Byt</h3><ul>' +
      '<li>📦 <b>Krabice</b>: v krabici tě soupeř nevidí. Pozná jen, že se v krabicích něco šustí.</li>' +
      '<li>💡 <b>Lampa</b> na nočním stolku uprostřed: vlez na ni a provedeš Leošův večerní rituál. Dostaneš <b>laserové oči</b> na jeden výstřel (<kbd>L</kbd> + šipka). Laser letí přes celou místnost a střílí se až po pohybu – musíš odhadnout, kde soupeř skončí. Pak lampa pár tahů chladne.</li>' +
      '<li>🌿 <b>Šanta</b>: příští tah máš 4 kroky. 📡 <b>Anténa</b>: pár tahů vidíš soupeře všude.</li>' +
      '<li>Každé kolo má náhodnou událost: klidný večer, 🌙 noc (vidíte jen kousek kolem sebe) nebo 🤖 vysavač.</li></ul>' +
      '<h3>Ostatní</h3><ul>' +
      '<li>Reakce: klávesy <kbd>1</kbd>–<kbd>6</kbd>. Zvuk: <kbd>M</kbd>.</li>' +
      '<li>Když vyprší čas, odešle se, co máš naplánované (zbytek = čekání).</li></ul>' +
      '</div>' +
      '<div class="ov-buttons"><button class="btn big primary" id="ov-close">Rozumím</button></div>'
    );
    card.querySelector('#ov-close').addEventListener('click', () => { S.play('click'); hideOverlay(); });
  }

  /* ---------- seznam otevřených místností ---------- */
  let roomsKey = null;
  function renderRooms(list) {
    const box = $('#room-list');
    const key = list.slice(0, 5).map((r) => r.code + r.cat).join(',');
    if (key === roomsKey) return; // nic se nezměnilo – nepřekreslovat (jinak bliká)
    roomsKey = key;
    if (!list.length) {
      box.innerHTML = '<div class="room-empty">Zatím tu nic není. Až druhý klikne na „Založit hru“, místnost se tu objeví.</div>';
      return;
    }
    box.innerHTML = '';
    for (const r of list.slice(0, 5)) {
      const row = document.createElement('div');
      row.className = 'room-row';
      row.innerHTML = '<canvas></canvas><div class="room-text">' + NAMES[r.cat].nom + ' čeká na soupeře<small>' + r.code + '</small></div><button class="btn small primary">Připojit</button>';
      const cv = row.querySelector('canvas');
      portraitCanvas(cv, 40);
      A.drawPortrait(cv, r.cat, {});
      row.querySelector('button').addEventListener('click', () => { S.unlock(); S.play('click'); $('#join-code').value = r.code; joinGame(r.code); });
      box.appendChild(row);
    }
  }
  if (TT.Net.available()) {
    TT.Net.watchRooms(renderRooms);
    TT.Net.onStatus((n) => {
      const el = $('#net-status');
      el.textContent = n > 0 ? '' : 'Připojuji se k serveru…';
      el.classList.remove('bad');
    });
    setTimeout(() => {
      if (TT.Net.bus().connected() === 0) {
        const el = $('#net-status');
        el.textContent = 'Nejde se připojit k serveru. Zkontroluj internet a obnov stránku.';
        el.classList.add('bad');
      }
    }, 12000);
  } else {
    $('#room-list').innerHTML = '<div class="room-empty">Nenačetla se knihovna pro online hru. Zkus obnovit stránku.</div>';
  }

  /* ---------- start ---------- */
  makeIcons();
  updateRecordLine();
  window.addEventListener('pagehide', () => {
    if (G.session) G.session.leave();
    else if (L && L.link) L.link.close();
    else if (L && L.pending) L.pending.cancel();
  });
  const hashCode = (location.hash || '').replace('#', '').toUpperCase();
  if (/^[A-Z]{4}$/.test(hashCode)) {
    $('#join-code').value = hashCode;
    history.replaceState(null, '', location.pathname + location.search);
    menuStatus('Klikni na „Připojit se“ a jdeme hrát.');
    $('#btn-join').classList.add('primary');
  }
  // pro ladění v konzoli
  TT.debug = { G, renderer, get L() { return L; } };
})();
