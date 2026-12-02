/* Tichá tlapka – spojení mezi dvěma prohlížeči.
 * Zprávy jdou přes veřejné MQTT servery (WebSocket), takže to projde za každým routerem.
 * Kvůli spolehlivosti se posílá přes víc serverů naráz a duplicity se zahazují. */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
  ];
  const ROOT = window.TT_NET_ROOT || 'tichatlapka/v2/';
  const ROOMS = ROOT + 'rooms/';
  const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const rid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);

  function code4() {
    let s = '';
    for (let i = 0; i < 4; i++) s += ALPH[Math.floor(Math.random() * ALPH.length)];
    return s;
  }

  /* ---------------- sběrnice: víc serverů, deduplikace, pořadí ---------------- */
  function Bus() {
    this.id = rid();
    this.seq = {};
    this.clients = [];
    this.topics = new Set();
    this.handlers = {};
    this.peers = {};
    this.ready = false;
    this.readyCbs = [];
    this.statusCbs = [];
  }
  Bus.prototype.start = function () {
    if (this.started || typeof window.mqtt === 'undefined') return;
    this.started = true;
    BROKERS.forEach((url, i) => {
      let c;
      try {
        c = window.mqtt.connect(url, {
          clientId: 'tt_' + this.id + '_' + i, clean: true, keepalive: 25,
          reconnectPeriod: 3000, connectTimeout: 10000, protocolVersion: 4,
        });
      } catch (e) { return; }
      c.on('connect', () => {
        this.topics.forEach((t) => c.subscribe(t, { qos: 1 }));
        if (!this.ready) { this.ready = true; this.readyCbs.splice(0).forEach((f) => f()); }
        this.status();
      });
      c.on('close', () => this.status());
      c.on('error', () => { /* zkusí se znovu samo */ });
      c.on('message', (topic, payload, packet) => this.recv(topic, payload, packet));
      this.clients.push(c);
    });
  };
  Bus.prototype.status = function () {
    const n = this.clients.filter((c) => c.connected).length;
    this.statusCbs.forEach((f) => f(n));
  };
  Bus.prototype.connected = function () { return this.clients.filter((c) => c.connected).length; };
  Bus.prototype.whenReady = function (ms) {
    this.start();
    return new Promise((res, rej) => {
      if (typeof window.mqtt === 'undefined') { rej(new Error('nolib')); return; }
      if (this.ready) { res(); return; }
      this.readyCbs.push(res);
      setTimeout(() => (this.ready ? res() : rej(new Error('nobroker'))), ms || 12000);
    });
  };
  Bus.prototype.on = function (topic, fn) {
    (this.handlers[topic] = this.handlers[topic] || new Set()).add(fn);
    return () => this.handlers[topic] && this.handlers[topic].delete(fn);
  };
  Bus.prototype.sub = function (topic) {
    if (this.topics.has(topic)) return;
    this.topics.add(topic);
    this.clients.forEach((c) => { if (c.connected) c.subscribe(topic, { qos: 1 }); });
  };
  Bus.prototype.unsub = function (topic) {
    this.topics.delete(topic);
    this.clients.forEach((c) => { if (c.connected) c.unsubscribe(topic); });
  };
  // obj === null → prázdná zpráva (smaže uloženou "retained" zprávu)
  Bus.prototype.pub = function (topic, obj, retain) {
    let payload = '';
    if (obj != null) {
      this.seq[topic] = (this.seq[topic] || 0) + 1;
      payload = JSON.stringify(Object.assign({}, obj, { _f: this.id, _n: this.seq[topic] }));
    }
    // posílá se i přes zrovna odpojené servery – knihovna zprávy podrží a odešle po znovupřipojení
    this.clients.forEach((c) => { try { c.publish(topic, payload, { qos: 1, retain: !!retain }); } catch (e) { /* nic */ } });
  };
  Bus.prototype.emit = function (topic, m, meta) {
    const hs = this.handlers[topic];
    if (hs) hs.forEach((f) => { try { f(m, meta || {}); } catch (e) { console.error(e); } });
    const wild = topic.startsWith(ROOMS) ? this.handlers[ROOMS + '+'] : null;
    if (wild) wild.forEach((f) => { try { f(m, Object.assign({ topic }, meta || {})); } catch (e) { console.error(e); } });
  };
  Bus.prototype.recv = function (topic, payload, packet) {
    const s = payload && payload.length ? payload.toString() : '';
    const meta = { retained: !!(packet && packet.retain), topic };
    if (!s) { this.emit(topic, null, meta); return; }
    let m;
    try { m = JSON.parse(s); } catch (e) { return; }
    if (!m || typeof m !== 'object' || m._f === this.id) return;
    if (topic.startsWith(ROOMS)) { this.emit(topic, m, meta); return; } // seznam místností – bez pořadí
    // zprávy hry: zahodit duplicity z druhého serveru a doručit ve správném pořadí
    const key = m._f + '|' + topic;
    const p = this.peers[key] || (this.peers[key] = { next: m._n, buf: new Map(), timer: null });
    if (m._n < p.next || p.buf.has(m._n)) return;
    p.buf.set(m._n, m);
    this.flush(p, topic);
  };
  Bus.prototype.flush = function (p, topic) {
    while (p.buf.has(p.next)) {
      const m = p.buf.get(p.next);
      p.buf.delete(p.next);
      p.next++;
      this.emit(topic, m);
    }
    clearTimeout(p.timer);
    p.timer = null;
    if (p.buf.size) {
      // nějaká zpráva se ztratila na všech serverech – po chvíli ji přeskočíme
      p.timer = setTimeout(() => { p.next = Math.min.apply(null, Array.from(p.buf.keys())); this.flush(p, topic); }, 2000);
    }
  };

  let bus = null;
  function getBus() { if (!bus) { bus = new Bus(); bus.start(); } return bus; }

  /* ---------------- spojení s jedním soupeřem ---------------- */
  function Link(b, sendTopic, recvTopic, peerId) {
    this.bus = b;
    this.sendTopic = sendTopic;
    this.recvTopic = recvTopic;
    this.peerId = peerId;
    this.onMessage = null;
    this.onClose = null;
    this.closed = false;
    this.lastRecv = Date.now();
    this.off = b.on(recvTopic, (m) => {
      if (this.closed || !m || m._f !== this.peerId) return;
      this.lastRecv = Date.now();
      if (m.t === 'hb' || m.t === 'join' || m.t === 'welcome') return;
      if (m.t === 'bye') { this._closed('bye'); return; }
      if (this.onMessage) this.onMessage(m);
    });
    this.hb = setInterval(() => {
      if (this.closed) return;
      b.pub(sendTopic, { t: 'hb' });
      if (Date.now() - this.lastRecv > 30000) this._closed('timeout');
    }, 3000);
  }
  Link.prototype.send = function (m) { if (!this.closed) this.bus.pub(this.sendTopic, m); };
  Link.prototype._closed = function (why) {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.hb);
    this.off();
    if (this.onClose) this.onClose(why);
  };
  Link.prototype.close = function () {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.hb);
    this.off();
    this.bus.pub(this.sendTopic, { t: 'bye' });
  };

  TT.Net = {
    available() { return typeof window.mqtt !== 'undefined'; },
    bus: getBus,
    myId() { return getBus().id; },

    // Založí místnost. cb: { onCode(code), onLink(link), onError(msg) }; info: { cat }
    host(cb, info) {
      const b = getBus();
      const code = code4();
      const roomT = ROOMS + code, toHost = ROOT + 'r/' + code + '/h', toGuest = ROOT + 'r/' + code + '/g';
      let cancelled = false, guest = null, link = null, cat = (info && info.cat) || 'leos', annTimer = null;
      const announce = () => { if (!cancelled && !guest) b.pub(roomT, { code, cat, ts: Date.now() }, true); };
      const unannounce = () => { clearInterval(annTimer); b.pub(roomT, null, true); };
      b.sub(toHost);
      const off = b.on(toHost, (m) => {
        if (cancelled || !m) return;
        if (m.t !== 'join') return;
        if (guest && m._f !== guest) { b.pub(toGuest, { t: 'full', to: m._f }); return; }
        if (guest) { b.pub(toGuest, { t: 'welcome', to: guest }); return; } // zopakovaná žádost
        guest = m._f;
        unannounce();
        b.sub(toGuest);
        b.pub(toGuest, { t: 'welcome', to: guest });
        link = new Link(b, toGuest, toHost, guest);
        const origClose = link.close.bind(link);
        link.close = () => { origClose(); off(); b.unsub(toHost); };
        cb.onLink(link);
      });
      b.whenReady(15000).then(() => {
        if (cancelled) return;
        announce();
        annTimer = setInterval(announce, 30000);
        cb.onCode(code);
      }, () => { if (!cancelled) cb.onError('Nejde se spojit se serverem. Jsi online? Zkus obnovit stránku.'); });
      return {
        code,
        setCat(c) { cat = c; announce(); },
        cancel() {
          if (cancelled) return;
          cancelled = true;
          if (!guest) { unannounce(); off(); b.unsub(toHost); }
        },
      };
    },

    // Připojí se k místnosti. cb: { onLink(link), onError(msg) }
    join(code, cb) {
      const b = getBus();
      code = code.toUpperCase();
      const toHost = ROOT + 'r/' + code + '/h', toGuest = ROOT + 'r/' + code + '/g';
      let done = false, cancelled = false, tries = 0, retry = null;
      b.sub(toGuest);
      const finish = () => { clearInterval(retry); offW(); };
      const offW = b.on(toGuest, (m) => {
        if (done || cancelled || !m) return;
        if (m.t === 'full' && m.to === b.id) { done = true; finish(); b.unsub(toGuest); cb.onError('Místnost je už plná.'); return; }
        if (m.t === 'welcome' && m.to === b.id) {
          done = true;
          finish();
          const link = new Link(b, toHost, toGuest, m._f);
          const origClose = link.close.bind(link);
          link.close = () => { origClose(); b.unsub(toGuest); };
          cb.onLink(link);
        }
      });
      b.whenReady(15000).then(() => {
        if (cancelled || done) return;
        const ask = () => {
          if (done || cancelled) return;
          if (++tries > 8) {
            finish(); b.unsub(toGuest);
            cb.onError('Místnost ' + code + ' se nenašla. Je hostitel pořád v lobby?');
            return;
          }
          b.pub(toHost, { t: 'join' });
        };
        ask();
        retry = setInterval(ask, 2000);
      }, () => { if (!cancelled) cb.onError('Nejde se spojit se serverem. Jsi online? Zkus obnovit stránku.'); });
      return { cancel() { cancelled = true; finish(); if (!done) b.unsub(toGuest); } };
    },

    // Sleduje otevřené místnosti. fn(list) se volá při každé změně. Vrací funkci pro ukončení.
    watchRooms(fn) {
      const b = getBus();
      const rooms = {};
      const emit = () => {
        const now = Date.now();
        const list = Object.values(rooms).filter((r) => now - r.seen < 75000).sort((a, c) => c.seen - a.seen);
        fn(list);
      };
      b.sub(ROOMS + '+');
      const off = b.on(ROOMS + '+', (m, meta) => {
        const code = (meta.topic || '').slice(ROOMS.length);
        if (!/^[A-Z]{4}$/.test(code)) return;
        if (!m) { delete rooms[code]; emit(); return; }
        if (m._f === b.id) return;
        // uložené (retained) zprávy můžou být staré – živé bereme vždycky
        if (meta.retained && !(typeof m.ts === 'number' && Math.abs(Date.now() - m.ts) < 120000)) return;
        rooms[code] = { code, cat: m.cat === 'antena' ? 'antena' : 'leos', seen: Date.now() };
        emit();
      });
      const iv = setInterval(emit, 5000);
      emit();
      return () => { off(); clearInterval(iv); };
    },

    onStatus(fn) { const b = getBus(); b.statusCbs.push(fn); fn(b.connected()); },
  };
})();
