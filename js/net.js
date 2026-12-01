/* Tichá tlapka – spojení mezi dvěma prohlížeči (WebRTC přes PeerJS, bez vlastního serveru) */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const PREFIX = 'tichatlapka-v1-';
  const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ';

  function code4() {
    let s = '';
    for (let i = 0; i < 4; i++) s += ALPH[Math.floor(Math.random() * ALPH.length)];
    return s;
  }

  function describe(err) {
    switch (err && err.type) {
      case 'peer-unavailable': return 'Místnost s tímhle kódem neexistuje (nebo už je zavřená).';
      case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
        return 'Nejde se spojit se zprostředkovacím serverem. Jsi online?';
      case 'browser-incompatible': return 'Tenhle prohlížeč neumí WebRTC. Zkus Chrome nebo Firefox.';
      case 'webrtc': return 'Přímé spojení se nepodařilo navázat (síť ho blokuje).';
      default: return 'Chyba spojení' + (err && err.type ? ' (' + err.type + ')' : '') + '.';
    }
  }

  function Link(conn, peer) {
    this.conn = conn;
    this.peer = peer;
    this.onMessage = null;
    this.onClose = null;
    this.closed = false;
    this.lastRecv = Date.now();
    conn.on('data', (m) => {
      this.lastRecv = Date.now();
      if (!m || m.t === 'hb') return;
      if (m.t === 'bye') { this._closed('bye'); return; }
      if (this.onMessage) this.onMessage(m);
    });
    conn.on('close', () => this._closed('close'));
    conn.on('error', () => this._closed('error'));
    this.hb = setInterval(() => {
      if (this.closed) return;
      try { conn.send({ t: 'hb' }); } catch (e) { /* nic */ }
      if (Date.now() - this.lastRecv > 25000) this._closed('timeout');
    }, 2000);
  }
  Link.prototype.send = function (m) {
    if (this.closed) return;
    try { this.conn.send(m); } catch (e) { console.warn('send failed', e); }
  };
  Link.prototype._closed = function (why) {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.hb);
    if (this.onClose) this.onClose(why);
  };
  Link.prototype.close = function () {
    const was = this.closed;
    this.closed = true;
    clearInterval(this.hb);
    if (!was) { try { this.conn.send({ t: 'bye' }); } catch (e) { /* nic */ } }
    setTimeout(() => {
      try { this.conn.close(); } catch (e) { /* nic */ }
      try { this.peer.destroy(); } catch (e) { /* nic */ }
    }, 150);
  };

  TT.Net = {
    available() { return typeof window.Peer === 'function'; },

    // Založí místnost. cb: { onCode(code), onLink(link), onError(msg) }
    host(cb) {
      let peer = null, done = false, cancelled = false, tries = 0;
      const attempt = () => {
        if (cancelled) return;
        const code = code4();
        tries++;
        peer = new window.Peer(PREFIX + code, { debug: 1 });
        peer.on('open', () => { if (!cancelled) cb.onCode(code); });
        peer.on('connection', (conn) => {
          if (done || cancelled) {
            conn.on('open', () => { try { conn.send({ t: 'full' }); } catch (e) { /* nic */ } setTimeout(() => conn.close(), 400); });
            return;
          }
          conn.on('open', () => {
            if (done) return;
            done = true;
            cb.onLink(new Link(conn, peer));
          });
        });
        peer.on('error', (err) => {
          if (err.type === 'unavailable-id' && tries < 6) { try { peer.destroy(); } catch (e) { /* nic */ } attempt(); return; }
          if (!done && !cancelled) cb.onError(describe(err));
        });
        peer.on('disconnected', () => { if (!done && !cancelled) { try { peer.reconnect(); } catch (e) { /* nic */ } } });
      };
      attempt();
      return { cancel() { cancelled = true; if (!done) { try { peer && peer.destroy(); } catch (e) { /* nic */ } } } };
    },

    // Připojí se k místnosti. cb: { onLink(link), onError(msg) }
    join(code, cb) {
      const peer = new window.Peer({ debug: 1 });
      let opened = false, cancelled = false;
      const to = setTimeout(() => {
        if (!opened && !cancelled) { cb.onError('Nepodařilo se připojit (vypršel čas). Zkontroluj kód a zkus to znovu.'); try { peer.destroy(); } catch (e) { /* nic */ } }
      }, 20000);
      peer.on('open', () => {
        if (cancelled) return;
        const conn = peer.connect(PREFIX + code.toUpperCase(), { reliable: true });
        conn.on('open', () => {
          if (cancelled) return;
          opened = true;
          clearTimeout(to);
          cb.onLink(new Link(conn, peer));
        });
      });
      peer.on('error', (err) => {
        if (opened || cancelled) return;
        clearTimeout(to);
        cb.onError(describe(err));
        try { peer.destroy(); } catch (e) { /* nic */ }
      });
      return { cancel() { cancelled = true; clearTimeout(to); if (!opened) { try { peer.destroy(); } catch (e) { /* nic */ } } } };
    },
  };
})();
