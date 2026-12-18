/*
 * Vigia Five9 — fase 1 (somente leitura).
 * Roda dentro da página "Supervisor de Escritorio Plus", na sessão do coordenador logado, e avisa:
 *   1. técnicos em Listo com algum canal desligado;
 *   2. técnicos que entram, trocam ou saem de pausa (com som e com o tempo que ficaram em cada pausa);
 *   3. técnicos logados com habilidades inativas.
 * O painel pode ser destacado numa janela própria:
 *   - Chrome, Edge, Opera, Brave: janela flutuante que fica sobre todas as janelas (Document Picture-in-Picture);
 *   - outros navegadores (ex.: Firefox): janela comum separada (pop-up).
 * Nada é alterado no Five9: a única chamada de rede é a leitura dos nomes dos motivos de pausa.
 */
(function () {
  'use strict';
  var VERSION = '0.3.1';
  if (window.__vigiaFive9) {
    if (window.__vigiaFive9.version === VERSION) return;
    if (typeof window.__vigiaFive9.stop === 'function') window.__vigiaFive9.stop();
  }

  var CFG = {
    pollMs: 3000,              // a cada quanto tempo lê o estado em memória
    channelGraceMs: 15000,     // tempo em Listo com canal desligado antes de avisar
    toastMs: 15000,            // duração de cada aviso flutuante
    soundGapMs: 1500,          // intervalo mínimo entre dois sons
    reasonRefreshMs: 30 * 60 * 1000,
    historyMax: 1000,          // pausas encerradas guardadas por dia
    historyShow: 150,          // quantas aparecem na lista
    floatSize: { width: 420, height: 560 },
    monitoredChannels: ['CALL', 'VOICE_MAIL', 'CHAT', 'EMAIL']
  };
  var CH_LABEL = { CALL: 'Voz', VOICE_MAIL: 'Correo de voz', CHAT: 'Chat', EMAIL: 'Correo electrónico' };
  var OFFLINE_STATES = ['LOGGED_OUT', 'UNDEFINED'];
  var LS_UI = 'vigiaFive9.ui.v1';
  var LS_HIST = 'vigiaFive9.hist.';
  var FLOAT_NAME = 'vigiaFive9';

  var mem = {
    baseline: false,
    reasonNames: {},
    reasonsReady: false,
    reasonsLoadedAt: 0,
    channelFirstSeen: {},   // agentId -> { key, at }
    channelAlerted: {},     // agentId -> key já avisada
    skillKey: {},           // agentId -> ids inativos ordenados
    pauseOrigin: {},        // agentId -> { rid, start } início real da pausa atual
    prev: {},               // agentId -> situação na leitura anterior
    seen: {},               // chave de linha -> marcado como visto pelo coordenador
    history: [],            // pausas encerradas hoje
    historyKey: null,
    unloading: false,
    ui: loadJson(LS_UI, {})
  };

  var floatWin = null, floatIsPip = false, closeWatch = null;
  var timer = null, timerWin = null, debounceT = null;
  var subscribed = null;
  var audioCtx = null, lastSoundAt = 0;
  var host, shadow, els = {};

  // ---------- utilidades ----------
  function loadJson(key, dflt) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? dflt : v; } catch (e) { return dflt; }
  }
  function saveJson(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* cheio ou bloqueado */ } }
  function saveUi() { saveJson(LS_UI, mem.ui); }
  function label(ch) { return CH_LABEL[ch] || ch; }
  function fmtElapsed(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(r).padStart(2, '0');
  }
  function fmtClock(ts) { return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // ---------- leitura do Five9 ----------
  function five9() {
    try {
      var defs = window.require && window.require.s && window.require.s.contexts._.defined;
      var root = defs && defs.root;
      var C = window.Five9 && window.Five9.Context;
      if (!root || !C || !C.SupervisorId) return null;
      var S = root.Supervisor(C.SupervisorId);
      var agentState = S && S.Stats && S.Stats().get('AGENT_STATE');
      if (!agentState) return null;
      return { S: S, C: C, agentState: agentState };
    } catch (e) {
      return null;
    }
  }

  function loadReasonNames(C) {
    if (Date.now() - mem.reasonsLoadedAt < CFG.reasonRefreshMs) return;
    mem.reasonsLoadedAt = Date.now();
    fetch('/supsvcs/rs/svc/orgs/' + C.TenantId + '/reason_codes', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (list) {
        (list || []).forEach(function (rc) { mem.reasonNames[String(rc.id)] = rc.name; });
        mem.reasonsReady = true;
      })
      .catch(function () { mem.reasonsLoadedAt = 0; mem.reasonsReady = true; });
  }

  function reasonName(id) {
    if (!id || id === '0') return 'No listo';
    return mem.reasonNames[id] || ('Motivo ' + id);
  }

  function readSnapshot(f) {
    var cfgById = {};
    f.S.Agents().toJSON().forEach(function (a) { cfgById[String(a.id)] = a; });
    var values = f.agentState.get('values') || [];
    var now = Date.now();
    var snap = { channels: [], pauses: [], skills: [], status: {}, loggedIn: 0, at: now };

    values.forEach(function (v) {
      var id = String(v.id);
      var a = cfgById[id] || {};
      var name = String(a.userName || a.fullName || id).split('@')[0];

      if (!v.state || OFFLINE_STATES.indexOf(v.state) >= 0) {
        delete mem.channelFirstSeen[id]; delete mem.channelAlerted[id]; delete mem.skillKey[id]; delete mem.pauseOrigin[id];
        snap.status[id] = { kind: 'off', name: name, at: v.loggedOutStateSince || v.stateSince || now };
        return;
      }
      snap.loggedIn++;
      var pres = v.presence || {};
      var cur = pres.currentState || {};
      var ready = (cur.readyChannels || []).map(String);

      if (ready.length) {
        delete mem.pauseOrigin[id];
        snap.status[id] = { kind: 'ready', name: name, at: pres.changeTimestamp || now };
        var available = (a.availableChannels || []).filter(function (ch) { return CFG.monitoredChannels.indexOf(ch) >= 0; });
        var missing = available.filter(function (ch) { return ready.indexOf(ch) < 0; });
        if (missing.length) {
          var key = missing.slice().sort().join(',');
          var first = mem.channelFirstSeen[id];
          if (!first || first.key !== key) {
            // momento real da última mudança de canais, segundo o Five9; sem ele, quando o Vigia percebeu
            first = mem.channelFirstSeen[id] = { key: key, at: Math.min(pres.changeTimestamp || now, now) };
          }
          if (now - first.at >= CFG.channelGraceMs) {
            snap.channels.push({ id: id, name: name, missing: missing, since: first.at, key: key, onCall: v.state === 'ON_CALL' || v.state === 'ACW' });
          }
        } else {
          delete mem.channelFirstSeen[id]; delete mem.channelAlerted[id];
        }
      } else {
        delete mem.channelFirstSeen[id]; delete mem.channelAlerted[id];
        var rid = String(cur.notReadyReasonCode != null ? cur.notReadyReasonCode : (v.reasonCodeId || 0));
        var since = v.reasonCodeSince || v.notReadyStateSince || v.stateSince || now;
        // Mesmo motivo com o contador reiniciado pelo Five9 (ex.: ligação durante a pausa ou mesma pausa
        // escolhida de novo) continua sendo a mesma pausa: o tempo conta desde o início.
        var origin = mem.pauseOrigin[id];
        if (!origin || origin.rid !== rid) origin = mem.pauseOrigin[id] = { rid: rid, start: since };
        else if (since < origin.start) origin.start = since;
        snap.status[id] = { kind: 'pause', name: name, rid: rid, since: origin.start };
        snap.pauses.push({ id: id, name: name, rid: rid, since: origin.start, restartedAt: since > origin.start ? since : null, key: rid + '|' + origin.start });
      }

      var inactive = (a.skills || []).filter(function (s) { return s && s.active === false; });
      if (inactive.length) {
        snap.skills.push({
          id: id, name: name,
          skills: inactive.map(function (s) { return s.name || s.id; }),
          key: inactive.map(function (s) { return String(s.id); }).sort().join(',')
        });
      } else {
        delete mem.skillKey[id];
      }
    });
    return snap;
  }

  // ---------- histórico de pausas (por coordenador e por dia, neste computador) ----------
  function ensureHistory(C) {
    var key = LS_HIST + C.SupervisorId + '.' + today();
    if (mem.historyKey === key) return;
    mem.historyKey = key;
    mem.history = loadJson(key, []);
    try {   // apaga históricos de dias anteriores
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(LS_HIST) === 0 && k !== key) localStorage.removeItem(k); });
    } catch (e) { /* ignore */ }
  }

  function addHistory(entry) {
    mem.history.push(entry);
    if (mem.history.length > CFG.historyMax) mem.history.splice(0, mem.history.length - CFG.historyMax);
    if (mem.historyKey) saveJson(mem.historyKey, mem.history);
  }

  function nextLabel(h) {
    if (h.nk === 'pause') return reasonName(h.nrid);
    return h.nk === 'ready' ? 'Listo' : 'Desconectado';
  }

  // ---------- avisos (só em mudanças, depois da primeira leitura) ----------
  function raiseEvents(snap) {
    var pauseSound = false;
    var now = snap.at;

    snap.channels.forEach(function (c) {
      if (mem.channelAlerted[c.id] === c.key) return;
      mem.channelAlerted[c.id] = c.key;
      toast('canal', c.name + ' está em Listo sem: ' + c.missing.map(label).join(', '));
    });

    if (mem.baseline) {
      Object.keys(snap.status).forEach(function (id) {
        var cur = snap.status[id], prev = mem.prev[id];
        if (prev && prev.kind === 'pause') {
          if (cur.kind === 'pause' && cur.rid === prev.rid && cur.since === prev.since) return;
          var end = cur.kind === 'pause' ? cur.since : cur.at;
          if (!(end > prev.since) || end > now) end = now;
          var dur = end - prev.since;
          var h = { id: id, name: prev.name, rid: prev.rid, start: prev.since, end: end, nk: cur.kind, nrid: cur.rid || null };
          addHistory(h);
          if (cur.kind === 'pause') {
            toast('pausa', cur.name + ' mudou de pausa: ' + reasonName(prev.rid) + ' (' + fmtElapsed(dur) + ') → ' + reasonName(cur.rid));
            pauseSound = true;
          } else if (cur.kind === 'ready') {
            toast('info', cur.name + ' voltou para Listo depois de ' + fmtElapsed(dur) + ' em ' + reasonName(prev.rid));
          } else {
            toast('info', prev.name + ' desconectou depois de ' + fmtElapsed(dur) + ' em ' + reasonName(prev.rid));
          }
        } else if (cur.kind === 'pause') {
          toast('pausa', cur.name + ' entrou em pausa: ' + reasonName(cur.rid));
          pauseSound = true;
        }
      });
    }
    mem.prev = snap.status;

    snap.skills.forEach(function (s) {
      var before = mem.skillKey[s.id];
      mem.skillKey[s.id] = s.key;
      if (!mem.baseline || before === s.key) return;
      var prevIds = before ? before.split(',') : [];
      var added = s.key.split(',').filter(function (k) { return prevIds.indexOf(k) < 0; });
      if (added.length) toast('habilidade', s.name + ': habilidade(s) desativada(s) — ' + s.skills.join(', '));
    });

    if (pauseSound) chime();
    if (mem.reasonsReady) mem.baseline = true;   // só começa a avisar quando já sabe os nomes das pausas
  }

  // ---------- som ----------
  function ensureAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) { /* sem som */ }
  }

  function chime() {
    if (mem.ui.mute) return;
    var now = Date.now();
    if (now - lastSoundAt < CFG.soundGapMs) return;
    lastSoundAt = now;
    ensureAudio();
    if (!audioCtx || audioCtx.state !== 'running') return;
    [880, 660].forEach(function (freq, i) {
      var t0 = audioCtx.currentTime + i * 0.2;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    });
  }

  // ---------- interface ----------
  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:Segoe UI,Roboto,Arial,sans-serif}',
    '.panel{position:fixed;right:16px;bottom:24px;width:380px;max-height:60vh;display:flex;flex-direction:column;background:#16202b;color:#e6edf3;border:1px solid #2f3d4c;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.45);font-size:12px;z-index:2147483646}',
    '.panel.min{width:auto;max-height:none}',
    '.panel.float{position:static;width:100%;height:100vh;max-height:none;border:0;border-radius:0;box-shadow:none}',
    '.head{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#1f2b38;border-radius:8px 8px 0 0;cursor:pointer;user-select:none}',
    '.panel.min .head{border-radius:8px}',
    '.panel.float .head{border-radius:0}',
    '.title{font-weight:600;flex:1;white-space:nowrap}',
    '.sub{font-weight:400;color:#8fa3b8;margin-left:6px}',
    '.pill{min-width:22px;padding:1px 7px;border-radius:10px;text-align:center;font-weight:600}',
    '.p-canal{background:#e5534b;color:#fff}.p-pausa{background:#d29922;color:#111}.p-habilidade{background:#6e7bf2;color:#fff}.p-historico{background:#3d4b5c;color:#e6edf3}',
    '.zero{background:#2f3d4c;color:#8fa3b8}',
    '.hbtn{cursor:pointer;padding:2px 4px;font-size:14px;line-height:1;color:#c9d6e3;opacity:.85;border-radius:4px}',
    '.hbtn:hover{opacity:1;background:#2f3d4c}',
    '.hbtn.pulse{background:#1f6feb;color:#fff;opacity:1;animation:pulse 1.4s ease-in-out infinite}',
    '@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(31,111,235,.7)}50%{box-shadow:0 0 0 5px rgba(31,111,235,0)}}',
    '.banner{display:none;gap:8px;align-items:center;margin:6px 10px;padding:8px 10px;background:#13294b;border:1px solid #1f6feb;border-radius:6px;color:#c9d6e3}',
    '.banner.show{display:flex}',
    '.banner button{margin-left:auto;background:#1f6feb;color:#fff;border:0;border-radius:4px;padding:5px 10px;font-weight:600;cursor:pointer;white-space:nowrap}',
    '.body{overflow:auto;padding:4px 0 6px;flex:1}',
    '.panel.min .body{display:none}',
    '.sec-h{display:flex;align-items:center;gap:8px;padding:6px 10px;color:#c9d6e3;font-weight:600;cursor:pointer;user-select:none}',
    '.sec-h .arrow{width:10px;color:#8fa3b8}',
    '.sec-h .cnt{min-width:20px;padding:0 6px;border-radius:9px;text-align:center;font-size:11px}',
    '.row{display:flex;gap:8px;align-items:baseline;padding:4px 10px 4px 28px;cursor:pointer;border-left:3px solid transparent}',
    '.row:hover{background:#1f2b38}',
    '.row.seen{opacity:.45}',
    '.row .n{font-weight:600;white-space:nowrap}',
    '.row .d{flex:1;color:#c9d6e3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.row .t{color:#8fa3b8;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.r-canal{border-left-color:#e5534b}.r-pausa{border-left-color:#d29922}.r-habilidade{border-left-color:#6e7bf2}.r-historico{border-left-color:#8fa3b8}',
    '.empty{padding:2px 10px 6px 28px;color:#6b7d90}',
    '.status{padding:8px 10px;color:#8fa3b8}',
    '.foot{padding:4px 10px 6px;color:#6b7d90;font-size:11px;border-top:1px solid #2f3d4c}',
    '.toasts{position:fixed;right:16px;bottom:calc(24px + 60vh + 12px);display:flex;flex-direction:column;gap:6px;width:380px;z-index:2147483647}',
    '.panel.min ~ .toasts{bottom:72px}',
    '.panel.float ~ .toasts{left:8px;right:8px;bottom:8px;width:auto}',
    '.toast{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;background:#1f2b38;color:#e6edf3;border:1px solid #2f3d4c;border-left-width:4px;border-radius:6px;box-shadow:0 6px 16px rgba(0,0,0,.4);font-size:12px}',
    '.toast .x{margin-left:auto;cursor:pointer;color:#8fa3b8}',
    '.t-canal{border-left-color:#e5534b}.t-pausa{border-left-color:#d29922}.t-habilidade{border-left-color:#6e7bf2}.t-info{border-left-color:#8fa3b8}'
  ].join('\n');

  var SECTIONS = [
    { kind: 'canal', title: 'Em Listo com canal desligado', pill: true },
    { kind: 'pausa', title: 'Em pausa', pill: true },
    { kind: 'historico', title: 'Pausas encerradas hoje', pill: false },
    { kind: 'habilidade', title: 'Com habilidades inativas', pill: true }
  ];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function headButton(onClick) {
    var b = el('span', 'hbtn');
    b.addEventListener('click', function (ev) { ev.stopPropagation(); onClick(); });
    return b;
  }

  function buildUi() {
    host = document.createElement('div');
    host.id = 'vigia-five9-host';
    document.body.appendChild(host);
    shadow = host.attachShadow({ mode: 'open' });
    var style = el('style'); style.textContent = CSS; shadow.appendChild(style);

    els.panel = el('div', 'panel' + (mem.ui.min ? ' min' : ''));
    var head = el('div', 'head');
    els.title = el('span', 'title', 'Vigia Five9');
    els.title.appendChild(el('span', 'sub', 'fase 1 · só avisa'));
    head.appendChild(els.title);
    els.pills = {};
    SECTIONS.forEach(function (s) {
      if (!s.pill) return;
      var p = el('span', 'pill zero', '0'); p.title = s.title; els.pills[s.kind] = p; head.appendChild(p);
    });
    els.soundBtn = headButton(function () { mem.ui.mute = !mem.ui.mute; saveUi(); ensureAudio(); updateButtons(); if (!mem.ui.mute) { lastSoundAt = 0; chime(); } });
    els.floatBtn = headButton(function () { if (floatWin) closeFloat(); else openFloat(); });
    head.appendChild(els.soundBtn);
    head.appendChild(els.floatBtn);
    head.addEventListener('click', function () {
      mem.ui.min = !mem.ui.min; saveUi();
      els.panel.classList.toggle('min', !!mem.ui.min);
    });
    els.panel.appendChild(head);

    els.body = el('div', 'body');
    els.banner = el('div', 'banner');
    els.banner.appendChild(el('span', null, 'A janela flutuante foi fechada porque a página recarregou.'));
    var reopen = el('button', null, 'Reabrir janela');
    reopen.addEventListener('click', function (ev) { ev.stopPropagation(); openFloat(); });
    els.banner.appendChild(reopen);
    els.body.appendChild(els.banner);
    els.status = el('div', 'status', 'Aguardando os dados do Five9…');
    els.body.appendChild(els.status);
    els.lists = {};
    els.secHeads = {};
    SECTIONS.forEach(function (s) {
      var h = el('div', 'sec-h');
      var arrow = el('span', 'arrow');
      var cnt = el('span', 'cnt zero', '0');
      h.appendChild(arrow); h.appendChild(el('span', null, s.title)); h.appendChild(cnt);
      var list = el('div');
      h.addEventListener('click', function () {
        mem.ui['closed_' + s.kind] = !mem.ui['closed_' + s.kind]; saveUi(); applySection(s.kind);
      });
      els.secHeads[s.kind] = { head: h, arrow: arrow, cnt: cnt };
      els.lists[s.kind] = list;
      els.body.appendChild(h); els.body.appendChild(list);
      applySection(s.kind);
    });
    els.foot = el('div', 'foot', '');
    els.body.appendChild(els.foot);
    els.panel.appendChild(els.body);
    shadow.appendChild(els.panel);

    els.toasts = el('div', 'toasts');
    shadow.appendChild(els.toasts);
    updateButtons();
  }

  function supportsPip() {
    return ('documentPictureInPicture' in window) && loadJson('vigiaFive9.forcePopup', 0) !== 1;
  }

  function updateButtons() {
    els.soundBtn.textContent = mem.ui.mute ? '🔕' : '🔔';
    els.soundBtn.title = mem.ui.mute ? 'Som desligado — clique para ligar' : 'Som ligado (pausas) — clique para silenciar';
    els.floatBtn.textContent = floatWin ? '↩' : '⧉';
    els.floatBtn.title = floatWin ? 'Voltar o painel para a página'
      : (supportsPip() ? 'Abrir numa janela flutuante, sobre todas as janelas' : 'Abrir numa janela separada');
    var wantsReopen = !!mem.ui.floatWanted && !floatWin;
    els.floatBtn.classList.toggle('pulse', wantsReopen);
    els.banner.classList.toggle('show', wantsReopen);
  }

  function applySection(kind) {
    var closed = !!mem.ui['closed_' + kind];
    els.secHeads[kind].arrow.textContent = closed ? '▸' : '▾';
    els.lists[kind].style.display = closed ? 'none' : '';
  }

  function render(snap) {
    els.status.style.display = 'none';
    var now = Date.now();
    var rows = {
      canal: snap.channels.map(function (c) {
        return { key: 'c|' + c.id + '|' + c.key, name: c.name, detail: 'sem ' + c.missing.map(label).join(', ') + (c.onCall ? ' (em ligação)' : ''), time: fmtElapsed(now - c.since) };
      }),
      pausa: snap.pauses.slice().sort(function (a, b) { return a.since - b.since; }).map(function (p) {
        return {
          key: 'p|' + p.id + '|' + p.key, name: p.name, detail: reasonName(p.rid), time: fmtElapsed(now - p.since),
          tip: 'Em pausa desde ' + fmtClock(p.since) + (p.restartedAt ? ' (o Five9 reiniciou o contador às ' + fmtClock(p.restartedAt) + ')' : '')
        };
      }),
      historico: mem.history.slice(-CFG.historyShow).reverse().map(function (h) {
        return {
          key: 'h|' + h.id + '|' + h.start, name: h.name,
          detail: reasonName(h.rid) + ' → ' + nextLabel(h),
          time: fmtElapsed(h.end - h.start),
          tip: reasonName(h.rid) + ' das ' + fmtClock(h.start) + ' às ' + fmtClock(h.end) + ' (' + fmtElapsed(h.end - h.start) + ')'
        };
      }),
      habilidade: snap.skills.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) {
        return { key: 's|' + s.id + '|' + s.key, name: s.name, detail: s.skills.length + ' inativa(s): ' + s.skills.join(', '), tip: s.skills.join('\n') };
      })
    };
    SECTIONS.forEach(function (s) {
      var list = els.lists[s.kind];
      var items = rows[s.kind];
      var countClass = items.length ? 'p-' + s.kind : 'zero';
      if (els.pills[s.kind]) {
        els.pills[s.kind].textContent = String(items.length);
        els.pills[s.kind].className = 'pill ' + countClass;
      }
      var total = s.kind === 'historico' ? mem.history.length : items.length;
      els.secHeads[s.kind].cnt.textContent = String(total);
      els.secHeads[s.kind].cnt.className = 'cnt ' + (total ? 'p-' + s.kind : 'zero');
      list.textContent = '';
      if (!items.length) { list.appendChild(el('div', 'empty', 'Nenhum')); return; }
      items.forEach(function (it) {
        var r = el('div', 'row r-' + s.kind + (mem.seen[it.key] ? ' seen' : ''));
        r.appendChild(el('span', 'n', it.name));
        var d = el('span', 'd', it.detail); if (it.tip) d.title = it.tip; r.appendChild(d);
        if (it.time) r.appendChild(el('span', 't', it.time));
        r.addEventListener('click', function () {
          if (mem.seen[it.key]) delete mem.seen[it.key]; else mem.seen[it.key] = true;
          r.classList.toggle('seen', !!mem.seen[it.key]);
        });
        list.appendChild(r);
      });
    });
    els.foot.textContent = snap.loggedIn + ' técnicos logados · atualizado ' + new Date(snap.at).toLocaleTimeString() + ' · clique num técnico para marcar como visto';
  }

  function toast(kind, text) {
    if (!els.toasts) return;
    var t = el('div', 'toast t-' + kind);
    t.appendChild(el('span', null, text));
    var x = el('span', 'x', '✕');
    x.addEventListener('click', function () { t.remove(); });
    t.appendChild(x);
    els.toasts.appendChild(t);
    while (els.toasts.children.length > 6) els.toasts.firstChild.remove();
    setTimeout(function () { t.remove(); }, CFG.toastMs);
  }

  // ---------- janela própria (flutuante ou separada) ----------
  function openFloat() {
    ensureAudio();
    if (floatWin) { try { floatWin.focus(); } catch (e) { /* ignore */ } return; }
    var size = { width: mem.ui.floatW || CFG.floatSize.width, height: mem.ui.floatH || CFG.floatSize.height };
    if (supportsPip()) {
      window.documentPictureInPicture.requestWindow(size).then(function (w) { attachFloat(w, true); })
        .catch(function (e) { toast('info', 'Não foi possível abrir a janela flutuante: ' + (e && e.message ? e.message : e)); });
      return;
    }
    var w = window.open('', FLOAT_NAME, 'popup=yes,width=' + size.width + ',height=' + size.height);
    if (!w) { toast('info', 'O navegador bloqueou a janela. Permita pop-ups para o site do Five9 e tente de novo.'); return; }
    w.document.open();
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Vigia Five9</title></head><body></body></html>');
    w.document.close();
    attachFloat(w, false);
  }

  function attachFloat(w, isPip) {
    floatWin = w; floatIsPip = isPip;
    var d = w.document;
    d.title = 'Vigia Five9';
    var st = d.createElement('style');
    st.textContent = 'html,body{margin:0;height:100%;background:#16202b;overflow:hidden}';
    d.head.appendChild(st);
    host.style.cssText = 'display:block;height:100%';
    d.body.appendChild(host);
    els.panel.classList.add('float');
    d.addEventListener('pointerdown', ensureAudio, true);
    w.addEventListener('pagehide', onFloatClosed);
    if (!isPip) closeWatch = setInterval(function () { if (w.closed) onFloatClosed(); }, 1000);
    mem.ui.floatWanted = true; saveUi();
    debounceT = null;
    startTimer();
    updateButtons();
    safeTick();
  }

  function closeFloat() {
    var w = floatWin;
    onFloatClosed();
    try { w.close(); } catch (e) { /* ignore */ }
  }

  function onFloatClosed() {
    if (!floatWin) return;
    var w = floatWin;
    floatWin = null;
    if (closeWatch) { clearInterval(closeWatch); closeWatch = null; }
    try { if (!w.closed) { mem.ui.floatW = w.innerWidth; mem.ui.floatH = w.innerHeight; } } catch (e) { /* ignore */ }
    if (!mem.unloading) mem.ui.floatWanted = false;   // fechada pelo coordenador: não pedir para reabrir
    saveUi();
    if (mem.unloading) return;
    els.panel.classList.remove('float');
    host.style.cssText = '';
    document.body.appendChild(host);
    debounceT = null;
    startTimer();
    updateButtons();
    safeTick();
  }

  function onPageLeaving() {
    mem.unloading = true;
    setTimeout(function () { mem.unloading = false; }, 3000);   // se a saída for cancelada
    if (floatWin && !floatIsPip) {
      try { floatWin.document.body.textContent = 'A página do Five9 foi recarregada. Use "Reabrir janela" no painel do Vigia.'; floatWin.document.body.style.cssText = 'margin:0;padding:16px;background:#16202b;color:#c9d6e3;font:13px Segoe UI,Arial'; } catch (e) { /* ignore */ }
    }
  }

  // ---------- ciclo ----------
  // Com a janela própria aberta, os relógios rodam nela: ela fica visível e o navegador não a reduz em segundo plano.
  function activeWin() { return floatWin || window; }

  function startTimer() {
    stopTimer();
    timerWin = activeWin();
    timer = timerWin.setInterval(safeTick, CFG.pollMs);
  }

  function stopTimer() {
    if (timer && timerWin) { try { timerWin.clearInterval(timer); } catch (e) { /* janela já fechada */ } }
    timer = null; timerWin = null;
  }

  function scheduleTick() {
    if (debounceT) return;
    debounceT = activeWin().setTimeout(function () { debounceT = null; safeTick(); }, 400);
  }

  function tick() {
    var f = five9();
    if (!f) return;
    if (subscribed !== f.agentState && typeof f.agentState.on === 'function') {
      if (subscribed && typeof subscribed.off === 'function') subscribed.off('change', scheduleTick);
      f.agentState.on('change', scheduleTick);
      subscribed = f.agentState;
    }
    loadReasonNames(f.C);
    ensureHistory(f.C);
    var snap = readSnapshot(f);
    raiseEvents(snap);
    render(snap);
  }

  function safeTick() {
    try { tick(); } catch (e) { console.warn('[Vigia Five9]', e); }
  }

  function stop() {
    stopTimer();
    if (closeWatch) { clearInterval(closeWatch); closeWatch = null; }
    if (subscribed && typeof subscribed.off === 'function') subscribed.off('change', scheduleTick);
    if (floatWin) { var w = floatWin; floatWin = null; try { w.close(); } catch (e) { /* ignore */ } }
    if (host) host.remove();
    document.removeEventListener('pointerdown', ensureAudio, true);
    window.removeEventListener('beforeunload', onPageLeaving);
    window.removeEventListener('pagehide', onPageLeaving);
    delete window.__vigiaFive9;
  }

  function status() {
    return { version: VERSION, audio: audioCtx ? audioCtx.state : 'none', mute: !!mem.ui.mute, float: floatWin ? (floatIsPip ? 'flutuante' : 'separada') : null, floatWanted: !!mem.ui.floatWanted, baseline: mem.baseline, history: mem.history.length };
  }

  function start() {
    if (!document.body) { setTimeout(start, 500); return; }
    buildUi();
    document.addEventListener('pointerdown', ensureAudio, true);
    window.addEventListener('beforeunload', onPageLeaving);
    window.addEventListener('pagehide', onPageLeaving);
    ensureAudio();
    startTimer();
    safeTick();
  }

  window.__vigiaFive9 = { version: VERSION, phase: 1, stop: stop, status: status };
  start();
})();
