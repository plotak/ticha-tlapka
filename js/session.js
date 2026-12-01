/* Tichá tlapka – průběh zápasu.
 * HostSession: drží stav, sbírá plány, vyhodnocuje tahy (hostitel nebo trénink s botem).
 * GuestSession: jen přeposílá zprávy hostiteli a předává výsledky do UI. */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  const R = TT.Rules;
  const MODS = ['none', 'night', 'vacuum'];

  function HostSession(opts) {
    const S = this;
    const ui = opts.ui, link = opts.link || null, settings = opts.settings;
    S.me = 0;
    S.isHost = true;
    S.bot = !!opts.bot;
    let match = null, st = null, plans = [null, null], phase = 'idle';
    let planTimer = null, readyTimer = null, ready = [false, false], readyNext = null;
    let rematch = [false, false], dead = false;
    const send = (m) => { if (link) link.send(m); };
    const clear = () => { clearTimeout(planTimer); clearTimeout(readyTimer); };

    S.submitPlan = (plan) => onPlan(0, plan, st && st.turn);
    S.ready = (ph) => onReady(0, ph);
    S.emote = (id) => { send({ t: 'emote', id }); ui.onEmote(0, id); };
    S.rematch = () => onRematch(0);
    S.leave = () => { dead = true; clear(); if (link) link.close(); };
    S.handle = (m) => {
      if (dead) return;
      if (m.t === 'plan') onPlan(1, m.plan, m.turn);
      else if (m.t === 'ready') onReady(1, m.ph);
      else if (m.t === 'emote') ui.onEmote(1, m.id);
      else if (m.t === 'rematch') onRematch(1);
    };
    if (link) {
      link.onMessage = S.handle;
      link.onClose = () => { if (!dead) { dead = true; clear(); ui.onDisconnect(); } };
    }

    S.start = function () {
      match = { wins: [0, 0], round: 0, lastMod: null };
      startRound();
    };

    function startRound() {
      match.round++;
      let mod = 'none';
      if (settings.events) {
        const pool = MODS.filter((m) => m !== match.lastMod);
        mod = pool[Math.floor(Math.random() * pool.length)];
      }
      match.lastMod = mod;
      const seed = (Math.random() * 4294967296) >>> 0;
      st = R.newRound(seed, { cats: opts.cats, mod, target: settings.target });
      const info = { round: match.round, rounds: settings.rounds, wins: match.wins.slice(), state: st, settings, cats: opts.cats, bot: S.bot };
      send({ t: 'roundStart', info });
      waitReady('intro', startPlanning, 20000);
      ui.onRoundStart(info);
    }

    function waitReady(ph, next, timeout) {
      phase = ph;
      ready = [false, !link];
      readyNext = next;
      clearTimeout(readyTimer);
      readyTimer = setTimeout(() => {
        if (phase === ph && readyNext) { const n = readyNext; readyNext = null; n(); }
      }, timeout || 30000);
    }
    function onReady(slot, ph) {
      if (ph !== phase) return;
      ready[slot] = true;
      if (ready[0] && ready[1] && readyNext) {
        clearTimeout(readyTimer);
        const n = readyNext; readyNext = null; n();
      }
    }

    function startPlanning() {
      phase = 'plan';
      plans = [null, null];
      const dur = settings.time;
      send({ t: 'planStart', turn: st.turn, dur });
      ui.onPlanStart(st.turn, dur);
      if (S.bot) {
        const turn = st.turn;
        setTimeout(() => { if (phase === 'plan' && st.turn === turn) onPlan(1, R.botPlan(st, 1), turn); }, 1500 + Math.random() * Math.min(dur * 400, 5000));
      }
      clearTimeout(planTimer);
      planTimer = setTimeout(resolveNow, (dur + 4) * 1000); // pojistka, kdyby plán nedorazil
    }

    function onPlan(slot, plan, turn) {
      if (phase !== 'plan' || !st) return;
      if (turn != null && turn !== st.turn) return;
      if (plans[slot]) return;
      plans[slot] = R.sanitizePlan(plan);
      const locked = [!!plans[0], !!plans[1]];
      send({ t: 'planStatus', locked });
      ui.onPlanStatus(locked);
      if (locked[0] && locked[1]) resolveNow();
    }

    function resolveNow() {
      if (phase !== 'plan') return;
      clearTimeout(planTimer);
      const res = R.resolveTurn(st, [plans[0] || [], plans[1] || []]);
      st = res.state;
      const payload = { steps: res.steps, state: res.state, plans: res.plans };
      send({ t: 'turn', res: payload });
      waitReady('anim', afterTurn, 60000);
      ui.onTurn(payload);
    }

    function afterTurn() {
      if (st.winner !== null) {
        match.wins[st.winner]++;
        const need = Math.ceil(settings.rounds / 2);
        const over = match.wins[st.winner] >= need;
        const info = { winner: st.winner, wins: match.wins.slice(), over, round: match.round, rounds: settings.rounds, timeUp: st.timeUp, score: [st.cats[0].treats, st.cats[1].treats], cats: opts.cats };
        send({ t: 'roundEnd', info });
        if (over) { phase = 'over'; rematch = [false, S.bot]; }
        else waitReady('roundEnd', startRound, 30000);
        ui.onRoundEnd(info);
      } else startPlanning();
    }

    function onRematch(slot) {
      if (phase !== 'over') return;
      rematch[slot] = true;
      send({ t: 'rematchStatus', flags: rematch });
      ui.onRematchStatus(rematch);
      if (rematch[0] && rematch[1]) S.start();
    }
  }

  function GuestSession(opts) {
    const S = this;
    const ui = opts.ui, link = opts.link;
    S.me = 1;
    S.isHost = false;
    S.bot = false;
    let turn = 0, dead = false;
    S.submitPlan = (plan) => link.send({ t: 'plan', plan, turn });
    S.ready = (ph) => link.send({ t: 'ready', ph });
    S.emote = (id) => { link.send({ t: 'emote', id }); ui.onEmote(1, id); };
    S.rematch = () => link.send({ t: 'rematch' });
    S.leave = () => { dead = true; link.close(); };
    S.handle = (m) => {
      if (dead) return;
      switch (m.t) {
        case 'roundStart': ui.onRoundStart(m.info); break;
        case 'planStart': turn = m.turn; ui.onPlanStart(m.turn, m.dur); break;
        case 'planStatus': ui.onPlanStatus(m.locked); break;
        case 'turn': ui.onTurn(m.res); break;
        case 'roundEnd': ui.onRoundEnd(m.info); break;
        case 'emote': ui.onEmote(0, m.id); break;
        case 'rematchStatus': ui.onRematchStatus(m.flags); break;
        default: break;
      }
    };
    link.onMessage = S.handle;
    link.onClose = () => { if (!dead) { dead = true; ui.onDisconnect(); } };
  }

  TT.HostSession = HostSession;
  TT.GuestSession = GuestSession;
})();
