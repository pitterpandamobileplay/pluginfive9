/*
 * Vigía Five9. Interfaz siempre en español.
 * Roda dentro da página "Supervisor de Escritorio Plus", na sessão do coordenador logado, e avisa:
 *   1. técnicos em Listo com algum canal desligado;
 *   2. técnicos que entram, trocam ou saem de pausa (com som, animação e o tempo de cada pausa),
 *      e pausas que passam do limite de tempo do seu tipo;
 *   3. filas com chamadas esperando e nenhum técnico livre com essa habilidade;
 *   4. técnicos logados com habilidades inativas;
 *   5. acordos configurados (config.js): chamadas de entrada das campanhas do acordo e os correios de voz
 *      delas, com aviso antes do prazo de retorno, e o histórico de cada dia.
 * Também gera o informe do dia (CSV para o Excel): pausas, correios de voz, chamadas por dia e mudanças feitas
 * pelo painel.
 * O painel pode ser minimizado e destacado numa janela própria:
 *   - Chrome, Edge, Opera, Brave: janela flutuante que fica sobre todas as janelas (Document Picture-in-Picture);
 *   - outros navegadores (ex.: Firefox): janela comum separada (pop-up).
 * Sozinho, o Vigía não altera nada no Five9. Chamadas de rede próprias de leitura: motivos de pausa, campanhas e
 * habilidades (GET) e, só com acordos configurados, a lista de correios de voz das filas: o Five9 exige criar
 * uma "vista" de consulta (POST), que é apagada logo depois (DELETE).
 * Só quando o coordenador clica num botão da ficha de um técnico (clique no técnico em qualquer lista):
 *   - conectar os canais que faltam a quem está em Listo (PUT …/agents/{id}/presence, como "Cambiar de estado");
 *   - ativar habilidades inativas (PUT …/agents/{id}/active_skills, como "Ver/Editar habilidades").
 * Nunca muda pausas nem desativa habilidades. Cada mudança fica registrada no dia.
 * Fase 2 (só com religarCanales: true no config.js): apenas simulação, mostra a quem o Vigía religaria os
 * canais, sem enviar nada. O modo automático foi retirado na 0.10.0.
 */
(function () {
  'use strict';
  var VERSION = '0.10.0';
  if (window.__vigiaFive9) {
    if (window.__vigiaFive9.version === VERSION) return;
    if (typeof window.__vigiaFive9.stop === 'function') window.__vigiaFive9.stop();
  }

  // Configuração do pacote distribuído (config.js, carregado antes deste arquivo). No GitHub fica vazia.
  var CONF = window.__vigiaFive9Config || {};
  var FEEDBACK_EMAIL = String(CONF.feedbackEmail || '').trim();
  if (!/^[^@\s?&]+@[^@\s?&]+\.[^@\s?&]+$/.test(FEEDBACK_EMAIL)) FEEDBACK_EMAIL = '';
  // Acordos acompanhados: { nombre, campanas: texto (ou lista) contido no nome das campanhas, avisoMin, limiteMin }.
  // O nome do cliente fica só na configuração do pacote, nunca no código.
  var ACUERDOS = (Array.isArray(CONF.acuerdos) ? CONF.acuerdos : []).map(function (a) {
    var pats = [].concat((a && a.campanas) || []).map(function (s) { return norm(String(s).trim()); }).filter(Boolean);
    if (!pats.length) return null;
    var aviso = +a.avisoMin > 0 ? +a.avisoMin : 8, limite = +a.limiteMin > 0 ? +a.limiteMin : 10;
    // colas (opcional): texto do nome das filas onde caem os correios de voz do acordo; lidas ao abrir o painel
    var colas = [].concat(a.colas || []).map(function (s) { return norm(String(s).trim()); }).filter(Boolean);
    return { nombre: String(a.nombre || a.campanas).trim(), pats: pats, colas: colas, avisoMin: Math.min(aviso, limite), limiteMin: limite, campaigns: [], campaignIds: {} };
  }).filter(Boolean);
  var ACUERDOS_KEY = ACUERDOS.map(function (a) { return a.pats.join('+'); }).join('|');

  // Limite de tempo por tipo de pausa, em minutos, pelo texto contido no nome da pausa (em espanhol ou como
  // está no Five9). limitesPausa no config.js troca ou acrescenta limites ({ "WC": 10, "Reunión": 60 });
  // 0 tira o limite daquele tipo.
  var PAUSE_LIMITS = (function () {
    var lim = {}, lab = {};
    var add = function (k, v) { var n = norm(String(k).trim()); if (n) { lim[n] = Math.max(0, +v || 0); lab[n] = String(k).trim(); } };
    [['WC', 10], ['Baño', 10], ['Descanso', 15], ['Pausa activa', 10], ['Comida', 60]].forEach(function (d) { add(d[0], d[1]); });
    var c = CONF.limitesPausa;
    if (c && typeof c === 'object' && !Array.isArray(c)) Object.keys(c).forEach(function (k) { add(k, c[k]); });
    // o texto mais longo primeiro: "pausa activa" antes de um "pausa" genérico
    return Object.keys(lim).sort(function (a, b) { return b.length - a.length; }).map(function (k) { return { pat: k, label: lab[k], min: lim[k] }; });
  })();

  // Fase 2: simulação de religar canais. Só existe com religarCanales: true no pacote; mesmo assim começa
  // desligada, e cada coordenador escolhe no painel: Apagado ou Simulación (só mostra o que faria).
  // O modo automático foi retirado: hoje só o coordenador muda canais, pela ficha do técnico.
  var RELIGAR = CONF.religarCanales === true;

  var CFG = {
    pollMs: 3000,              // intervalo de leitura do estado em memória
    channelGraceMs: 15000,     // tempo em Listo com canal desligado antes de avisar
    toastMs: 15000,            // duração de cada aviso
    soundGapMs: 1500,          // intervalo mínimo entre dois sons
    reasonRefreshMs: 30 * 60 * 1000,
    historyMax: 1000,
    historyShow: 150,
    floatSize: { width: 420, height: 560 },
    burstMs: 2600,             // duração de cada animação grande
    burstQueueMax: 4,          // animações em espera (as mais antigas são descartadas)
    tickerMs: 8000,            // tempo do aviso na barra quando minimizado
    monitoredChannels: ['CALL', 'VOICE_MAIL', 'CHAT', 'EMAIL'],
    catalogRefreshMs: 30 * 60 * 1000,   // recarga da lista de campanhas e habilidades (acordos)
    vmPollMs: 30000,           // releitura das filas com correio de voz esperando
    vmMinGapMs: 10000,         // intervalo mínimo entre leituras quando os contadores mudam
    vmViewLimit: 100,          // correios de voz mais recentes lidos por fila
    vmWarnColorMin: 5,         // a partir daqui o tempo de espera fica amarelo
    dayHistoryDays: 90,        // dias guardados no histórico de chamadas e correios de voz dos acordos
    queueGraceMs: 30000,       // fila com chamada esperando e sem técnico livre: tempo antes de avisar
    relWindowMs: 30 * 60 * 1000,   // simulação: não repete a mesma queda dentro deste tempo (ex.: depois de F5)
    relLogMax: 500             // mudanças e simulações guardadas por dia
  };
  var CH_LABEL = { CALL: 'Voz', VOICE_MAIL: 'Correo de voz', CHAT: 'Chat', EMAIL: 'Correo electrónico' };
  var OFFLINE_STATES = ['LOGGED_OUT', 'UNDEFINED'];
  var LS_UI = 'vigiaFive9.ui.v1';
  var LS_HIST = 'vigiaFive9.hist.';
  var LS_DIAS = 'vigiaFive9.dias.';       // totais de cada dia dos acordos (sem telefones)
  var LS_VMQ = 'vigiaFive9.vmColas.';     // filas onde já caíram correios de voz de cada acordo (só os ids)
  var LS_REL = 'vigiaFive9.religados.';   // mudanças feitas pelo painel no dia (e simulações da fase 2)
  var OVER_GROUP = 'Sobre el límite';
  var FLOAT_NAME = 'vigiaFive9';

  // Emoji, animação, frase e "confete" por motivo de pausa (comparação pelo nome do motivo).
  var PAUSE_STYLES = [
    { re: /\bwc\b|ba[ñn]o|aseo|toilet/i, emoji: '💩', anim: 'bounce', msg: '¡Al baño!', parts: ['💩', '💨', '🧻'], sound: 'plop' },
    { re: /meal|comida|almuerzo|lunch|cena|desayuno/i, emoji: '🍔', anim: 'wiggle', msg: '¡A comer!', parts: ['🍔', '🍟', '🥤'] },
    { re: /break|descanso|caf[eé]/i, emoji: '☕', anim: 'float', msg: 'Un cafecito', parts: ['☕', '🍪'] },
    { re: /pausa activa/i, emoji: '🧘', anim: 'float', msg: 'Pausa activa', parts: ['🧘', '✨'] },
    { re: /reuni[oó]n|meeting/i, emoji: '👥', anim: 'pulse', msg: 'De reunión', parts: ['💬', '📋'] },
    { re: /cita/i, emoji: '📅', anim: 'wiggle', msg: 'Cita programada', parts: ['📅', '⏰'] },
    { re: /evidencia/i, emoji: '🔍', anim: 'wiggle', msg: 'Buscando evidencias', parts: ['🔍', '📂', '🧾'] },
    { re: /supervisi[oó]n/i, emoji: '🕵️', anim: 'float', msg: 'En supervisión', parts: ['🕵️', '👀'] },
    { re: /sistema/i, emoji: '💻', anim: 'shake', msg: 'Problemas de sistemas', parts: ['💻', '⚙️', '🔧'] },
    { re: /ticket/i, emoji: '🎫', anim: 'wiggle', msg: 'Revisando tickets', parts: ['🎫', '📝'] },
    { re: /buz[oó]n/i, emoji: '📬', anim: 'wiggle', msg: 'Gestionando buzones', parts: ['📬', '✉️'] },
    { re: /training|formaci[oó]n/i, emoji: '🎓', anim: 'bounce', msg: 'En formación', parts: ['🎓', '📚'] },
    { re: /interacciones/i, emoji: '✅', anim: 'pulse', msg: 'Interacciones completas', parts: ['✅'] },
    { re: /follow|seguimiento/i, emoji: '📞', anim: 'wiggle', msg: 'Seguimiento', parts: ['📞'] },
    { re: /e-?mail|correo/i, emoji: '📧', anim: 'wiggle', msg: 'Correo', parts: ['📧'] },
    { re: /fax/i, emoji: '📠', anim: 'shake', msg: 'Fax', parts: ['📠'] },
    { re: /split|partido/i, emoji: '✂️', anim: 'wiggle', msg: 'Turno partido', parts: ['✂️', '⏰'] },
    { re: /shift|turno/i, emoji: '🏁', anim: 'wiggle', msg: 'Fin de turno', parts: ['🏁', '👋'] }
  ];
  var DEFAULT_PAUSE_STYLE = { emoji: '⏸️', anim: 'pulse', msg: null, parts: ['⏸️'] };

  // Motivos que o Five9 traz em inglês (padrões do sistema): mostrados em espanhol. O nome original
  // continua na dica da linha, para conferir com a grade do Five9.
  var REASON_ES = {
    'not ready': 'No listo', 'break': 'Descanso', 'meal': 'Comida', 'training': 'Formación',
    'follow-up work': 'Trabajo de seguimiento', 'email': 'Correo electrónico', 'end shift': 'Fin de turno',
    'split shift': 'Turno partido', 'logout': 'Desconexión', 'system': 'Sistema', 'forced': 'Forzado',
    'task completion': 'Tarea completada', 'text': 'Texto'
  };

  var mem = {
    baseline: false,
    reasonNames: {},        // id -> nome em espanhol
    reasonOrig: {},         // id -> nome como está no Five9
    reasonsReady: false,
    reasonsLoadedAt: 0,
    channelFirstSeen: {},   // agentId -> { key, at }
    channelAlerted: {},     // agentId -> key já avisada
    skillKey: {},           // agentId -> ids inativos ordenados
    pauseOrigin: {},        // agentId -> { rid, start } início real da pausa atual
    freeSince: {},          // agentId -> desde quando está em Listo, livre e com todos os canais
    lastBusyAt: {},         // agentId -> última leitura em que estava atendendo algo
    query: '',              // texto da busca (só nesta aba, não é guardado)
    expanded: {},           // agentId -> resultado da busca com todas as habilidades abertas
    lastSnap: null,         // última leitura, para a busca responder sem esperar o próximo ciclo
    errors: [],             // últimos erros do ciclo (só a mensagem), para o relato de falha
    fbType: null,           // tipo do relato em edição: 'fallo' ou 'sugerencia'
    fbDone: false,          // relato já enviado ou copiado: limpa o texto ao fechar
    prev: {},               // agentId -> situação na leitura anterior
    seen: {},               // chave de linha -> marcado como visto pelo coordenador
    history: [],            // pausas encerradas hoje
    historyKey: null,
    catalog: { campaigns: [], skills: {}, loadedAt: 0, loading: false, ready: false, error: null },
    acuerdos: [],           // última leitura das chamadas de cada acordo
    tz: null,               // fuso do Five9 (filtro de estatísticas), para o "hoje" dos acordos
    vm: {                   // correios de voz dos acordos, só de hoje
      items: {},            // id -> { ac, number, created, state, userId, skillId, sawOpen, doneAt, warnAviso, warnLimit }
      watch: [], watchKey: null,   // filas onde já apareceu correio de voz de um acordo hoje (só os ids)
      sig: null, lastPollAt: 0, lastOkAt: 0, polling: false, firstPoll: true, baseline: false, error: null,
      learned: [], learnedKey: null,   // filas aprendidas (de qualquer dia), lidas sempre ao abrir
      scan: null                       // busca das filas do acordo: { running, done, total, found, at }
    },
    dias: {}, diasKey: null, diasSig: null,   // histórico por dia dos acordos
    pauseOverAlerted: {},   // agentId -> pausa (key) que já avisou por passar do limite
    queues: [],             // filas com chamadas esperando e sem técnico livre (última leitura)
    queueSince: {},         // skillId -> desde quando está assim
    queueAlerted: {},       // skillId -> episódio já avisado
    rel: { log: [], key: null, simKey: {} },   // registro do dia: mudanças pela ficha e simulações
    ag: { id: null, rowKey: null, pending: null, msg: null, err: false, confirmAll: false, sig: null },   // ficha do técnico aberta
    demoAgent: null,        // técnico de demonstração da ficha (demo('ficha'))
    unloading: false,
    ui: loadJson(LS_UI, {})
  };

  var floatWin = null, floatIsPip = false, closeWatch = null;
  var timer = null, timerWin = null, debounceT = null;
  var subscribed = null;
  var audioCtx = null, lastSoundAt = 0;
  var burstQueue = [], burstBusy = false, burstT = null, tickerT = null;
  var host, shadow, els = {};
  var stopped = false;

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
  function fmtClock(ts) { return new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function pauseStyle(reason) {
    for (var i = 0; i < PAUSE_STYLES.length; i++) { if (PAUSE_STYLES[i].re.test(reason || '')) return PAUSE_STYLES[i]; }
    return DEFAULT_PAUSE_STYLE;
  }
  // Limite da pausa em minutos (0 = sem limite), pelo nome em espanhol ou pelo nome original do Five9.
  function pauseLimit(rid) {
    var es = norm(reasonName(rid)), orig = norm(mem.reasonOrig[rid] || '');
    for (var i = 0; i < PAUSE_LIMITS.length; i++) {
      var p = PAUSE_LIMITS[i];
      if (es.indexOf(p.pat) >= 0 || (orig && orig.indexOf(p.pat) >= 0)) return p.min;
    }
    return 0;
  }
  function fmtDate(ts) { return new Date(ts).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fmtTime(ts) { return new Date(ts).toLocaleTimeString('es-ES'); }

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
        (list || []).forEach(function (rc) {
          var name = String(rc.name || '').trim();
          mem.reasonOrig[String(rc.id)] = name;
          mem.reasonNames[String(rc.id)] = REASON_ES[name.toLowerCase()] || name;
        });
        mem.reasonsReady = true;
      })
      .catch(function () { mem.reasonsLoadedAt = 0; mem.reasonsReady = true; });
  }

  function reasonName(id) {
    if (!id || id === '0') return 'No listo';
    return mem.reasonNames[id] || ('Motivo ' + id);
  }

  function reasonOrigNote(id) {
    var orig = mem.reasonOrig[id];
    return orig && orig !== reasonName(id) ? ' · en Five9: "' + orig + '"' : '';
  }

  function agentName(a, id) { return String((a && (a.userName || a.fullName)) || id).split('@')[0]; }

  // Interações em andamento. Atendendo chat ou e-mail o técnico continua READY para o Five9,
  // por isso "livre" depende destes contadores e não só do estado.
  function interactions(v) {
    var ca = v.channelAvailability || {};
    var cur = function (k) { return (ca[k] && ca[k].current) || 0; };
    var n = {
      calls: cur('Voice'), voicemails: cur('Voicemail'),
      chats: Math.max(v.currentChatsCount || 0, cur('Chat')),
      emails: Math.max(v.currentEmailsCount || 0, cur('Email')),
      cases: v.currentCasesCount || 0, parked: v.parkedCallsCount || 0
    };
    n.total = Math.max(cur('Total'), n.calls + n.voicemails + n.chats + n.emails) + n.cases + n.parked;
    return n;
  }

  function interactionsText(n) {
    var parts = [];
    function add(k, one, many) { if (n[k]) parts.push(n[k] + ' ' + (n[k] === 1 ? one : many)); }
    add('calls', 'llamada', 'llamadas'); add('chats', 'chat', 'chats'); add('emails', 'correo', 'correos');
    add('voicemails', 'buzón de voz', 'buzones de voz'); add('cases', 'caso', 'casos'); add('parked', 'llamada aparcada', 'llamadas aparcadas');
    return parts.join(', ') || 'una interacción';
  }

  function readSnapshot(f) {
    var cfgById = {};
    f.S.Agents().toJSON().forEach(function (a) { cfgById[String(a.id)] = a; });
    var values = f.agentState.get('values') || [];
    var now = Date.now();
    var snap = { channels: [], pauses: [], skills: [], free: [], busy: 0, status: {}, vals: {}, cfg: cfgById, loggedIn: 0, at: now };

    values.forEach(function (v) {
      var id = String(v.id);
      var a = cfgById[id] || {};
      var name = agentName(a, id);
      snap.vals[id] = v;

      if (!v.state || OFFLINE_STATES.indexOf(v.state) >= 0) {
        delete mem.channelFirstSeen[id]; delete mem.channelAlerted[id]; delete mem.skillKey[id]; delete mem.pauseOrigin[id];
        delete mem.freeSince[id]; delete mem.lastBusyAt[id];
        snap.status[id] = { kind: 'off', name: name, at: v.loggedOutStateSince || v.stateSince || now };
        return;
      }
      snap.loggedIn++;
      var pres = v.presence || {};
      var cur = pres.currentState || {};
      var ready = (cur.readyChannels || []).map(String);
      var inter = interactions(v);
      var busy = v.state === 'ON_CALL' || v.state === 'ACW' || inter.total > 0;
      if (busy) { snap.busy++; mem.lastBusyAt[id] = now; }

      if (ready.length) {
        delete mem.pauseOrigin[id];
        snap.status[id] = { kind: 'ready', name: name, at: pres.changeTimestamp || now, ready: ready };
        var available = (a.availableChannels || []).filter(function (ch) { return CFG.monitoredChannels.indexOf(ch) >= 0; });
        var missing = available.filter(function (ch) { return ready.indexOf(ch) < 0; });
        snap.status[id].missing = missing;
        snap.status[id].busy = busy;
        // Listo, sem nenhuma interação e com todos os canais: está livre desde a última dessas mudanças.
        // Não exige state READY: técnico só de Chat fica NOT_READY (estado de voz) mesmo em "Listo (Texto)".
        if (!busy && !missing.length) {
          var fs = mem.freeSince[id];
          if (!fs) {
            fs = Math.max(v.readyStateSince || 0, pres.changeTimestamp || 0, mem.lastBusyAt[id] || 0) || now;
            fs = mem.freeSince[id] = Math.min(fs, now);
          }
          snap.free.push({ id: id, name: name, since: fs, channels: available.length ? available : ready });
        } else {
          delete mem.freeSince[id];
        }
        if (missing.length) {
          var key = missing.slice().sort().join(',');
          var first = mem.channelFirstSeen[id];
          if (!first || first.key !== key) {
            // momento real da última mudança de canais, segundo o Five9; sem ele, quando o Vigía percebeu
            first = mem.channelFirstSeen[id] = { key: key, at: Math.min(pres.changeTimestamp || now, now) };
          }
          if (now - first.at >= CFG.channelGraceMs) {
            snap.channels.push({ id: id, name: name, missing: missing, since: first.at, key: key, onCall: v.state === 'ON_CALL' || v.state === 'ACW' });
          }
        } else {
          delete mem.channelFirstSeen[id]; delete mem.channelAlerted[id];
        }
      } else {
        delete mem.channelFirstSeen[id]; delete mem.channelAlerted[id]; delete mem.freeSince[id];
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

  // ---------- filas com chamadas esperando e nenhum técnico livre para ligações ----------
  // Só filas que a equipe deste coordenador atende: algum técnico conectado com a habilidade ativa.
  // "Livre para ligações": em Listo com o canal Voz, sem ligação nem outra interação em andamento.
  function checkQueues(f, snap) {
    var now = snap.at, by = {}, out = [];
    Object.keys(snap.status).forEach(function (id) {
      var st = snap.status[id];
      if (st.kind === 'off') return;
      ((snap.cfg[id] || {}).skills || []).forEach(function (s) {
        if (!s || s.active === false) return;
        var k = String(s.id), b = by[k] || (by[k] = { name: s.name || k, logged: 0, free: 0, pause: 0, busy: 0, noVoice: 0 });
        b.logged++;
        if (st.kind === 'pause') b.pause++;
        else if (st.busy) b.busy++;
        else if ((st.ready || []).indexOf('CALL') < 0) b.noVoice++;
        else b.free++;
      });
    });
    statValues(f, 'ACD_STATUS').forEach(function (v) {
      var sid = String(v.id), b = by[sid], calls = +v.callsInQueue || 0;
      if (!b || !calls || b.free) { delete mem.queueSince[sid]; delete mem.queueAlerted[sid]; return; }
      var since = mem.queueSince[sid] || (mem.queueSince[sid] = now);
      if (now - since < CFG.queueGraceMs) return;
      var q = { id: sid, name: mem.catalog.skills[sid] || b.name, calls: calls, callbacks: +v.callbacksInQueue || 0, since: since, b: b };
      out.push(q);
      if (mem.queueAlerted[sid] === since || !mem.baseline) return;
      mem.queueAlerted[sid] = since;
      toast('cola', '📞 ' + q.name + ': ' + calls + (calls === 1 ? ' llamada esperando' : ' llamadas esperando') + ' y ningún técnico libre (' + queueTeam(b) + ')');
      burst('📞', q.name + ' · ' + calls + ' en espera', ['📞', '⏳']);
      ticker('📞 ' + q.name + ' · ' + calls + ' en espera');
      playSound('queue');
    });
    mem.queues = out.sort(function (a, b) { return a.since - b.since; });
  }

  function queueTeam(b) {
    var parts = [];
    if (b.busy) parts.push(b.busy + ' atendiendo');
    if (b.pause) parts.push(b.pause + ' en pausa');
    if (b.noVoice) parts.push(b.noVoice + ' sin el canal Voz');
    return b.logged + (b.logged === 1 ? ' conectado con la habilidad' : ' conectados con la habilidad') + (parts.length ? ': ' + parts.join(', ') : '');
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

  // ---------- pausas acima do limite do seu tipo ----------
  // Avisa uma vez por pausa, quando ela passa do limite. Pausas que já passavam do limite quando o
  // painel abriu ficam vermelhas na lista, sem aviso.
  function checkPauseLimits(snap) {
    var now = snap.at;
    snap.pauses.forEach(function (p) {
      var lim = pauseLimit(p.rid);
      p.limit = lim;
      p.over = !!lim && now - p.since >= lim * 60000;
      if (!p.over || mem.pauseOverAlerted[p.id] === p.key) return;
      mem.pauseOverAlerted[p.id] = p.key;
      if (!mem.baseline) return;
      var reason = reasonName(p.rid), st = pauseStyle(reason), mins = Math.floor((now - p.since) / 60000);
      toast('pausalarga', '⏱️ ' + p.name + ' lleva ' + mins + ' min en ' + reason + ' (límite: ' + lim + ' min)');
      burst('⏱️', p.name + ' · ' + mins + ' min en ' + reason, ['⏱️', st.emoji]);
      ticker('⏱️ ' + p.name + ' · ' + mins + ' min en ' + reason);
      playSound('long');
    });
  }

  // ---------- acordos: chamadas de entrada e correios de voz das campanhas configuradas ----------
  var RANGE_ES = { ROLLING_HOUR: 'última hora', CURRENT_DAY: 'hoy', CURRENT_SHIFT: 'turno actual', CURRENT_WEEK: 'esta semana', CURRENT_MONTH: 'este mes', LIFETIME: 'desde siempre' };
  var VM_STATE_ES = { QUEUED: 'En cola', ACCEPTED: 'Aceptado', PROCESSED: 'Procesado', DELETED: 'Borrado', MOVED: 'Fuera de la cola' };
  var VM_OPEN = { QUEUED: true, ACCEPTED: true };
  var LS_VM = 'vigiaFive9.vm.';

  function statValues(f, type) {
    var m = f.S.Stats().get(type);
    var v = m && m.get('values');
    var a = v && v.toJSON ? v.toJSON() : v;
    return Array.isArray(a) ? a : (a ? Object.keys(a).map(function (k) { return a[k]; }) : []);
  }

  // Meia-noite no fuso do Five9 (o mesmo do "Día" das estatísticas); sem ele, no fuso do computador.
  function dayStart() {
    var now = new Date();
    if (mem.tz) {
      try {
        var p = {};
        new Intl.DateTimeFormat('en-US', { timeZone: mem.tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
          .formatToParts(now).forEach(function (x) { p[x.type] = +x.value; });
        return now.getTime() - (((p.hour % 24) * 3600 + p.minute * 60 + p.second) * 1000 + now.getMilliseconds());
      } catch (e) { /* fuso desconhecido */ }
    }
    now.setHours(0, 0, 0, 0);
    return now.getTime();
  }
  function fmtMin(ms) { var m = Math.round(ms / 60000); return m < 1 ? 'menos de 1 min' : m + ' min'; }
  function fmtPhone(n) {
    var raw = String(n || '').trim(), d = raw.replace(/\D/g, ''), pre = '';
    if (d.length === 11 && d.indexOf('34') === 0) { pre = '+34 '; d = d.slice(2); }
    return d.length === 9 ? pre + d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6) : (raw || 'número oculto');
  }
  function skillName(id) { return id === 'demo' ? 'cola de demostración' : (mem.catalog.skills[id] || 'cola ' + id); }
  function vmWho(it) {
    var cfg = mem.lastSnap && mem.lastSnap.cfg;
    return it.userId && cfg && cfg[it.userId] ? agentName(cfg[it.userId], it.userId) : null;
  }

  // Campanhas e habilidades do domínio (GET). As campanhas de cada acordo são as que têm o texto
  // configurado no nome, sem diferenciar maiúsculas nem acentos.
  function loadCatalog(C) {
    var cat = mem.catalog;
    if (cat.loading || Date.now() - cat.loadedAt < CFG.catalogRefreshMs) return;
    cat.loading = true;
    var get = function (what) {
      return fetch('/supsvcs/rs/svc/orgs/' + C.TenantId + '/' + what, { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(what + ' HTTP ' + r.status); return r.json(); });
    };
    Promise.all([get('campaigns'), get('skills')]).then(function (res) {
      var skills = {};
      (res[1] || []).forEach(function (s) { skills[String(s.id)] = String(s.name || s.id); });
      cat.skills = skills;
      cat.fixedSkills = Object.keys(skills).filter(function (id) {
        var n = norm(skills[id]);
        return ACUERDOS.some(function (ac) { return ac.colas.some(function (p) { return n.indexOf(p) >= 0; }); });
      });
      ACUERDOS.forEach(function (ac) {
        ac.campaigns = (res[0] || []).filter(function (c) {
          var n = norm(c.name);
          return ac.pats.some(function (p) { return n.indexOf(p) >= 0; });
        }).map(function (c) { return { id: String(c.id), name: String(c.name), type: String(c.type || '') }; });
        ac.campaignIds = {};
        ac.campaigns.forEach(function (c) { ac.campaignIds[c.id] = true; });
      });
      cat.loadedAt = Date.now(); cat.ready = true; cat.error = null;
    }).catch(function (e) {
      cat.error = String((e && e.message) || e);
      cat.loadedAt = Date.now() - CFG.catalogRefreshMs + 60000;   // tenta de novo em 1 minuto
    }).then(function () { cat.loading = false; });
  }

  function acuerdoOfCampaign(cid) {
    for (var i = 0; i < ACUERDOS.length; i++) { if (ACUERDOS[i].campaignIds[String(cid)]) return i; }
    return -1;
  }

  // Chamadas de entrada: estatísticas em tempo real das campanhas INBOUND do acordo. O período é o
  // "Intervalo de tiempo" escolhido pelo coordenador nos filtros do Five9 (Hora, Día, Turno…).
  function readAcuerdos(f) {
    var range = '';
    try {
      var fs = f.S.StatsFilterSettings();
      range = String(fs.get('range') || '');
      mem.tz = fs.get('timeZoneID') || mem.tz;
    } catch (e) { /* sem filtro */ }
    var stats = {};
    statValues(f, 'INBOUND_CAMPAIGN_STATISTICS').forEach(function (v) { stats[String(v.id)] = v; });
    return ACUERDOS.map(function (ac) {
      var c = { n: 0, total: 0, handled: 0, abandoned: 0, connected: 0, ivr: 0, names: [] };
      ac.campaigns.forEach(function (cp) {
        if (cp.type !== 'INBOUND') return;
        c.n++; c.names.push(cp.name);
        var v = stats[cp.id];
        if (!v) return;
        c.total += +v.totalCallsCount || 0;
        c.handled += +v.handledCallsCount || 0;
        c.abandoned += +v.abandonedCallsCount || 0;
        c.connected += +v.connectedCallsCount || 0;
        c.ivr += (+v.finishedInIVRSuccessCallsCount || 0) + (+v.finishedInIVRErrorCallsCount || 0);
      });
      return { ac: ac, range: range, calls: c };
    });
  }

  // Requisição com os mesmos cabeçalhos que a página usa (dataAdapter do Five9).
  function apiAjax(type, url, data) {
    var defs = window.require && window.require.s && window.require.s.contexts._.defined;
    var api = defs && defs.dataAdapter && defs.dataAdapter.API;
    var jq = window.jQuery || window.$;
    if (!api || !jq || !window.Five9 || !window.Five9.Properties) return Promise.reject(new Error('sin acceso a la API de la página'));
    var o = { type: type, url: url, cache: false };
    if (data) { o.dataType = 'json'; o.contentType = 'application/json; charset=utf-8'; o.data = JSON.stringify(data); }
    api.addF9Headers(o, type, url);
    return new Promise(function (res, rej) {
      // 2xx com corpo vazio (ex.: PUT) chega como falha de leitura do JSON: é sucesso
      jq.ajax(o).done(res).fail(function (x) { if (x && x.status >= 200 && x.status < 300) res(null); else rej(new Error(type + ' HTTP ' + (x && x.status))); });
    });
  }

  // Lista de correios de voz de uma fila, como a aba "Correos de voz" do Five9: cria uma vista de consulta,
  // lê a primeira página (os mais recentes) e apaga a vista. Nenhum correio de voz é alterado.
  function readSkillVoicemails(C, skillId) {
    var base = window.Five9.Properties.getHost() + '/supervisors/' + C.SupervisorId + '/skills/' + skillId + '/voicemail_views';
    return apiAjax('POST', base, { limit: CFG.vmViewLimit, sortField: 'CREATED', ascending: false, states: ['QUEUED', 'ACCEPTED', 'PROCESSED', 'DELETED'] })
      .then(function (view) {
        if (view && view.id) apiAjax('DELETE', base + '/' + view.id).catch(function () { /* a vista expira sozinha */ });
        return (view && view.records) || [];
      });
  }

  function ensureVmDay(C) {
    // por coordenador, dia e configuração dos acordos (outra configuração não herda as filas)
    var vm = mem.vm, key = LS_VM + C.SupervisorId + '.' + dayStart() + '.' + ACUERDOS_KEY;
    var lk = LS_VMQ + C.SupervisorId + '.' + ACUERDOS_KEY;   // filas aprendidas: valem para todos os dias
    if (vm.learnedKey !== lk) { vm.learnedKey = lk; vm.learned = loadJson(lk, []); }
    if (vm.watchKey === key) return;
    vm.watchKey = key;
    vm.watch = loadJson(key, []);
    vm.items = {}; vm.firstPoll = true; vm.baseline = false; vm.sig = null; vm.since = 0;
    try {   // apaga as listas de dias anteriores
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(LS_VM) === 0 && k !== key) localStorage.removeItem(k); });
    } catch (e) { /* ignore */ }
  }

  // Filas com correio de voz esperando ou em andamento, pelos contadores em tempo real (ACD_STATUS).
  function vmPendingSkills(f) {
    var out = {};
    statValues(f, 'ACD_STATUS').forEach(function (v) {
      var n = (+v.voicemailsInQueue || 0) + (+v.voicemailsInProgress || 0);
      if (n > 0) out[String(v.id)] = n;
    });
    return out;
  }

  function vmOpenItems(withDemo) {
    var vm = mem.vm;
    return Object.keys(vm.items).map(function (id) { return vm.items[id]; })
      .filter(function (it) { return VM_OPEN[it.state] && (withDemo || !it.demo); });
  }

  // Só lê filas quando há motivo: alguma fila com correio de voz pendente ou um correio de voz de acordo em aberto.
  function maybePollVoicemails(f) {
    var vm = mem.vm;
    if (!mem.catalog.ready || vm.polling) return;
    ensureVmDay(f.C);
    var pending = vmPendingSkills(f);
    var sig = JSON.stringify(pending), now = Date.now();
    var open = vmOpenItems(false);
    var changed = sig !== vm.sig && now - vm.lastPollAt >= CFG.vmMinGapMs;
    var due = now - vm.lastPollAt >= CFG.vmPollMs && (open.length || Object.keys(pending).length);
    if (!vm.firstPoll && !changed && !due) return;
    vm.sig = sig;
    vm.lastPollAt = now;
    var skills = Object.keys(pending);
    open.forEach(function (it) { if (skills.indexOf(it.skillId) < 0) skills.push(it.skillId); });
    if (vm.firstPoll) {   // reconstrói o dia ao abrir: filas configuradas, aprendidas e onde já houve correio de voz do acordo hoje
      if (!vm.since) vm.since = now;
      vm.fullDay = !!((mem.catalog.fixedSkills || []).length || vm.learned.length);
      (mem.catalog.fixedSkills || []).concat(vm.learned, vm.watch).forEach(function (s) { if (skills.indexOf(s) < 0) skills.push(s); });
    }
    if (!skills.length) { vm.firstPoll = false; vm.baseline = true; vm.lastOkAt = now; vm.error = null; return; }
    vm.polling = true;
    var C = f.C, found = {}, errors = [], chain = Promise.resolve();
    skills.forEach(function (sid) {
      chain = chain.then(function () {
        if (stopped) return null;
        return readSkillVoicemails(C, sid).then(function (recs) { found[sid] = recs; }, function (e) { errors.push(e.message); });
      });
    });
    chain.then(function () {
      if (stopped) return;
      mergeVoicemails(found);
      vm.error = errors.length ? errors[0] : null;
      vm.lastOkAt = Date.now();
    }).catch(function (e) { vm.error = String((e && e.message) || e); })
      .then(function () {
        vm.polling = false; vm.firstPoll = false; vm.baseline = true;
        if (!stopped) safeTick();
      });
  }

  function mergeVoicemails(found) {
    var vm = mem.vm, now = Date.now(), start = dayStart();
    Object.keys(found).forEach(function (sid) {
      var listed = {};
      found[sid].forEach(function (r) {
        var ac = acuerdoOfCampaign(r.campaignId);
        if (ac < 0 || !(r.created >= start)) return;
        var id = String(r.id);
        listed[id] = true;
        var it = vm.items[id];
        if (!it) {
          it = vm.items[id] = { id: id, ac: ac, number: String(r.number || ''), created: r.created, skillId: sid, state: null, sawOpen: false };
          if (vm.watch.indexOf(sid) < 0) { vm.watch.push(sid); saveJson(vm.watchKey, vm.watch); }
          learnQueue(sid);
          if (vm.baseline && VM_OPEN[r.state]) vmEvent('new', it);
        }
        var prev = it.state;
        it.state = r.state;
        it.skillId = sid;
        if (r.userId != null) it.userId = String(r.userId);
        if (VM_OPEN[r.state]) it.sawOpen = true;
        if (prev && VM_OPEN[prev] && !VM_OPEN[r.state]) { it.doneAt = now; vmEvent('done', it); }
      });
      // Aberto desta fila que sumiu da lista: foi passado para outra fila ou para um técnico.
      Object.keys(vm.items).forEach(function (id) {
        var it = vm.items[id];
        if (it.skillId === sid && VM_OPEN[it.state] && !listed[id] && !it.demo) { it.state = 'MOVED'; it.doneAt = now; }
      });
    });
  }

  // Fila onde caiu correio de voz de um acordo: fica guardada (só o id) e passa a ser lida sempre ao abrir.
  function learnQueue(sid) {
    var vm = mem.vm;
    if (!vm.learnedKey || sid === 'demo' || vm.learned.indexOf(sid) >= 0) return;
    vm.learned.push(sid);
    saveJson(vm.learnedKey, vm.learned);
  }

  // Busca, uma vez, em quais filas caem os correios de voz dos acordos: lê os últimos correios de voz de cada
  // fila com estatística (ACD_STATUS), uma de cada vez, e guarda as filas que têm algum do acordo.
  function scanQueues() {
    var vm = mem.vm, f = five9();
    if (!ACUERDOS.length) return 'no hay acuerdos configurados';
    if (!f || !mem.catalog.ready) return 'esperando los datos de Five9';
    if (vm.scan && vm.scan.running) return 'ya se está buscando';
    ensureVmDay(f.C);
    var ids = statValues(f, 'ACD_STATUS').map(function (v) { return String(v.id); });
    var scan = vm.scan = { running: true, done: 0, total: ids.length, found: {}, errors: 0, at: Date.now() };
    var lists = {}, chain = Promise.resolve();
    ids.forEach(function (sid) {
      chain = chain.then(function () {
        if (stopped) return null;
        return readSkillVoicemails(f.C, sid).then(function (recs) {
          var n = recs.filter(function (r) { return acuerdoOfCampaign(r.campaignId) >= 0; }).length;
          if (n) { scan.found[sid] = n; lists[sid] = recs; }
        }, function () { scan.errors++; }).then(function () { scan.done++; if (scan.done % 10 === 0) safeTick(); });
      });
    });
    chain.then(function () {
      scan.running = false; scan.at = Date.now();
      if (stopped) return;
      var sids = Object.keys(scan.found);
      sids.forEach(learnQueue);
      mergeVoicemails(lists);   // os de hoje entram na lista
      if (sids.length) vm.fullDay = true;
      var nombres = ACUERDOS.map(function (a) { return a.nombre; }).join(', ');
      toast('vm', sids.length
        ? '🔎 Colas con buzones de voz de ' + nombres + ': ' + sids.map(skillName).join(', ') + '. Se revisarán siempre al abrir el panel.'
        : '🔎 Ninguna cola tiene buzones de voz recientes de ' + nombres + '. El panel aprenderá la cola cuando llegue el primero.');
      safeTick();
    });
    safeTick();
    return 'buscando en ' + ids.length + ' colas';
  }

  // ---------- histórico por dia dos acordos (totais, sem telefones) ----------
  // Data no fuso do Five9 (AAAA-MM-DD), a mesma do "Día" das estatísticas.
  function fiveDate(ts) {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: mem.tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts));
    } catch (e) {
      var d = new Date(ts);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
  }
  function fmtDay(d) { var p = String(d).split('-'); return p[2] + '/' + p[1]; }

  function vmDayStats() {
    var vm = mem.vm, start = dayStart();
    var per = ACUERDOS.map(function () { return { buzones: 0, pendientes: 0, medidos: 0, aTiempo: 0, minutos: 0 }; });
    Object.keys(vm.items).forEach(function (id) {
      var it = vm.items[id], s = per[it.ac];
      if (!s || it.demo || !(it.created >= start)) return;
      s.buzones++;
      if (VM_OPEN[it.state]) s.pendientes++;
      if (it.state === 'PROCESSED' && it.sawOpen && it.doneAt) {
        var mins = (it.doneAt - it.created) / 60000;
        s.medidos++; s.minutos += mins;
        if (mins <= ACUERDOS[it.ac].limiteMin) s.aTiempo++;
      }
    });
    return per;
  }

  // Guarda os totais de hoje. As chamadas só valem com o filtro em «Día» (senão não são do dia todo).
  // Depois de recarregar, os correios de voz medidos podem ser menos: fica o maior número do dia.
  function recordDays(C) {
    var key = LS_DIAS + C.SupervisorId + '.' + ACUERDOS_KEY;
    if (mem.diasKey !== key) { mem.diasKey = key; mem.dias = loadJson(key, {}); mem.diasSig = null; }
    if (!mem.catalog.ready || mem.vm.firstPoll) return;
    var d = fiveDate(Date.now()), prev = mem.dias[d] || [], vmS = vmDayStats();
    var rec = ACUERDOS.map(function (ac, i) {
      var a = mem.acuerdos[i], old = prev[i] || {}, s = vmS[i];
      var calls = old.llamadas || null;
      if (a && a.range === 'CURRENT_DAY' && a.calls.n) calls = { total: a.calls.total, handled: a.calls.handled, abandoned: a.calls.abandoned };
      var keepOld = (old.medidos || 0) > s.medidos;
      return {
        nombre: ac.nombre, llamadas: calls,
        buzones: Math.max(old.buzones || 0, s.buzones), pendientes: s.pendientes,
        medidos: keepOld ? old.medidos : s.medidos, aTiempo: keepOld ? old.aTiempo : s.aTiempo,
        minutos: Math.round((keepOld ? old.minutos : s.minutos) * 10) / 10
      };
    });
    var sig = d + JSON.stringify(rec);
    if (sig === mem.diasSig) return;
    mem.diasSig = sig;
    mem.dias[d] = rec;
    var cutoff = fiveDate(Date.now() - CFG.dayHistoryDays * 86400000);
    Object.keys(mem.dias).forEach(function (k) { if (k < cutoff) delete mem.dias[k]; });
    saveJson(key, mem.dias);
  }

  function daySummary(r) {
    if (!r) return 'sin datos';
    return (r.llamadas ? r.llamadas.total + ' recibidas' : 'llamadas sin datos') + ' · ' + r.buzones + ' buzón' + (r.buzones === 1 ? '' : 'es') + ' de voz' +
      (r.medidos ? ' (' + r.aTiempo + ' de ' + r.medidos + ' a tiempo)' : '');
  }

  // Prazo de retorno: aviso em avisoMin e alerta em limiteMin, uma vez por correio de voz (por carga da página).
  function checkVoicemailTimers() {
    var now = Date.now();
    vmOpenItems(true).forEach(function (it) {
      var ac = ACUERDOS[it.ac], age = now - it.created;
      if (!ac) return;
      if (age >= ac.limiteMin * 60000) {
        if (!it.warnLimit) { it.warnLimit = it.warnAviso = true; vmEvent('limit', it); }
      } else if (age >= ac.avisoMin * 60000 && !it.warnAviso) {
        it.warnAviso = true; vmEvent('aviso', it);
      }
    });
  }

  function vmEvent(kind, it) {
    var ac = ACUERDOS[it.ac] || { nombre: '', limiteMin: 10 };
    var num = fmtPhone(it.number) + (it.demo ? ' (demostración)' : '');
    var age = Math.floor((Date.now() - it.created) / 60000);
    if (kind === 'new') {
      toast('vm', '📼 Nuevo buzón de voz ' + ac.nombre + ': ' + num + ' · ' + skillName(it.skillId));
      burst('📼', ac.nombre + ' · ¡Buzón de voz!', ['📼', '📞', '⏰']);
      ticker('📼 ' + ac.nombre + ' · ' + num);
      playSound('vm');
    } else if (kind === 'aviso') {
      var left = Math.max(0, ac.limiteMin - age);
      toast('vmwarn', '⏰ Buzón de voz ' + ac.nombre + ' esperando ' + age + ' min: ' + num + ' · ' + (left ? 'quedan ' + left + ' min para los ' + ac.limiteMin : 'llega a los ' + ac.limiteMin + ' min'));
      burst('⏰', ac.nombre + ' · ' + num + ' · ' + age + ' min', ['⏰', '📼']);
      ticker('⏰ ' + ac.nombre + ' · ' + num + ' · ' + age + ' min');
      playSound('urgent');
    } else if (kind === 'limit') {
      toast('vmlate', '🚨 Buzón de voz ' + ac.nombre + ' sin devolver desde hace ' + age + ' min: ' + num);
      burst('🚨', ac.nombre + ' · ' + num + ' · ' + age + ' min', ['🚨', '📞']);
      ticker('🚨 ' + ac.nombre + ' · ' + num);
      playSound('urgent');
    } else if (kind === 'done') {
      var who = vmWho(it);
      toast('info', (it.state === 'PROCESSED' ? '✅ ' : '🗑️ ') + 'Buzón de voz ' + ac.nombre + ' ' + num + ': ' + (VM_STATE_ES[it.state] || it.state).toLowerCase() +
        (who ? ' por ' + who : '') + ' ' + fmtMin(it.doneAt - it.created) + ' después de llegar');
    }
  }

  // Linhas da seção do acordo: chamadas, dica do período e os correios de voz de hoje.
  function acuerdoRows() {
    var now = Date.now(), rows = [], multi = ACUERDOS.length > 1, vm = mem.vm, start = dayStart();
    mem.acuerdos.forEach(function (a, i) {
      var c = a.calls, pre = multi ? a.ac.nombre + ': ' : '';
      if (!mem.catalog.ready) {
        rows.push({ key: 'a|' + i + '|load', emoji: '⏳', name: pre + 'Llamadas', detail: mem.catalog.error ? 'no se pudieron leer las campañas (' + mem.catalog.error + ')' : 'cargando las campañas…' });
        return;
      }
      if (!c.n) {
        rows.push({ key: 'a|' + i + '|nocamp', emoji: '⚠️', name: pre + 'Llamadas', detail: 'ninguna campaña entrante con «' + a.ac.pats.join('», «') + '» en el nombre' });
        return;
      }
      var per = RANGE_ES[a.range] || 'periodo del filtro de Five9';
      rows.push({
        key: 'a|' + i + '|calls', emoji: '📞', name: pre + 'Llamadas', time: per, cls: 'wrap',
        detail: c.total + ' recibidas · ' + c.handled + ' gestionadas · ' + c.abandoned + ' abandonadas',
        tip: 'Periodo: ' + per + ' (filtro «Intervalo de tiempo» de Five9)\nRecibidas: total de llamadas de la campaña\nGestionadas: atendidas por técnicos o resueltas en el IVR\n' +
          'Conectadas: ' + c.connected + ' · Completadas en el IVR: ' + c.ivr + '\nCampañas: ' + c.names.join(', ')
      });
      if (i === 0 && a.range && a.range !== 'CURRENT_DAY') {
        rows.push({
          key: 'a|range', emoji: 'ℹ️', name: '', cls: 'hint',
          detail: 'Para ver el día completo: en Five9, botón «Configurar filtros globales» (al lado de «Nueva vista») → «Ajustar los filtros...» → Intervalo de tiempo: «Día».',
          tip: 'El filtro está en «' + per + '». Cambiarlo afecta también a las demás estadísticas de tu pantalla de Five9.\nSolo con «Día» el panel guarda las llamadas de cada día.'
        });
      }
      // dias anteriores guardados neste computador
      var hoyD = fiveDate(now), days = Object.keys(mem.dias).filter(function (k) { return k < hoyD && mem.dias[k][i]; }).sort().reverse();
      if (days.length) {
        rows.push({
          key: 'a|' + i + '|dias', emoji: '📅', name: pre + 'Días anteriores', cls: 'wrap',
          detail: fmtDay(days[0]) + ': ' + daySummary(mem.dias[days[0]][i]),
          tip: days.slice(0, 7).map(function (k) { return fmtDay(k) + ': ' + daySummary(mem.dias[k][i]); }).join('\n') +
            '\n\nLas llamadas solo se guardan con el filtro en «Día». Todos los días: 📊 Informe del día.'
        });
      }
    });
    var items = Object.keys(vm.items).map(function (id) { return vm.items[id]; }).filter(function (it) { return it.created >= start || it.demo; });
    var open = items.filter(function (it) { return VM_OPEN[it.state]; }).sort(function (a, b) { return a.created - b.created; });
    var done = items.filter(function (it) { return !VM_OPEN[it.state]; }).sort(function (a, b) { return b.created - a.created; });
    var checked = vm.lastOkAt ? 'revisado a las ' + new Date(vm.lastOkAt).toLocaleTimeString('es-ES') : '';
    var known = (mem.catalog.fixedSkills || []).concat(vm.learned).filter(function (s, k, arr) { return arr.indexOf(s) === k; });
    var colasTip = known.length ? '\nColas del acuerdo: ' + known.map(skillName).join(', ') : '';
    if (!items.length) {
      // Sem filas conhecidas, só se sabe o que chegou desde que o painel abriu (ou de filas já vistas hoje).
      var none = vm.fullDay || vm.watch.length ? 'ninguno hoy' : 'ninguno desde las ' + fmtClock(vm.since || now);
      rows.push({
        key: 'v|none', emoji: '📭', name: 'Buzones de voz',
        detail: vm.error ? 'no se pudieron leer (' + vm.error + ')' : (vm.firstPoll ? 'revisando…' : none),
        tip: checked + (checked ? '. ' : '') + 'Se revisan las colas con buzones de voz esperando' +
          (vm.fullDay ? ' y las colas del acuerdo.' : '. Los que llegaron y se procesaron antes de abrir el panel no aparecen.') + colasTip
      });
    } else {
      var inTime = done.filter(function (it) { return it.state === 'PROCESSED' && it.sawOpen && it.doneAt && it.doneAt - it.created <= (ACUERDOS[it.ac] || {}).limiteMin * 60000; }).length;
      var measured = done.filter(function (it) { return it.state === 'PROCESSED' && it.sawOpen && it.doneAt; }).length;
      rows.push({
        key: 'v|sum', emoji: '📼', name: 'Buzones de voz hoy: ' + items.length,
        detail: open.length + ' pendiente' + (open.length === 1 ? '' : 's') + (measured ? ' · ' + inTime + ' de ' + measured + ' devueltos a tiempo' : ''),
        tip: checked + (vm.error ? '\nÚltimo error: ' + vm.error : '') + '\n«A tiempo»: procesados dentro del plazo, medidos mientras el panel estaba abierto.' + colasTip
      });
    }
    // Filas dos correios de voz ainda desconhecidas: o coordenador pode mandar procurar (uma vez).
    var sc = vm.scan;
    if (sc && sc.running) {
      rows.push({ key: 'v|scan', emoji: '🔎', name: '', cls: 'hint', detail: 'Buscando las colas de los buzones de voz del acuerdo… ' + sc.done + ' de ' + sc.total });
    } else if (!known.length && !vm.firstPoll) {
      rows.push({
        key: 'v|scan', emoji: '🔎', name: '', cls: 'hint action',
        detail: sc ? 'Ninguna cola con buzones de voz recientes del acuerdo (buscado a las ' + fmtClock(sc.at) + '). Pulsa para buscar otra vez.'
          : 'Aún no se sabe en qué colas caen los buzones de voz del acuerdo. Pulsa aquí para buscarlas (1–2 min).',
        tip: 'Revisa una vez los últimos ' + CFG.vmViewLimit + ' buzones de voz de cada cola. Las colas encontradas se revisan siempre al abrir el panel, ' +
          'así aparecen también los buzones de voz que llegaron antes. No cambia nada en Five9.',
        onClick: scanQueues
      });
    }
    if (!items.length) return rows;
    open.concat(done).forEach(function (it) {
      var ac = ACUERDOS[it.ac] || { avisoMin: 8, limiteMin: 10, nombre: '' };
      var isOpen = !!VM_OPEN[it.state], age = now - it.created, who = vmWho(it);
      var lvl = !isOpen ? 'vm-done' : age >= ac.limiteMin * 60000 ? 'vm-late vm-over' : age >= ac.avisoMin * 60000 ? 'vm-late' : age >= CFG.vmWarnColorMin * 60000 ? 'vm-warn' : 'vm-ok';
      var emoji = isOpen ? '📼' : it.state === 'PROCESSED' ? '✅' : it.state === 'DELETED' ? '🗑️' : '↪️';
      var st = VM_STATE_ES[it.state] || it.state;
      rows.push({
        key: 'v|' + it.id + '|' + it.state, emoji: emoji, anim: isOpen && age >= ac.avisoMin * 60000 ? 'shake' : null, cls: lvl,
        name: fmtPhone(it.number) + (multi ? ' · ' + ac.nombre : '') + (it.demo ? ' (demo)' : ''),
        detail: st + (who ? ' por ' + who : '') + ' · llegó a las ' + fmtClock(it.created),
        time: isOpen ? fmtElapsed(age) : (it.sawOpen && it.doneAt ? 'en ' + fmtMin(it.doneAt - it.created) : ''),
        tip: 'Cola: ' + skillName(it.skillId) + '\nLlegó: ' + new Date(it.created).toLocaleTimeString('es-ES') +
          (isOpen ? '\nAviso a los ' + ac.avisoMin + ' min; plazo de ' + ac.limiteMin + ' min' : (it.doneAt && it.sawOpen ? '\n' + st + ' a las ' + fmtClock(it.doneAt) : '\nYa estaba ' + st.toLowerCase() + ' al abrir el panel'))
      });
    });
    return rows;
  }

  // ---------- fase 2: simulação de religar canais (opcional) ----------
  // Só com religarCanales: true no pacote. Cada coordenador escolhe no painel: Apagado (padrão) ou
  // Simulación (mostra a quem religaria, sem enviar nada). Um "auto" guardado de versões antigas vale Apagado.
  function relMode() { return RELIGAR && mem.ui.religar === 'sim' ? 'sim' : 'off'; }

  function ensureRelLog(C) {
    var key = LS_REL + C.SupervisorId + '.' + today();
    if (mem.rel.key === key) return;
    mem.rel.key = key;
    mem.rel.log = loadJson(key, []);
    try {   // apaga os registros de dias anteriores
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(LS_REL) === 0 && k !== key) localStorage.removeItem(k); });
    } catch (e) { /* ignore */ }
  }

  function addRelLog(entry) {
    var rel = mem.rel;
    rel.log.push(entry);
    if (rel.log.length > CFG.relLogMax) rel.log.splice(0, rel.log.length - CFG.relLogMax);
    if (rel.key) saveJson(rel.key, rel.log);
  }

  // Simulação: para cada técnico em Listo sem todos os canais do cadastro (passada a tolerância de 15 s),
  // registra uma vez por queda a quem o Vigía religaria. Nada é enviado ao Five9.
  function religar(f, snap) {
    if (!RELIGAR) return;
    var rel = mem.rel, now = snap.at;
    ensureRelLog(f.C);
    if (relMode() !== 'sim' || !mem.baseline) return;
    snap.channels.forEach(function (c) {
      var sk = c.key + '|' + c.since;
      if (rel.simKey[c.id] === sk) return;
      rel.simKey[c.id] = sk;
      // depois de recarregar a página a queda parece nova: não repete a mesma simulação dentro de 30 min
      var miss = c.missing.slice().sort().join(',');
      for (var i = rel.log.length - 1; i >= 0; i--) {
        var e = rel.log[i];
        if (e.id !== c.id) continue;
        if (e.result === 'sim' && now - e.at < CFG.relWindowMs && (e.channels || []).slice().sort().join(',') === miss) return;
        break;
      }
      addRelLog({ at: now, id: c.id, name: c.name, kind: 'canales', channels: c.missing, result: 'sim' });   // só no registro: o aviso do canal já saiu
    });
  }

  // Texto da simulação para a linha do técnico na seção de canais
  function relNote(c) {
    if (mem.ag.pending === 'canales' && mem.ag.id === c.id) return ' · conectando…';
    if (relMode() !== 'sim') return '';
    return mem.rel.simKey[c.id] === c.key + '|' + c.since ? ' · simulación: se religaría' : '';
  }

  // ---------- ficha do técnico: mudanças feitas pelo coordenador ----------
  // Só acontecem quando o coordenador clica num botão da ficha. Usam os mesmos pedidos da tela do Five9:
  //   - canais: PUT …/agents/{id}/presence {readyChannels}, como "Cambiar de estado";
  //   - habilidades: PUT …/agents/{id}/active_skills [ids que ficam ativas], como "Ver/Editar habilidades".
  // Antes de enviar, tudo é conferido de novo com o estado mais recente da página.

  // Situação de um técnico para a ficha (técnico real ou o de demonstração)
  function agentView(id) {
    if (id === 'demo') return mem.demoAgent;
    var f = five9(), snap = mem.lastSnap;
    if (!f || !snap || !snap.cfg[id]) return null;
    var a = snap.cfg[id], v = null, vals = f.agentState.get('values') || [];
    for (var i = 0; i < vals.length; i++) { if (String(vals[i].id) === id) { v = vals[i]; break; } }
    var model = f.S.Agent(id), skills = (model && model.get && model.get('skills')) || a.skills || [];
    var ready = ((((v && v.presence) || {}).currentState || {}).readyChannels || []).map(String);
    var off = !v || !v.state || OFFLINE_STATES.indexOf(v.state) >= 0;
    var allowed = (a.availableChannels || []).map(String);
    return {
      id: id, name: agentName(a, id), fullName: a.fullName || '', st: describeAgent(id, snap),
      kind: off ? 'off' : ready.length ? 'ready' : 'pause', onCall: !!v && (v.state === 'ON_CALL' || v.state === 'ACW'),
      ready: ready, allowed: allowed,
      channels: allowed.filter(function (ch) { return CFG.monitoredChannels.indexOf(ch) >= 0; }).map(function (ch) { return { ch: ch, on: ready.indexOf(ch) >= 0 }; }),
      skills: skills.filter(Boolean).map(function (s) { return { id: String(s.id), name: s.name || String(s.id), level: s.level, active: s.active !== false }; })
    };
  }

  // Por que os canais não podem ser conectados agora ('' = podem)
  function channelBlock(av) {
    if (av.kind === 'off') return 'Desconectado de Five9.';
    if (av.kind === 'pause') return 'En pausa: el Vigía no cambia los canales para no sacarlo de la pausa. Se podrán conectar cuando vuelva a Listo.';
    if (av.onCall) return 'En llamada o en trabajo posterior: espera a que termine.';
    return '';
  }

  function agentAction(av, kind, list, send, onDone) {
    var ag = mem.ag, entry = { at: Date.now(), id: av.id, name: av.name, kind: kind, manual: true };
    entry[kind === 'canales' ? 'channels' : 'skills'] = list;
    ag.pending = kind; ag.msg = kind === 'canales' ? 'Conectando canales en Five9…' : 'Activando en Five9…'; ag.err = false;
    renderAgentCard(true);
    var f = five9();
    if (f) ensureRelLog(f.C);
    var what = kind === 'canales' ? 'Canales conectados: ' + list.map(label).join(', ')
      : (list.length === 1 ? 'Habilidad activada: ' : list.length + ' habilidades activadas: ') + list.join(', ');
    send().then(function (resp) {
      entry.result = 'ok';
      if (onDone) onDone(resp);
      ag.msg = '✅ ' + what; ag.err = false;
      toast(kind === 'canales' ? 'religa' : 'habilok', (kind === 'canales' ? '🔌 ' : '🧩 ') + av.name + ' · ' + what);
    }, function (e) {
      entry.result = 'error'; entry.error = String((e && e.message) || e);
      ag.msg = '⚠️ No se pudo: ' + entry.error + '. Revisa en Five9 si tienes permiso para este cambio.'; ag.err = true;
    }).then(function () {
      ag.pending = null;
      if (av.id !== 'demo') addRelLog(entry);
      if (!stopped) safeTick();
      renderAgentCard(true);
    });
  }

  // Conecta os canais que faltam: os que já estão em Listo + os do cadastro que faltam (availableChannels)
  function activateChannels(id) {
    var av = agentView(id);
    if (!av || mem.ag.pending) return;
    var block = channelBlock(av);
    var missing = av.channels.filter(function (c) { return !c.on; }).map(function (c) { return c.ch; });
    if (block || !missing.length) { mem.ag.msg = block || 'Ya tiene todos sus canales conectados.'; mem.ag.err = !!block; renderAgentCard(true); return; }
    if (id === 'demo') {
      agentAction(av, 'canales', missing, function () { return new Promise(function (res) { setTimeout(res, 600); }); },
        function () { av.channels.forEach(function (c) { c.on = true; }); av.st = { emoji: '🟢', text: 'Listo · disponible', since: Date.now() }; });
      return;
    }
    var f = five9();
    var target = av.ready.filter(function (ch) { return av.allowed.indexOf(ch) >= 0; }).concat(missing);
    var url = window.Five9.Properties.getHost() + '/supervisors/' + f.C.SupervisorId + '/agents/' + encodeURIComponent(id) + '/presence';
    agentAction(av, 'canales', missing, function () { return apiAjax('PUT', url, { readyChannels: target }); });
  }

  // Ativa habilidades: o Five9 recebe a lista completa das que devem ficar ativas (as ativas de agora + as novas).
  // Nenhuma habilidade ativa é desativada.
  function activateSkills(id, skillIds) {
    var av = agentView(id);
    if (!av || mem.ag.pending) return;
    var want = {};
    skillIds.forEach(function (s) { want[String(s)] = true; });
    var adding = av.skills.filter(function (s) { return !s.active && want[s.id]; });
    if (!adding.length) { mem.ag.msg = 'Esa habilidad ya está activa.'; mem.ag.err = false; renderAgentCard(true); return; }
    var names = adding.map(function (s) { return s.name; });
    var target = av.skills.filter(function (s) { return s.active || want[s.id]; }).map(function (s) { return s.id; });
    if (id === 'demo') {
      agentAction(av, 'habilidades', names, function () { return new Promise(function (res) { setTimeout(res, 600); }); },
        function () { av.skills.forEach(function (s) { if (want[s.id]) s.active = true; }); });
      return;
    }
    var f = five9();
    var url = window.Five9.Properties.getHost() + '/supervisors/' + f.C.SupervisorId + '/agents/' + encodeURIComponent(id) + '/active_skills';
    agentAction(av, 'habilidades', names, function () { return apiAjax('PUT', url, target); }, function (resp) {
      // como a própria tela: a resposta traz os ids ativos; o modelo da página é atualizado com eles
      var on = Array.isArray(resp) ? resp.map(String) : target;
      var model = f.S.Agent(id);
      if (model && model.get && model.set) {
        model.set('skills', (model.get('skills') || []).map(function (s) {
          var c = {}; Object.keys(s).forEach(function (k) { c[k] = s[k]; }); c.active = on.indexOf(String(s.id)) >= 0; return c;
        }));
      }
    });
  }

  // Linhas da seção "Cambios hechos hoy desde el panel" (e simulações da fase 2)
  function changeText(r) {
    var list = r.kind === 'habilidades' ? (r.skills || []).join(', ') : (r.channels || []).map(label).join(', ');
    if (r.result === 'sim') return { emoji: '🧪', action: 'Simulación', text: list + ' · simulación: se religarían (no se envió nada)' };
    if (r.result === 'error') return { emoji: '⚠️', action: r.kind === 'habilidades' ? 'Activar habilidades' : 'Conectar canales', text: list + ' · error' + (r.error ? ' (' + r.error + ')' : '') };
    if (r.kind === 'habilidades') return { emoji: '🧩', action: 'Activar habilidades', text: ((r.skills || []).length === 1 ? 'habilidad activada: ' : 'habilidades activadas: ') + list };
    if (r.manual) return { emoji: '🔌', action: 'Conectar canales', text: 'canales conectados: ' + list };
    return { emoji: '🔁', action: 'Religar (automático, versión anterior)', text: list + ' · ' + (r.result === 'stop' ? 'dejó de intentar' : 'religados') };
  }

  function relRows() {
    return mem.rel.log.slice().reverse().map(function (r, i) {
      var t = changeText(r);
      return { id: r.id, key: 'r|' + r.at + '|' + r.id + '|' + i, emoji: t.emoji, name: r.name, detail: t.text, time: fmtClock(r.at), tip: fmtTime(r.at) + ' · ' + t.action };
    });
  }

  // ---------- avisos (só em mudanças, depois da primeira leitura) ----------
  function raiseEvents(snap) {
    var sound = null;
    var now = snap.at;

    snap.channels.forEach(function (c) {
      if (mem.channelAlerted[c.id] === c.key) return;
      mem.channelAlerted[c.id] = c.key;
      var chs = c.missing.map(label).join(', ');
      toast('canal', '🔌 ' + c.name + ' está en Listo sin: ' + chs);
      if (mem.baseline) { burst('🔌', c.name + ' · sin ' + chs, ['⚡', '🔌']); ticker('🔌 ' + c.name); }
    });

    if (mem.baseline) {
      Object.keys(snap.status).forEach(function (id) {
        var cur = snap.status[id], prev = mem.prev[id];
        if (prev && prev.kind === 'pause') {
          if (cur.kind === 'pause' && cur.rid === prev.rid && cur.since === prev.since) return;
          var end = cur.kind === 'pause' ? cur.since : cur.at;
          if (!(end > prev.since) || end > now) end = now;
          var dur = fmtElapsed(end - prev.since);
          var was = reasonName(prev.rid);
          addHistory({ id: id, name: prev.name, rid: prev.rid, start: prev.since, end: end, nk: cur.kind, nrid: cur.rid || null });
          if (cur.kind === 'pause') {
            var reason = reasonName(cur.rid), st = pauseStyle(reason);
            toast('pausa', st.emoji + ' ' + cur.name + ' cambió de pausa: ' + was + ' (' + dur + ') → ' + reason);
            burst(st.emoji, cur.name + ' · ' + (st.msg || reason), st.parts);
            ticker(st.emoji + ' ' + cur.name);
            sound = sound || st.sound || 'chime';
          } else if (cur.kind === 'ready') {
            toast('info', '🎉 ' + cur.name + ' volvió a Listo después de ' + dur + ' en ' + was);
            burst('🎉', cur.name + ' · ¡De vuelta!', ['🎉', '🎊', '✨']);
            ticker('🎉 ' + cur.name);
          } else {
            toast('info', '👋 ' + prev.name + ' se desconectó después de ' + dur + ' en ' + was);
          }
        } else if (cur.kind === 'pause') {
          var r2 = reasonName(cur.rid), st2 = pauseStyle(r2);
          toast('pausa', st2.emoji + ' ' + cur.name + ' entró en pausa: ' + r2);
          burst(st2.emoji, cur.name + ' · ' + (st2.msg || r2), st2.parts);
          ticker(st2.emoji + ' ' + cur.name);
          sound = sound || st2.sound || 'chime';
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
      if (added.length) toast('habilidad', '🧩 ' + s.name + ': habilidad(es) desactivada(s) — ' + s.skills.join(', '));
    });

    if (sound) playSound(sound);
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

  function tone(t0, f0, f1, dur, vol) {
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playSound(type, force) {
    if (mem.ui.mute) return;
    var now = Date.now();
    if (!force && now - lastSoundAt < CFG.soundGapMs) return;
    lastSoundAt = now;
    ensureAudio();
    if (!audioCtx || audioCtx.state !== 'running') return;
    var t = audioCtx.currentTime;
    if (type === 'plop') {          // WC: "plop… plop"
      tone(t, 900, 120, 0.24, 0.45);
      tone(t + 0.3, 650, 90, 0.22, 0.35);
    } else if (type === 'vm') {     // correio de voz novo: três tons subindo
      tone(t, 660, 660, 0.14, 0.3);
      tone(t + 0.16, 880, 880, 0.14, 0.3);
      tone(t + 0.32, 1175, 1175, 0.22, 0.32);
    } else if (type === 'urgent') { // prazo do correio de voz: quatro bipes agudos
      for (var i = 0; i < 4; i++) tone(t + i * 0.18, 1320, 1320, 0.1, 0.32);
    } else if (type === 'long') {   // pausa acima do limite: "tic… tac" grave
      tone(t, 520, 520, 0.22, 0.32);
      tone(t + 0.32, 390, 390, 0.34, 0.32);
    } else if (type === 'queue') {  // fila sem técnico livre: três tons iguais
      for (var j = 0; j < 3; j++) tone(t + j * 0.22, 740, 740, 0.14, 0.3);
    } else {                        // aviso padrão: dois tons
      tone(t, 880, 880, 0.18, 0.3);
      tone(t + 0.2, 660, 660, 0.18, 0.3);
    }
  }

  // ---------- animações ----------
  function burst(emoji, caption, parts) {
    if (mem.ui.noAnim || !els.burst) return;
    if (mem.ui.min) return;               // minimizado: não cabe; o aviso pisca na barra (ticker)
    burstQueue.push({ emoji: emoji, caption: caption, parts: parts || [] });
    if (burstQueue.length > CFG.burstQueueMax) burstQueue.splice(0, burstQueue.length - CFG.burstQueueMax);
    if (!burstBusy) nextBurst();
  }

  // Põe a animação no meio do espaço vazio: entre o fim do conteúdo (rodapé) e os avisos de baixo.
  // Sem espaço vazio (lista comprida), vai para o meio da área visível, acima dos avisos.
  // Na página, o painel não tem espaço vazio: a animação fica no meio do painel.
  var BURST_CENTER = 168;   // distância do topo da camada (260 px) até o centro do emoji + legenda
  function positionBurst() {
    var layer = els.burst;
    var p = els.panel.getBoundingClientRect();
    var mid;
    if (floatWin) {
      var body = els.body.getBoundingClientRect();
      var contentBottom = Math.min(els.foot.getBoundingClientRect().bottom, body.bottom);
      var bottom = p.bottom - 8;
      if (els.toasts.children.length) bottom = Math.min(bottom, els.toasts.getBoundingClientRect().top - 8);
      mid = bottom - contentBottom >= 150 ? (contentBottom + bottom) / 2 : (p.top + els.head.getBoundingClientRect().height + bottom) / 2;
    } else {
      mid = p.top + p.height / 2;
    }
    layer.style.top = Math.round(mid - p.top - BURST_CENTER) + 'px';
    layer.style.bottom = 'auto';
  }

  function nextBurst() {
    var b = burstQueue.shift();
    var layer = els.burst;
    layer.textContent = '';
    if (!b) { burstBusy = false; return; }
    burstBusy = true;
    try { positionBurst(); } catch (e) { /* fica na posição padrão */ }
    layer.appendChild(el('div', 'big', b.emoji));
    layer.appendChild(el('div', 'cap', b.caption));
    var parts = b.parts.length ? b.parts : [b.emoji];
    for (var i = 0; i < 8; i++) {
      var s = el('span', 'p', parts[i % parts.length]);
      var ang = Math.PI * (0.12 + 0.76 * Math.random());          // leque para cima
      var dist = 70 + Math.random() * 80;
      s.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      s.style.setProperty('--dy', Math.round(-Math.sin(ang) * dist) + 'px');
      s.style.setProperty('--rot', Math.round(Math.random() * 360 - 180) + 'deg');
      s.style.animationDelay = (150 + i * 70) + 'ms';
      layer.appendChild(s);
    }
    var w = activeWin();
    burstT = { win: w, id: w.setTimeout(nextBurst, CFG.burstMs) };
  }

  function resetBurst() {
    if (burstT) { try { burstT.win.clearTimeout(burstT.id); } catch (e) { /* janela já fechada */ } burstT = null; }
    burstQueue = []; burstBusy = false;
    if (els.burst) els.burst.textContent = '';
  }

  function ticker(text) {
    if (!els.ticker) return;
    els.ticker.textContent = text;
    els.ticker.classList.remove('show');
    void els.ticker.offsetWidth;            // reinicia a animação
    els.ticker.classList.add('show');
    els.panel.classList.add('ticking');     // barra minimizada: o aviso ocupa o lugar do título
    if (tickerT) clearTimeout(tickerT);
    tickerT = setTimeout(function () { els.ticker.classList.remove('show'); els.panel.classList.remove('ticking'); }, CFG.tickerMs);
  }

  // ---------- interface ----------
  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:Segoe UI,Roboto,Arial,"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif}',
    '.panel{position:fixed;right:16px;bottom:24px;width:380px;max-height:60vh;display:flex;flex-direction:column;background:#16202b;color:#e6edf3;border:1px solid #2f3d4c;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.45);font-size:12px;z-index:2147483646}',
    '.panel.min{width:auto;max-height:none}',
    '.panel.float{position:relative;right:auto;bottom:auto;width:100%;height:100vh;max-height:none;border:0;border-radius:0;box-shadow:none}',
    '.head{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#1f2b38;border-radius:8px 8px 0 0;cursor:pointer;user-select:none}',
    '.panel.min .head{border-radius:8px}',
    '.panel.float .head{border-radius:0}',
    '.title{font-weight:600;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.sub{font-weight:400;color:#8fa3b8;margin-left:6px}',
    '.panel.min .sub{display:none}',
    '.ticker{display:none;min-width:0;max-width:230px;margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffd866;font-weight:600}',
    '.panel.min .ticker.show{display:inline-block;animation:flash 1s ease-in-out 4}',
    '.panel.min.ticking .title{display:none}',
    '@keyframes flash{50%{opacity:.25}}',
    '.pill{flex-shrink:0;min-width:22px;padding:1px 7px;border-radius:10px;text-align:center;font-weight:600}',
    '.p-canal{background:#e5534b;color:#fff}.p-libre{background:#2ea043;color:#fff}.p-pausa{background:#d29922;color:#111}.p-habilidad{background:#6e7bf2;color:#fff}.p-historial{background:#3d4b5c;color:#e6edf3}.p-acuerdo{background:#1f9fb4;color:#fff}.p-cola{background:#db6d28;color:#fff}.p-cambios{background:#2ea043;color:#fff}',
    '.zero{background:#2f3d4c;color:#8fa3b8}',
    '.pill.hide{display:none}',
    '.hbtn{flex-shrink:0;cursor:pointer;padding:2px 3px;font-size:14px;line-height:1;color:#c9d6e3;opacity:.85;border-radius:4px}',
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
    '.row{display:flex;gap:8px;align-items:baseline;padding:4px 10px 4px 24px;cursor:pointer;border-left:3px solid transparent}',
    '.row:hover{background:#1f2b38}',
    '.row.seen{opacity:.45}',
    '.row .emo,.res .emo{display:inline-block;width:18px;text-align:center;font-size:13px}',
    '.row .n,.res .n{font-weight:600;white-space:nowrap}',
    '.row .d,.res .d{flex:1;color:#c9d6e3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.row .t,.res .t{color:#8fa3b8;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.r-canal{border-left-color:#e5534b}.r-libre{border-left-color:#2ea043}.r-pausa{border-left-color:#d29922}.r-habilidad{border-left-color:#6e7bf2}.r-historial{border-left-color:#8fa3b8}.r-acuerdo{border-left-color:#1f9fb4}',
    '.row.vm-ok{border-left-color:#2ea043}.row.vm-ok .t{color:#7ee787}',
    '.row.vm-warn{border-left-color:#d29922}.row.vm-warn .t{color:#ffd866;font-weight:600}',
    '.row.vm-late{border-left-color:#e5534b;background:rgba(229,83,75,.12)}.row.vm-late .t{color:#ff7b72;font-weight:700}',
    '.row.vm-over .t{animation:flash 1s ease-in-out infinite}',
    '.row.vm-done{opacity:.7}',
    '.row.hint{cursor:default;border-left-color:transparent}.row.hint .d{white-space:normal;color:#8fa3b8;font-size:11px}',
    '.row.wrap .d{white-space:normal}',
    '.row.action{cursor:pointer}.row.action .d{color:#58a6ff}.row.action:hover .d{text-decoration:underline}',
    '.r-cola{border-left-color:#db6d28}.r-cambios{border-left-color:#2ea043}',
    '.row.over{border-left-color:#e5534b;background:rgba(229,83,75,.12)}.row.over .t{color:#ff7b72;font-weight:700}',
    '.row.h-over .t{color:#ff7b72;font-weight:600}',
    '.relbar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:0 10px 6px 24px}',
    '.relbar .rhint{flex-basis:100%;color:#8fa3b8;font-size:11px;line-height:1.35;margin-top:2px}',
    '.chip.on.rel-off{background:#3d4b5c;border-color:#3d4b5c;color:#e6edf3}',
    '.chip.on.rel-sim{background:#1f6feb;border-color:#1f6feb;color:#fff}',
    '.search{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:6px;padding:6px 10px;background:#16202b;border-bottom:1px solid #2f3d4c}',
    '.search input{flex:1;min-width:0;background:#1f2b38;color:#e6edf3;border:1px solid #2f3d4c;border-radius:4px;padding:5px 8px;font-size:12px;outline:none}',
    '.search input:focus{border-color:#1f6feb}',
    '.search input::placeholder{color:#6b7d90}',
    '.sx{display:none;cursor:pointer;color:#8fa3b8;padding:0 2px}',
    '.sx:hover{color:#e6edf3}',
    '.search.has .sx{display:inline}',
    '.results{padding:2px 0 6px;border-bottom:1px solid #2f3d4c;margin-bottom:4px}',
    '.res-h{padding:4px 10px;color:#8fa3b8;font-size:11px}',
    '.res{padding:5px 10px 6px 14px;border-left:3px solid #1f6feb}',
    '.res + .res{border-top:1px solid #1f2b38}',
    '.res .top{display:flex;gap:8px;align-items:baseline}',
    '.res .fn{color:#8fa3b8;font-size:11px;margin-left:26px}',
    '.skills{display:flex;flex-wrap:wrap;gap:3px;margin:4px 0 0 26px}',
    '.sk{padding:1px 6px;border-radius:8px;background:#22304a;border:1px solid #2f3d4c;font-size:10.5px;color:#c9d6e3;white-space:nowrap}',
    '.sk .lv{margin-left:4px;color:#8fa3b8}',
    '.sk.off{opacity:.55;text-decoration:line-through}',
    '.sk.hit{border-color:#ffd866;color:#ffd866}',
    '.sk.more{cursor:pointer;background:transparent;border-style:dashed;color:#8fa3b8}',
    '.sk.more:hover{color:#e6edf3}',
    '.sk.none{background:transparent;border-color:transparent;color:#6b7d90}',
    '.a-bounce{animation:a-bounce 1.1s ease-in-out infinite}',
    '.a-wiggle{animation:a-wiggle 1.6s ease-in-out infinite}',
    '.a-pulse{animation:a-pulse 1.8s ease-in-out infinite}',
    '.a-float{animation:a-float 2.4s ease-in-out infinite}',
    '.a-shake{animation:a-shake 1.2s ease-in-out infinite}',
    '@keyframes a-bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}',
    '@keyframes a-wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg)}75%{transform:rotate(14deg)}}',
    '@keyframes a-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.2)}}',
    '@keyframes a-float{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-3px) rotate(4deg)}}',
    '@keyframes a-shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-2px)}40%,80%{transform:translateX(2px)}}',
    '.burst{position:absolute;left:0;right:0;bottom:0;height:260px;pointer-events:none;overflow:visible;z-index:5}',
    '.burst .big{position:absolute;left:50%;bottom:80px;font-size:64px;line-height:1;transform:translateX(-50%);filter:drop-shadow(0 6px 12px rgba(0,0,0,.55));animation:big-in 2.6s ease-out forwards}',
    '.burst .cap{position:absolute;left:50%;bottom:40px;transform:translateX(-50%);max-width:92%;overflow:hidden;text-overflow:ellipsis;background:rgba(31,43,56,.95);border:1px solid #2f3d4c;color:#fff;padding:5px 12px;border-radius:14px;font-size:13px;font-weight:600;white-space:nowrap;animation:cap-in 2.6s ease-out forwards}',
    '.burst .p{position:absolute;left:50%;bottom:110px;font-size:22px;line-height:1;opacity:0;animation:particle 1.7s ease-out forwards}',
    '@keyframes big-in{0%{transform:translateX(-50%) scale(0) rotate(-30deg);opacity:0}14%{transform:translateX(-50%) scale(1.3) rotate(12deg);opacity:1}24%{transform:translateX(-50%) scale(1) rotate(0)}34%{transform:translateX(-50%) translateY(-16px)}44%{transform:translateX(-50%) translateY(0)}54%{transform:translateX(-50%) translateY(-8px)}64%{transform:translateX(-50%) translateY(0)}84%{opacity:1}100%{transform:translateX(-50%) translateY(-40px);opacity:0}}',
    '@keyframes cap-in{0%{opacity:0;transform:translateX(-50%) translateY(8px)}14%,80%{opacity:1;transform:translateX(-50%) translateY(0)}100%{opacity:0}}',
    '@keyframes particle{0%{transform:translate(-50%,0) scale(.4);opacity:1}100%{transform:translate(calc(-50% + var(--dx)),var(--dy)) scale(1.1) rotate(var(--rot));opacity:0}}',
    '.panel.still .emo,.panel.still .burst *{animation:none!important}',
    '@media (prefers-reduced-motion:reduce){.row .emo{animation:none!important}}',
    '.empty{padding:2px 10px 6px 28px;color:#6b7d90}',
    '.filters{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:0 10px 6px 24px}',
    '.filters.none{display:none}',
    '.chip{cursor:pointer;padding:2px 8px;border-radius:10px;background:#1f2b38;border:1px solid #2f3d4c;color:#c9d6e3;font-size:11px;white-space:nowrap;user-select:none}',
    '.chip:hover{border-color:#8fa3b8}',
    '.chip.on{background:#d29922;border-color:#d29922;color:#111;font-weight:600}',
    '.chip.zero-g{opacity:.6}',
    '.flabel{color:#8fa3b8;font-size:11px}',
    '.fsel{flex:1;min-width:0;max-width:100%;background:#1f2b38;color:#e6edf3;border:1px solid #2f3d4c;border-radius:4px;padding:3px 4px;font-size:11px;cursor:pointer}',
    '.fsel.on{border-color:#6e7bf2;box-shadow:0 0 0 1px #6e7bf2}',
    '.fsel option{background:#16202b;color:#e6edf3}',
    '.fclear{cursor:pointer;color:#8fa3b8;padding:0 4px;font-size:12px}',
    '.fclear:hover{color:#e6edf3}',
    '.status{padding:8px 10px;color:#8fa3b8}',
    '.foot{padding:4px 10px 6px;color:#6b7d90;font-size:11px;border-top:1px solid #2f3d4c}',
    '.flink{display:block;margin-top:4px;cursor:pointer;color:#58a6ff}',
    '.flink:hover{text-decoration:underline}',
    '.panel.fb-open{min-height:440px}',
    '.fbk{position:absolute;inset:0;z-index:8;display:none;overflow:auto;background:rgba(10,16,22,.88);border-radius:inherit}',
    '.fbk.show{display:block}',
    '.fbk .box{margin:10px;padding:12px;display:flex;flex-direction:column;gap:8px;background:#1f2b38;border:1px solid #2f3d4c;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.45)}',
    '.fbk h3{margin:0;font-size:14px;color:#e6edf3}',
    '.fbk .types{display:flex;gap:6px}',
    '.fbk .type{flex:1;cursor:pointer;text-align:center;padding:7px 4px;border:1px solid #2f3d4c;border-radius:6px;background:#16202b;color:#c9d6e3;user-select:none}',
    '.fbk .type.on{border-color:#1f6feb;background:#13294b;color:#fff;font-weight:600}',
    '.fbk textarea{width:100%;min-height:110px;resize:vertical;background:#16202b;color:#e6edf3;border:1px solid #2f3d4c;border-radius:6px;padding:8px;font-size:12px;line-height:1.4;outline:none}',
    '.fbk textarea:focus{border-color:#1f6feb}',
    '.fbk textarea::placeholder{color:#6b7d90}',
    '.fbk label{display:flex;gap:6px;align-items:flex-start;color:#c9d6e3;font-size:11.5px;cursor:pointer}',
    '.fbk pre{margin:0;max-height:110px;overflow:auto;white-space:pre-wrap;word-break:break-word;background:#16202b;border:1px solid #2f3d4c;border-radius:6px;padding:6px 8px;color:#8fa3b8;font:11px Consolas,"Courier New",monospace}',
    '.fbk .hint{color:#8fa3b8;font-size:11px;line-height:1.4}',
    '.fbk .btns{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}',
    '.fbk button{border:0;border-radius:5px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;background:#2f3d4c;color:#e6edf3}',
    '.fbk button.pri{background:#1f6feb;color:#fff}',
    '.fbk button:disabled{opacity:.45;cursor:default}',
    '.fbk .msg{color:#7ee787;font-size:11.5px;line-height:1.4}',
    '.fbk .msg.err{color:#ff7b72}',
    '.toasts{position:fixed;right:16px;bottom:calc(24px + 60vh + 12px);display:flex;flex-direction:column;gap:6px;width:380px;z-index:2147483647}',
    '.panel.min ~ .toasts{bottom:72px}',
    '.panel.float ~ .toasts{left:8px;right:8px;bottom:8px;width:auto}',
    '.panel.float.min ~ .toasts{display:none}',
    '.toast{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;background:#1f2b38;color:#e6edf3;border:1px solid #2f3d4c;border-left-width:4px;border-radius:6px;box-shadow:0 6px 16px rgba(0,0,0,.4);font-size:12px}',
    '.toast .x{margin-left:auto;cursor:pointer;color:#8fa3b8}',
    '.t-canal{border-left-color:#e5534b}.t-pausa{border-left-color:#d29922}.t-habilidad{border-left-color:#6e7bf2}.t-info{border-left-color:#8fa3b8}',
    '.t-vm{border-left-color:#1f9fb4}.t-vmwarn{border-left-color:#d29922;background:#3a2f12}.t-vmlate{border-left-color:#e5534b;background:#3a1d1d}',
    '.t-pausalarga{border-left-color:#e5534b;background:#3a1d1d}.t-cola{border-left-color:#db6d28;background:#3a2a12}.t-religa{border-left-color:#2ea043}.t-habilok{border-left-color:#6e7bf2}',
    // ficha do técnico (clique num técnico): canais e habilidades, com os botões para ativar
    '.agc .agh{display:flex;align-items:center;gap:8px}',
    '.agc .agh h3{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.agc .agh .x{cursor:pointer;color:#8fa3b8;padding:0 4px;font-size:14px}',
    '.agc .agh .x:hover{color:#e6edf3}',
    '.agc .fn{color:#8fa3b8;font-size:11px;margin-top:-6px}',
    '.agc .agst{color:#c9d6e3}',
    '.agc .ags{display:flex;flex-direction:column;gap:6px;padding-top:8px;border-top:1px solid #2f3d4c}',
    '.agc .agt{font-weight:600;color:#c9d6e3}',
    '.agc .chs{display:flex;flex-wrap:wrap;gap:4px}',
    '.agc .ch{padding:2px 8px;border-radius:10px;font-size:11px;border:1px solid #2f3d4c;background:#16202b;color:#c9d6e3}',
    '.agc .ch.off{border-color:#e5534b;color:#ff7b72}',
    '.agc .ags > button{align-self:flex-start}',
    '.agc .agsk{display:flex;flex-direction:column;max-height:260px;overflow:auto;border:1px solid #2f3d4c;border-radius:6px;background:#16202b}',
    '.agc .skr{display:flex;align-items:center;gap:6px;padding:4px 8px;font-size:11.5px;color:#c9d6e3}',
    '.agc .skr + .skr{border-top:1px solid #1f2b38}',
    '.agc .skr .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.agc .skr .lv{color:#8fa3b8}',
    '.agc .skr .ok{color:#7ee787;font-size:11px}',
    '.agc .skr.off .nm{color:#ff7b72}',
    '.agc .skr button{padding:2px 10px;font-size:11px;background:#6e7bf2;color:#fff}',
    '.agc .agconf{display:flex;flex-wrap:wrap;align-items:center;gap:6px;color:#ffd866}',
    '.res{cursor:pointer}.res:hover{background:#1f2b38}',
    '.rep .sum{margin:0;max-height:240px;white-space:pre-wrap;word-break:break-word;background:#16202b;border:1px solid #2f3d4c;border-radius:6px;padding:8px;color:#c9d6e3;font-size:11.5px;line-height:1.45}',
    '.rep .dl{display:flex;flex-direction:column;gap:6px}',
    '.rep .dl button{text-align:left}'
  ].join('\n');

  // filter: 'chips' = um botão por grupo (poucos grupos); 'select' = lista suspensa (muitos grupos, nomes longos)
  // hideZero: a pílula do cabeçalho só aparece quando há algo
  var SECTIONS = [
    { kind: 'cola', title: 'Llamadas en cola sin técnicos libres', pill: true, hideZero: true, pillTitle: 'Colas con llamadas esperando y ningún técnico libre' },
    { kind: 'canal', title: 'En Listo con canal desconectado', pill: true },
    { kind: 'libre', title: 'Listos y disponibles', pill: true },
    { kind: 'pausa', title: 'En pausa', pill: true, filter: 'chips' },
    { kind: 'historial', title: 'Pausas finalizadas hoy', pill: false },
    { kind: 'habilidad', title: 'Con habilidades inactivas', pill: true, filter: 'select' }
  ];
  // Mudanças feitas pela ficha dos técnicos (e simulações da fase 2). Sem fase 2, só aparece quando há alguma.
  SECTIONS.push({ kind: 'cambios', title: RELIGAR ? 'Cambios desde el panel y simulación (hoy)' : 'Cambios hechos hoy desde el panel', pill: false, hideEmpty: !RELIGAR });
  // Acordos configurados: seção no topo, com a pílula dos correios de voz pendentes (só aparece quando há).
  if (ACUERDOS.length) {
    SECTIONS.unshift({
      kind: 'acuerdo', pill: true, hideZero: true,
      title: 'Acuerdo ' + ACUERDOS.map(function (a) { return a.nombre; }).join(', ') + ': llamadas y buzones de voz',
      pillTitle: 'Buzones de voz pendientes · acuerdo ' + ACUERDOS.map(function (a) { return a.nombre; }).join(', ')
    });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function headButton(name, onClick) {
    var b = el('span', 'hbtn b-' + name);
    b.addEventListener('click', function (ev) { ev.stopPropagation(); onClick(); });
    return b;
  }

  function buildUi() {
    host = document.createElement('div');
    host.id = 'vigia-five9-host';
    document.body.appendChild(host);
    shadow = host.attachShadow({ mode: 'open' });
    var style = el('style'); style.textContent = CSS; shadow.appendChild(style);

    els.panel = el('div', 'panel' + (mem.ui.min ? ' min' : '') + (mem.ui.noAnim ? ' still' : ''));
    var head = els.head = el('div', 'head');
    els.title = el('span', 'title', 'Vigía Five9');
    head.appendChild(els.title);
    els.ticker = el('span', 'ticker');
    head.appendChild(els.ticker);
    els.pills = {};
    SECTIONS.forEach(function (s) {
      if (!s.pill) return;
      var p = el('span', 'pill zero', '0'); p.title = s.pillTitle || s.title; els.pills[s.kind] = p; head.appendChild(p);
    });
    els.animBtn = headButton('anim', function () {
      mem.ui.noAnim = !mem.ui.noAnim; saveUi();
      els.panel.classList.toggle('still', !!mem.ui.noAnim);
      if (mem.ui.noAnim) resetBurst();
      updateButtons();
    });
    els.soundBtn = headButton('sound', function () { mem.ui.mute = !mem.ui.mute; saveUi(); ensureAudio(); updateButtons(); if (!mem.ui.mute) playSound('chime', true); });
    els.minBtn = headButton('min', toggleMin);
    els.floatBtn = headButton('float', function () { if (floatWin) closeFloat(); else openFloat(); });
    els.fbBtn = headButton('feedback', openFeedback);
    els.fbBtn.textContent = '📝';
    els.fbBtn.title = 'Enviar un fallo o una sugerencia';
    [els.fbBtn, els.animBtn, els.soundBtn, els.minBtn, els.floatBtn].forEach(function (b) { head.appendChild(b); });
    head.addEventListener('click', toggleMin);
    els.panel.appendChild(head);

    els.body = el('div', 'body');
    els.banner = el('div', 'banner');
    els.banner.appendChild(el('span', null, 'La ventana flotante se cerró porque la página se recargó.'));
    var reopen = el('button', null, 'Reabrir ventana');
    reopen.addEventListener('click', function (ev) { ev.stopPropagation(); openFloat(); });
    els.banner.appendChild(reopen);
    els.body.appendChild(els.banner);
    buildSearch();
    els.status = el('div', 'status', 'Esperando los datos de Five9…');
    els.body.appendChild(els.status);
    els.lists = {};
    els.secHeads = {};
    els.filters = {};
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
      els.body.appendChild(h);
      if (s.filter) {
        // barra fixa entre o título e a lista: só é refeita quando os grupos ou os números mudam
        els.filters[s.kind] = { bar: el('div', 'filters none'), mode: s.filter, sig: null };
        els.body.appendChild(els.filters[s.kind].bar);
      }
      if (s.kind === 'cambios' && RELIGAR) { els.relBar = el('div', 'relbar'); els.body.appendChild(els.relBar); updateRelBar(); }
      els.body.appendChild(list);
      applySection(s.kind);
    });
    els.foot = el('div', 'foot');
    els.footText = el('span');
    els.foot.appendChild(els.footText);
    var repLink = el('span', 'flink', '📊 Informe del día (Excel)');
    repLink.title = 'Resumen del día y descarga de pausas' + (ACUERDOS.length ? ', buzones de voz y llamadas por día' : '') + ' y cambios hechos desde el panel';
    repLink.addEventListener('click', openDayReport);
    els.foot.appendChild(repLink);
    var fbLink = el('span', 'flink', '📝 ¿Algo falla o tienes una idea? Envíanos un comentario');
    fbLink.addEventListener('click', openFeedback);
    els.foot.appendChild(fbLink);
    els.body.appendChild(els.foot);
    els.panel.appendChild(els.body);
    els.burst = el('div', 'burst');
    els.panel.appendChild(els.burst);
    buildFeedback();
    buildDayReport();
    buildAgentCard();
    shadow.appendChild(els.panel);

    els.toasts = el('div', 'toasts');
    shadow.appendChild(els.toasts);
    updateButtons();
  }

  // ---------- busca de técnico (por nome ou por habilidade) ----------
  // A caixa é fixa (não é refeita a cada leitura), para não perder o foco nem o texto digitado.
  function buildSearch() {
    var bar = els.search = el('div', 'search');
    var input = els.searchInput = el('input');
    input.type = 'text';
    input.placeholder = '🔎 Buscar técnico o habilidad…';
    input.title = 'Escribe parte del nombre del técnico o de una habilidad (cola). Esc borra la búsqueda.';
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('spellcheck', 'false');
    // as teclas não podem chegar aos atalhos de teclado da página do Five9
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { input.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
    input.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') setQuery(''); });
    input.addEventListener('input', function () { setQuery(input.value, true); });
    var clear = el('span', 'sx', '✕');
    clear.title = 'Borrar la búsqueda';
    clear.addEventListener('click', function () { setQuery(''); input.focus(); });
    bar.appendChild(input);
    bar.appendChild(clear);
    els.body.appendChild(bar);
    els.results = el('div', 'results');
    els.results.style.display = 'none';
    els.body.appendChild(els.results);
  }

  function setQuery(q, fromInput) {
    mem.query = q || '';
    if (!fromInput) els.searchInput.value = mem.query;
    els.search.classList.toggle('has', !!mem.query);
    mem.expanded = {};
    renderSearch(mem.lastSnap);
    if (mem.query) els.body.scrollTop = 0;
  }

  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  function sortSkills(list) {
    return list.slice().sort(function (x, y) {
      return (y.active !== false) - (x.active !== false) || (x.level || 99) - (y.level || 99) || String(x.name || x.id).localeCompare(String(y.name || y.id), 'es');
    });
  }

  // Texto da dica com as habilidades de um técnico (nome em qualquer seção)
  function skillsTip(a) {
    var sk = ((a && a.skills) || []).filter(Boolean);
    if (!sk.length) return 'Sin habilidades asignadas';
    var on = sk.filter(function (s) { return s.active !== false; }), off = sk.filter(function (s) { return s.active === false; });
    var fmt = function (s) { return (s.name || s.id) + (s.level ? ' (prioridad ' + s.level + ')' : ''); };
    return 'Habilidades activas (' + on.length + '):\n' + (on.length ? sortSkills(on).map(fmt).join('\n') : '—') +
      (off.length ? '\n\nInactivas (' + off.length + '):\n' + sortSkills(off).map(fmt).join('\n') : '');
  }

  // Estado de um técnico, em uma linha, para os resultados da busca
  function describeAgent(id, snap) {
    var v = snap.vals[id], st = snap.status[id];
    if (!v || !st || st.kind === 'off') return { emoji: '⚫', text: 'Desconectado', since: st && st.at, order: 3 };
    if (st.kind === 'pause') {
      var r = reasonName(st.rid), ps = pauseStyle(r);
      return { emoji: ps.emoji, anim: ps.anim, text: 'En pausa: ' + r, since: st.since, order: 2 };
    }
    if (v.state === 'ON_CALL') return { emoji: '📞', text: 'En llamada', since: v.onCallStateSince || v.stateSince, order: 1 };
    if (v.state === 'ACW') return { emoji: '📝', text: 'Trabajo posterior a la llamada', since: v.afterCallWorkStateSince || v.stateSince, order: 1 };
    var n = interactions(v);
    if (n.total) return { emoji: '💬', text: 'Listo · atendiendo ' + interactionsText(n), since: v.stateSince, order: 1 };
    if (st.missing && st.missing.length) return { emoji: '🔌', text: 'Listo sin ' + st.missing.map(label).join(', '), since: (mem.channelFirstSeen[id] || {}).at, order: 0 };
    return { emoji: '🟢', text: 'Listo · disponible', since: mem.freeSince[id], order: 0 };
  }

  function renderSearch(snap) {
    var box = els.results;
    if (!box) return;
    var q = norm(mem.query.trim());
    box.textContent = '';
    box.style.display = q ? '' : 'none';
    if (!q) return;
    if (!snap) { box.appendChild(el('div', 'res-h', 'Esperando los datos de Five9…')); return; }
    var now = Date.now();
    var found = [];
    Object.keys(snap.cfg).forEach(function (id) {
      var a = snap.cfg[id];
      var name = agentName(a, id);
      var byName = norm([name, a.fullName, (a.firstName || '') + ' ' + (a.lastName || '')].join(' ')).indexOf(q) >= 0;
      var skills = (a.skills || []).filter(Boolean);
      var hits = skills.filter(function (s) { return norm(s.name || s.id).indexOf(q) >= 0; });
      if (byName || hits.length) found.push({ id: id, a: a, name: name, byName: byName, hits: hits, skills: skills, st: describeAgent(id, snap) });
    });
    found.sort(function (x, y) { return (y.byName - x.byName) || (x.st.order - y.st.order) || x.name.localeCompare(y.name, 'es'); });
    var max = 25;
    var bySkill = found.filter(function (f) { return !f.byName; }).length;
    box.appendChild(el('div', 'res-h', !found.length ? 'Ningún técnico o habilidad coincide con «' + mem.query.trim() + '»'
      : found.length + (found.length === 1 ? ' técnico' : ' técnicos') + (bySkill ? ' (' + bySkill + ' por habilidad)' : '') + (found.length > max ? ' · se muestran ' + max + ': afina la búsqueda' : '')));
    found.slice(0, max).forEach(function (f) {
      var r = el('div', 'res');
      var top = el('div', 'top');
      top.appendChild(el('span', 'emo' + (f.st.anim ? ' a-' + f.st.anim : ''), f.st.emoji));
      var nm = el('span', 'n', f.name);
      nm.title = skillsTip(f.a);
      top.appendChild(nm);
      top.appendChild(el('span', 'd', f.st.text));
      if (f.st.since && f.st.since <= now) top.appendChild(el('span', 't', fmtElapsed(now - f.st.since)));
      r.appendChild(top);
      if (f.a.fullName && norm(f.a.fullName) !== norm(f.name)) r.appendChild(el('div', 'fn', f.a.fullName));
      var box2 = el('div', 'skills');
      var showAll = f.byName || mem.expanded[f.id];
      var list = sortSkills(showAll ? f.skills : f.hits);
      if (!f.skills.length) box2.appendChild(el('span', 'sk none', 'Sin habilidades asignadas'));
      list.forEach(function (s) {
        var hit = f.hits.indexOf(s) >= 0;
        var c = el('span', 'sk' + (s.active === false ? ' off' : '') + (hit ? ' hit' : ''), String(s.name || s.id));
        if (s.level) c.appendChild(el('span', 'lv', 'P' + s.level));
        c.title = (s.active === false ? 'Inactiva' : 'Activa') + (s.level ? ' · prioridad ' + s.level : '');
        box2.appendChild(c);
      });
      if (!showAll && f.skills.length > list.length) {
        var more = el('span', 'sk more', '+' + (f.skills.length - list.length) + ' habilidades más');
        more.title = 'Ver todas las habilidades de ' + f.name;
        more.addEventListener('click', function (ev) { ev.stopPropagation(); mem.expanded[f.id] = true; renderSearch(mem.lastSnap); });
        box2.appendChild(more);
      }
      r.appendChild(box2);
      r.title = 'Clic para abrir la ficha: canales y habilidades';
      r.addEventListener('click', function () { openAgentCard(f.id); });
      box.appendChild(r);
    });
  }

  // ---------- feedback: relatar falhas e sugerir melhorias ----------
  // Formulário dentro do painel. "Enviar por correo" abre o e-mail do coordenador com o relato pronto,
  // para FEEDBACK_EMAIL (config.js do pacote). O texto também vai para a área de transferência.
  function isolateKeys(input) {
    // as teclas não podem chegar aos atalhos de teclado da página do Five9
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { input.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
  }

  function buildFeedback() {
    var o = els.fb = el('div', 'fbk');
    var box = el('div', 'box');
    box.appendChild(el('h3', null, '📝 Enviar un fallo o una sugerencia'));
    var types = el('div', 'types');
    els.fbTypes = {};
    [['fallo', '🐞 Algo falla'], ['sugerencia', '💡 Tengo una idea']].forEach(function (t) {
      var b = el('span', 'type', t[1]);
      b.addEventListener('click', function () { setFbType(t[0]); });
      els.fbTypes[t[0]] = b;
      types.appendChild(b);
    });
    box.appendChild(types);
    var ta = els.fbText = el('textarea');
    ta.setAttribute('spellcheck', 'true');
    isolateKeys(ta);
    ta.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeFeedback(); });
    ta.addEventListener('input', updateFeedback);
    box.appendChild(ta);
    var lab = el('label');
    var cb = els.fbDiag = el('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.addEventListener('change', updateFeedback);
    lab.appendChild(cb);
    lab.appendChild(el('span', null, 'Incluir datos técnicos (versión, navegador, totales del panel y errores). No incluye nombres de técnicos.'));
    box.appendChild(lab);
    els.fbPre = el('pre');
    box.appendChild(els.fbPre);
    els.fbHint = el('div', 'hint');
    box.appendChild(els.fbHint);
    var btns = el('div', 'btns');
    var cancel = el('button', null, 'Cerrar');
    cancel.addEventListener('click', closeFeedback);
    els.fbCopy = el('button', null, 'Copiar texto');
    els.fbCopy.title = 'Copia el mensaje para pegarlo en un correo, en Teams o donde prefieras';
    els.fbCopy.addEventListener('click', function () { sendFeedback(false); });
    els.fbSend = el('button', 'pri', '✉️ Enviar por correo');
    els.fbSend.addEventListener('click', function () { sendFeedback(true); });
    [cancel, els.fbCopy, els.fbSend].forEach(function (b) { btns.appendChild(b); });
    box.appendChild(btns);
    els.fbMsg = el('div', 'msg');
    box.appendChild(els.fbMsg);
    o.appendChild(box);
    els.panel.appendChild(o);
  }

  function openFeedback() {
    if (mem.ui.min) toggleMin();
    if (els.rep) els.rep.classList.remove('show');
    closeAgentCard();
    els.panel.classList.add('fb-open');
    els.fb.classList.add('show');
    els.fbMsg.textContent = '';
    setFbType(mem.fbType || 'fallo');
    setTimeout(function () { try { els.fbText.focus(); } catch (e) { /* ignore */ } }, 0);
  }

  function closeFeedback() {
    els.fb.classList.remove('show');
    els.panel.classList.remove('fb-open');
    if (mem.fbDone) { els.fbText.value = ''; mem.fbDone = false; mem.fbType = null; }
  }

  function setFbType(t) {
    mem.fbType = t;
    Object.keys(els.fbTypes).forEach(function (k) { els.fbTypes[k].classList.toggle('on', k === t); });
    els.fbText.placeholder = t === 'sugerencia'
      ? 'Cuéntanos tu idea: qué te gustaría ver en el panel y para qué te ayudaría.'
      : 'Cuéntanos qué pasó: qué estabas haciendo, qué esperabas ver y qué viste. Si puedes, indica la hora y el técnico afectado.';
    updateFeedback();
  }

  function updateFeedback() {
    var ok = els.fbText.value.trim().length >= 3;
    els.fbSend.disabled = !ok;
    els.fbCopy.disabled = !ok;
    els.fbPre.style.display = els.fbDiag.checked ? '' : 'none';
    els.fbPre.textContent = diagnostics();
    els.fbHint.textContent = (FEEDBACK_EMAIL
      ? 'Se abrirá tu correo con el mensaje listo para ' + FEEDBACK_EMAIL + '. Solo tienes que revisarlo y pulsar Enviar.'
      : 'No hay un destinatario configurado: se abrirá tu correo sin destinatario y tendrás que escribir la dirección.') +
      (mem.fbType === 'fallo' ? ' Si es un fallo, una captura de pantalla ayuda mucho: Win+Mayús+S y pégala en el correo.' : '');
  }

  function browserName() {
    var ua = navigator.userAgent, m;
    var name = (m = ua.match(/Edg\/(\d+)/)) ? 'Edge ' + m[1]
      : (m = ua.match(/OPR\/(\d+)/)) ? 'Opera ' + m[1]
      : (m = ua.match(/Firefox\/(\d+)/)) ? 'Firefox ' + m[1]
      : (m = ua.match(/Chrome\/(\d+)/)) ? 'Chrome ' + m[1] : 'otro';
    var os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
    return name + (os ? ' · ' + os : '');
  }

  // Dados técnicos do relato: só versões, modo do painel, totais e erros. Nenhum nome de técnico.
  function diagnostics() {
    var s = mem.lastSnap, w = activeWin();
    var lines = [
      'Vigía Five9 ' + VERSION + ' · ' + new Date().toLocaleString('es-ES'),
      'Navegador: ' + browserName(),
      'Panel: ' + (floatWin ? (floatIsPip ? 'ventana flotante' : 'ventana aparte') : 'en la página') + ' (' + w.innerWidth + '×' + w.innerHeight + ')' +
        ' · sonido ' + (mem.ui.mute ? 'no' : 'sí') + ' · animaciones ' + (mem.ui.noAnim ? 'no' : 'sí') +
        ' · filtros ' + ((mem.ui.filtro_pausa || mem.ui.filtro_habilidad) ? 'activos' : 'ninguno'),
      s ? 'Five9: ' + s.loggedIn + ' conectados · ' + s.free.length + ' disponibles · ' + s.busy + ' atendiendo · ' + s.pauses.length + ' en pausa · ' +
        s.channels.length + ' sin canal · ' + s.skills.length + ' con habilidades inactivas · ' + mem.history.length + ' pausas finalizadas hoy'
        : 'Five9: sin datos todavía',
      'Errores recientes: ' + (mem.errors.length ? mem.errors.map(function (e) { return fmtClock(e.at) + ' ' + e.msg; }).join(' | ') : 'ninguno')
    ];
    var extra = [];
    if (s) {
      extra.push('Pausas sobre el límite ahora: ' + s.pauses.filter(function (p) { return p.over; }).length +
        ' · colas sin técnicos libres: ' + mem.queues.length);
    }
    if (ACUERDOS.length) {   // só números: sem nomes de cliente, campanha nem telefones
      extra.push('Acuerdos: ' + ACUERDOS.length + ' · campañas encontradas ' + ACUERDOS.map(function (a) { return a.campaigns.length; }).join('/') +
        ' · buzones de voz hoy ' + Object.keys(mem.vm.items).length + ' (pendientes ' + vmOpenItems(false).length + ')' +
        ' · colas conocidas ' + ((mem.catalog.fixedSkills || []).length + mem.vm.learned.length) +
        (mem.vm.lastOkAt ? ' · revisado ' + new Date(mem.vm.lastOkAt).toLocaleTimeString('es-ES') : '') +
        (mem.vm.error || mem.catalog.error ? ' · error: ' + (mem.vm.error || mem.catalog.error) : ''));
    }
    var cc = changeCounts();
    extra.push('Cambios desde el panel hoy: ' + cc.canales + ' canales conectados, ' + cc.habilidades + ' activaciones de habilidades, ' + cc.errores + ' errores' +
      (RELIGAR ? ' · simulación de la fase 2: ' + (relMode() === 'sim' ? 'activa' : 'apagada') + ', ' + cc.sim + ' simulados' : ''));
    Array.prototype.splice.apply(lines, [4, 0].concat(extra));
    return lines.join('\n');
  }

  function buildReport() {
    var type = mem.fbType === 'sugerencia' ? 'Sugerencia' : 'Fallo';
    var desc = els.fbText.value.trim();
    var first = desc.split(/\r?\n/)[0];
    var subject = '[Vigía Five9] ' + type + ': ' + (first.length > 60 ? first.slice(0, 57) + '…' : first);
    var body = 'Tipo: ' + type + '\n\n' + desc +
      (els.fbDiag.checked ? '\n\n— Datos técnicos (automáticos, sin nombres de técnicos) —\n' + diagnostics() : '');
    return { subject: subject, body: body, text: 'Para: ' + (FEEDBACK_EMAIL || '(escribe la dirección)') + '\nAsunto: ' + subject + '\n\n' + body };
  }

  function copyText(text) {
    var doc = host.ownerDocument, ok = false;
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    doc.body.appendChild(ta);
    ta.select();
    try { ok = doc.execCommand('copy'); } catch (e) { /* sem permissão */ }
    ta.remove();
    try {
      var nav = (doc.defaultView || window).navigator;
      if (nav.clipboard && nav.clipboard.writeText) { nav.clipboard.writeText(text).catch(function () { /* fica a cópia acima */ }); ok = true; }
    } catch (e) { /* ignore */ }
    return ok;
  }

  // Abre o e-mail por um quadro invisível e temporário: a página do Five9 não recebe aviso de saída.
  function openMail(url) {
    var doc = host.ownerDocument;
    var f = doc.createElement('iframe');
    f.style.display = 'none';
    f.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(f);
    try { f.contentWindow.location.href = url; } catch (e) { f.src = url; }
    setTimeout(function () { try { f.remove(); } catch (e) { /* ignore */ } }, 5000);
  }

  function sendFeedback(viaMail) {
    var r = buildReport();
    var copied = copyText(viaMail ? r.body : r.text);
    els.fbMsg.classList.remove('err');
    if (viaMail) {
      var enc = function (s) { return encodeURIComponent(s.replace(/\r?\n/g, '\r\n')); };
      var url = 'mailto:' + FEEDBACK_EMAIL + '?subject=' + enc(r.subject) + '&body=' + enc(r.body);
      // URL muito longa falha em alguns programas de e-mail: manda só o aviso e o texto vai pela área de transferência
      if (url.length > 1900) url = 'mailto:' + FEEDBACK_EMAIL + '?subject=' + enc(r.subject) + '&body=' + enc('El texto completo está copiado: pégalo aquí con Ctrl+V.\n\n');
      openMail(url);
      els.fbMsg.textContent = '✅ Se abrió tu correo con el mensaje listo' + (FEEDBACK_EMAIL ? ' para ' + FEEDBACK_EMAIL : '') + '. Revísalo y pulsa Enviar. ' +
        (copied ? 'Si no se abrió, el texto ya está copiado: pégalo en un correo nuevo con Ctrl+V.' : '');
    } else if (copied) {
      els.fbMsg.textContent = '✅ Texto copiado. Pégalo con Ctrl+V en un correo' + (FEEDBACK_EMAIL ? ' para ' + FEEDBACK_EMAIL : '') + ' o en un mensaje de Teams.';
    } else {
      els.fbMsg.classList.add('err');
      els.fbMsg.textContent = 'No se pudo copiar automáticamente: selecciona el texto del cuadro y cópialo con Ctrl+C.';
    }
    if (viaMail || copied) mem.fbDone = true;   // ao fechar, limpa o texto já enviado
  }

  // ---------- informe do dia: resumo e arquivos CSV para o Excel ----------
  // CSV com ";" e BOM UTF-8, como o Excel em espanhol abre direto. Os telefones saem parcialmente ocultos.
  function buildDayReport() {
    var o = els.rep = el('div', 'fbk rep');
    var box = el('div', 'box');
    box.appendChild(el('h3', null, '📊 Informe del día'));
    els.repSum = el('pre', 'sum');
    box.appendChild(els.repSum);
    var dl = el('div', 'dl');
    els.repBtns = {};
    [['pausas', '⬇️ Pausas de hoy (técnico, tipo, inicio, fin, duración, límite)', true],
      ['buzones', '⬇️ Buzones de voz de hoy (llegada, cola, estado, minutos hasta procesar)', ACUERDOS.length > 0],
      ['dias', '⬇️ Llamadas y buzones de voz por día (acuerdos)', ACUERDOS.length > 0],
      ['cambios', '⬇️ Cambios hechos hoy desde el panel (canales y habilidades)', true]].forEach(function (b) {
      if (!b[2]) return;
      var btn = el('button', null, b[1]);
      btn.addEventListener('click', function () { downloadReport(b[0]); });
      els.repBtns[b[0]] = btn;
      dl.appendChild(btn);
    });
    box.appendChild(dl);
    box.appendChild(el('div', 'hint', 'Se descarga un archivo .csv que se abre con Excel. Los datos son los de este ordenador: las pausas y los buzones de voz desde que el panel está abierto hoy. Los teléfonos salen ocultos en parte.'));
    els.repMsg = el('div', 'msg');
    box.appendChild(els.repMsg);
    var btns = el('div', 'btns');
    var close = el('button', 'pri', 'Cerrar');
    close.addEventListener('click', closeDayReport);
    btns.appendChild(close);
    box.appendChild(btns);
    o.appendChild(box);
    els.panel.appendChild(o);
  }

  function openDayReport() {
    if (mem.ui.min) toggleMin();
    closeFeedback();
    closeAgentCard();
    els.panel.classList.add('fb-open');
    els.rep.classList.add('show');
    els.repMsg.textContent = '';
    els.repSum.textContent = reportSummary();
  }

  function closeDayReport() {
    els.rep.classList.remove('show');
    els.panel.classList.remove('fb-open');
  }

  function pauseRows() {
    // pausas encerradas hoje + as que estão em andamento agora
    var now = Date.now(), list = mem.history.map(function (h) { return { id: h.id, name: h.name, rid: h.rid, start: h.start, end: h.end, next: nextLabel(h) }; });
    ((mem.lastSnap && mem.lastSnap.pauses) || []).forEach(function (p) { list.push({ id: p.id, name: p.name, rid: p.rid, start: p.since, end: null, next: 'en curso' }); });
    return list.map(function (x) {
      var dur = (x.end || now) - x.start, lim = pauseLimit(x.rid);
      x.reason = reasonName(x.rid); x.dur = dur; x.limit = lim; x.over = lim && dur > lim * 60000 ? dur - lim * 60000 : 0;
      return x;
    }).sort(function (a, b) { return a.start - b.start; });
  }

  function reportSummary() {
    var now = Date.now(), lines = [], pr = pauseRows(), done = pr.filter(function (x) { return x.end; });
    var total = 0, over = 0, byType = {}, order = [];
    done.forEach(function (x) {
      total += x.dur; if (x.over) over++;
      if (!byType[x.reason]) { byType[x.reason] = { n: 0, ms: 0 }; order.push(x.reason); }
      byType[x.reason].n++; byType[x.reason].ms += x.dur;
    });
    order.sort(function (a, b) { return byType[b].ms - byType[a].ms; });
    lines.push('Hoy, ' + fmtDate(now) + ' (hasta las ' + fmtClock(now) + ')');
    lines.push('');
    lines.push('Pausas finalizadas: ' + done.length + ' · tiempo total ' + fmtElapsed(total) + (over ? ' · ' + over + ' sobre el límite' : ''));
    order.slice(0, 8).forEach(function (r) { lines.push('  ' + pauseStyle(r).emoji + ' ' + r + ': ' + byType[r].n + ' (' + fmtElapsed(byType[r].ms) + ')'); });
    var nowPause = pr.filter(function (x) { return !x.end; });
    lines.push('En pausa ahora: ' + nowPause.length + (nowPause.filter(function (x) { return x.over; }).length ? ' (' + nowPause.filter(function (x) { return x.over; }).length + ' sobre el límite)' : ''));
    lines.push('Límites: ' + PAUSE_LIMITS.filter(function (p) { return p.min; }).map(function (p) { return p.label + ' ' + p.min + ' min'; }).join(' · '));
    if (mem.queues.length) lines.push('Colas con llamadas esperando y sin técnicos libres ahora: ' + mem.queues.length);
    ACUERDOS.forEach(function (ac, i) {
      var a = mem.acuerdos[i], s = vmDayStats()[i];
      lines.push('');
      lines.push('Acuerdo ' + ac.nombre + ':');
      lines.push('  Llamadas: ' + (a && a.calls.n ? a.calls.total + ' recibidas · ' + a.calls.handled + ' gestionadas · ' + a.calls.abandoned + ' abandonadas (' + (RANGE_ES[a.range] || a.range) + ')' : 'sin datos') +
        (a && a.range !== 'CURRENT_DAY' ? '. Para el día completo, pon el filtro de Five9 en «Día».' : ''));
      lines.push('  Buzones de voz: ' + s.buzones + ' · ' + s.pendientes + ' pendientes' + (s.medidos ? ' · ' + s.aTiempo + ' de ' + s.medidos + ' devueltos a tiempo · media ' + Math.round(s.minutos / s.medidos) + ' min' : ''));
    });
    var cc = changeCounts();
    lines.push('');
    lines.push('Cambios desde el panel: ' + cc.canales + ' veces canales conectados · ' + cc.habilidades + ' veces habilidades activadas' + (cc.errores ? ' · ' + cc.errores + ' errores' : ''));
    if (RELIGAR) lines.push('Simulación de religar canales: ' + (relMode() === 'sim' ? 'activa' : 'apagada') + ' · ' + cc.sim + ' simulados hoy');
    return lines.join('\n');
  }

  function changeCounts() {
    var c = { canales: 0, habilidades: 0, errores: 0, sim: 0 };
    mem.rel.log.forEach(function (r) {
      if (r.result === 'sim') c.sim++;
      else if (r.result === 'error') c.errores++;
      else if (r.result === 'ok' && r.manual) c[r.kind === 'habilidades' ? 'habilidades' : 'canales']++;
    });
    return c;
  }

  function csvCell(v) { v = v == null ? '' : String(v); return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function csvNum(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function maskPhone(n) { var d = String(n || '').replace(/\D/g, ''); return d.length >= 6 ? d.slice(0, 3) + '****' + d.slice(-2) : (d ? '***' : 'oculto'); }

  function reportData(kind) {
    var rows = [], start = dayStart();
    if (kind === 'pausas') {
      rows.push(['Técnico', 'Pausa', 'Fecha', 'Inicio', 'Fin', 'Duración', 'Minutos', 'Límite (min)', 'Minutos sobre el límite', 'Después']);
      pauseRows().forEach(function (x) {
        rows.push([x.name, x.reason, fmtDate(x.start), fmtTime(x.start), x.end ? fmtTime(x.end) : '', fmtElapsed(x.dur), csvNum(x.dur / 60000),
          x.limit || '', x.over ? csvNum(x.over / 60000) : '', x.next]);
      });
    } else if (kind === 'buzones') {
      rows.push(['Acuerdo', 'Fecha', 'Llegada', 'Teléfono (parcial)', 'Cola', 'Estado', 'Procesado por', 'Procesado a las', 'Minutos hasta procesar', 'A tiempo']);
      Object.keys(mem.vm.items).map(function (id) { return mem.vm.items[id]; })
        .filter(function (it) { return !it.demo && it.created >= start; })
        .sort(function (a, b) { return a.created - b.created; })
        .forEach(function (it) {
          var ac = ACUERDOS[it.ac] || {}, measured = it.state === 'PROCESSED' && it.sawOpen && it.doneAt, mins = measured ? (it.doneAt - it.created) / 60000 : null;
          rows.push([ac.nombre, fmtDate(it.created), fmtTime(it.created), maskPhone(it.number), skillName(it.skillId), VM_STATE_ES[it.state] || it.state,
            vmWho(it) || '', it.doneAt && it.sawOpen ? fmtTime(it.doneAt) : '', mins == null ? '' : csvNum(mins),
            mins == null ? '' : (mins <= ac.limiteMin ? 'Sí' : 'No')]);
        });
    } else if (kind === 'dias') {
      rows.push(['Fecha', 'Acuerdo', 'Llamadas recibidas', 'Gestionadas', 'Abandonadas', 'Buzones de voz', 'Medidos', 'Devueltos a tiempo', 'Media hasta procesar (min)']);
      Object.keys(mem.dias).sort().forEach(function (d) {
        (mem.dias[d] || []).forEach(function (r) {
          if (!r) return;
          var p = d.split('-'), c = r.llamadas;
          rows.push([p[2] + '/' + p[1] + '/' + p[0], r.nombre, c ? c.total : '', c ? c.handled : '', c ? c.abandoned : '', r.buzones, r.medidos, r.aTiempo, r.medidos ? csvNum(r.minutos / r.medidos) : '']);
        });
      });
    } else if (kind === 'cambios' || kind === 'religados') {
      rows.push(['Fecha', 'Hora', 'Técnico', 'Acción', 'Canales o habilidades', 'Resultado', 'Error']);
      mem.rel.log.forEach(function (r) {
        var t = changeText(r);
        rows.push([fmtDate(r.at), fmtTime(r.at), r.name, t.action,
          r.kind === 'habilidades' ? (r.skills || []).join(', ') : (r.channels || []).map(label).join(', '),
          r.result === 'sim' ? 'Simulación (no se envió nada)' : r.result === 'error' ? 'Error' : 'Hecho', r.error || '']);
      });
    }
    return rows;
  }

  function downloadReport(kind) {
    var rows = reportData(kind);
    var text = '\ufeff' + rows.map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n') + '\r\n';
    var name = 'vigia-' + kind + '-' + fiveDate(Date.now()) + '.csv';
    try {
      // o download sai pela página do Five9 (também quando o painel está na janela flutuante)
      var url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
      var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 5000);
      els.repMsg.classList.remove('err');
      els.repMsg.textContent = '✅ Descargado: ' + name + ' (' + (rows.length - 1) + (rows.length === 2 ? ' fila' : ' filas') + '). Está en la carpeta de descargas del navegador.';
    } catch (e) {
      els.repMsg.classList.add('err');
      els.repMsg.textContent = 'No se pudo descargar: ' + ((e && e.message) || e);
    }
    return { file: name, rows: rows.length - 1 };
  }

  // ---------- ficha do técnico (clique num técnico em qualquer lista ou na busca) ----------
  // Mostra estado, canais e habilidades, com os botões para conectar os canais que faltam e ativar
  // habilidades inativas. Cobre o painel como o quadro do 📝. É refeita só quando algo muda.
  function buildAgentCard() {
    var o = els.ag = el('div', 'fbk agc');
    o.addEventListener('click', function (ev) { if (ev.target === o) closeAgentCard(); });   // clique fora da caixa fecha
    els.agBox = el('div', 'box');
    o.appendChild(els.agBox);
    els.panel.appendChild(o);
  }

  function openAgentCard(id, rowKey) {
    if (!id) return;
    if (mem.ui.min) toggleMin();
    closeFeedback();
    if (els.rep) els.rep.classList.remove('show');
    mem.ag = { id: String(id), rowKey: rowKey || null, pending: null, msg: null, err: false, confirmAll: false, sig: null };
    els.panel.classList.add('fb-open');
    els.ag.classList.add('show');
    renderAgentCard(true);
    els.ag.scrollTop = 0;
  }

  function closeAgentCard() {
    if (!els.ag || !els.ag.classList.contains('show')) return;
    els.ag.classList.remove('show');
    els.panel.classList.remove('fb-open');
    mem.ag.id = null;
  }

  function renderAgentCard(force) {
    var ag = mem.ag;
    if (!els.ag || !ag.id || !els.ag.classList.contains('show')) return;
    var av = agentView(ag.id);
    var sig = JSON.stringify([av && [av.st.text, av.st.since, av.kind, av.onCall, av.channels, av.skills], ag.pending, ag.msg, ag.err, ag.confirmAll, !!mem.seen[ag.rowKey]]);
    if (!force && sig === ag.sig) return;
    ag.sig = sig;
    var box = els.agBox;
    box.textContent = '';
    var closeBtn = function () { var b = el('button', 'pri', 'Cerrar'); b.addEventListener('click', closeAgentCard); return b; };
    if (!av) {
      box.appendChild(el('h3', null, 'Técnico no encontrado'));
      box.appendChild(el('div', 'hint', 'Ya no aparece en tu vista de Five9.'));
      var bb = el('div', 'btns'); bb.appendChild(closeBtn()); box.appendChild(bb);
      return;
    }
    var head = el('div', 'agh');
    head.appendChild(el('span', 'emo' + (av.st.anim ? ' a-' + av.st.anim : ''), av.st.emoji));
    head.appendChild(el('h3', null, av.name));
    var x = el('span', 'x', '✕'); x.title = 'Cerrar'; x.addEventListener('click', closeAgentCard);
    head.appendChild(x);
    box.appendChild(head);
    if (av.fullName && norm(av.fullName) !== norm(av.name)) box.appendChild(el('div', 'fn', av.fullName));
    box.appendChild(el('div', 'agst', av.st.text + (av.st.since && av.st.since <= Date.now() ? ' · desde las ' + fmtClock(av.st.since) : '')));

    // Canais do cadastro: ✅ conectado, ❌ desconectado
    var cs = el('div', 'ags');
    cs.appendChild(el('div', 'agt', 'Canales'));
    var chips = el('div', 'chs');
    if (!av.channels.length) chips.appendChild(el('span', 'ch', 'Sin canales en su ficha'));
    av.channels.forEach(function (c) {
      var s = el('span', 'ch' + (c.on ? '' : ' off'), (c.on ? '✅ ' : '❌ ') + label(c.ch));
      s.title = c.on ? 'Conectado' : 'Desconectado';
      chips.appendChild(s);
    });
    cs.appendChild(chips);
    var missing = av.channels.filter(function (c) { return !c.on; });
    var block = channelBlock(av);
    if (block) cs.appendChild(el('div', 'hint', block));
    else if (missing.length) {
      var cb = el('button', 'pri', ag.pending === 'canales' ? 'Conectando…' : '🔌 Conectar ' + missing.map(function (c) { return label(c.ch); }).join(', '));
      cb.title = 'Vuelve a conectar en Five9 los canales que le faltan, como «Cambiar de estado». No cambia nada más.';
      cb.disabled = !!ag.pending;
      cb.addEventListener('click', function () { activateChannels(av.id); });
      cs.appendChild(cb);
    } else if (av.channels.length) cs.appendChild(el('div', 'hint', 'Tiene todos sus canales conectados.'));
    box.appendChild(cs);

    // Habilidades: inativas primeiro, cada uma com "Activar"
    var on = av.skills.filter(function (s) { return s.active; }), off = av.skills.filter(function (s) { return !s.active; });
    var hs = el('div', 'ags');
    hs.appendChild(el('div', 'agt', 'Habilidades · ' + on.length + (on.length === 1 ? ' activa' : ' activas') + (off.length ? ' · ' + off.length + (off.length === 1 ? ' inactiva' : ' inactivas') : '')));
    if (!av.skills.length) hs.appendChild(el('div', 'hint', 'Sin habilidades asignadas.'));
    if (off.length > 1) {
      if (ag.confirmAll) {
        var cf = el('div', 'agconf');
        cf.appendChild(el('span', null, '¿Activar las ' + off.length + ' habilidades inactivas?'));
        var yes = el('button', 'pri', '✔ Sí, activar todas');
        yes.disabled = !!ag.pending;
        yes.addEventListener('click', function () { ag.confirmAll = false; activateSkills(av.id, off.map(function (s) { return s.id; })); });
        var no = el('button', null, 'Cancelar');
        no.addEventListener('click', function () { ag.confirmAll = false; renderAgentCard(true); });
        cf.appendChild(yes); cf.appendChild(no);
        hs.appendChild(cf);
      } else {
        var all = el('button', null, '🧩 Activar todas las inactivas (' + off.length + ')');
        all.disabled = !!ag.pending;
        all.addEventListener('click', function () { ag.confirmAll = true; renderAgentCard(true); });
        hs.appendChild(all);
      }
    }
    if (av.skills.length) {
      var list = el('div', 'agsk');
      sortSkills(off).concat(sortSkills(on)).forEach(function (s) {
        var r = el('div', 'skr' + (s.active ? '' : ' off'));
        var nm = el('span', 'nm', s.name); nm.title = s.name; r.appendChild(nm);
        if (s.level) r.appendChild(el('span', 'lv', 'P' + s.level));
        if (s.active) r.appendChild(el('span', 'ok', 'activa'));
        else {
          var b = el('button', null, ag.pending === 'habilidades' ? '…' : 'Activar');
          b.title = 'Activa esta habilidad en Five9, como «Ver/Editar habilidades». Las demás no cambian.';
          b.disabled = !!ag.pending;
          b.addEventListener('click', function () { activateSkills(av.id, [s.id]); });
          r.appendChild(b);
        }
        list.appendChild(r);
      });
      hs.appendChild(list);
    }
    box.appendChild(hs);

    if (ag.msg) box.appendChild(el('div', 'msg' + (ag.err ? ' err' : ''), ag.msg));
    box.appendChild(el('div', 'hint', av.id === 'demo'
      ? 'Técnico de demostración: los botones no cambian nada en Five9.'
      : 'Los cambios se hacen en Five9 con tu usuario, como «Cambiar de estado» y «Ver/Editar habilidades», y quedan anotados en «Cambios hechos hoy desde el panel». El Vigía nunca desactiva habilidades ni cambia pausas.'));
    var btns = el('div', 'btns');
    if (ag.rowKey) {
      var seen = el('button', null, mem.seen[ag.rowKey] ? '👁️ Quitar «visto»' : '👁️ Marcar como visto');
      seen.title = 'Atenúa la línea en tu panel (solo para ti)';
      seen.addEventListener('click', function () {
        if (mem.seen[ag.rowKey]) delete mem.seen[ag.rowKey]; else mem.seen[ag.rowKey] = true;
        safeTick(); renderAgentCard(true);
      });
      btns.appendChild(seen);
    }
    btns.appendChild(closeBtn());
    box.appendChild(btns);
  }

  function supportsPip() {
    return ('documentPictureInPicture' in window) && loadJson('vigiaFive9.forcePopup', 0) !== 1;
  }

  function updateButtons() {
    var mode = relMode();
    els.title.textContent = 'Vigía Five9' + (mode === 'sim' ? ' · 🧪' : '');
    els.title.title = 'Vigía Five9 \u00b7 solo avisa; cambia algo en Five9 únicamente cuando tú lo pides en la ficha de un técnico' +
      (mode === 'sim' ? '\nSimulación de religar canales activa: solo muestra a quién religaría' : '');
    els.animBtn.textContent = mem.ui.noAnim ? '💤' : '✨';
    els.animBtn.title = mem.ui.noAnim ? 'Animaciones desactivadas: clic para activarlas' : 'Animaciones activadas: clic para desactivarlas';
    els.soundBtn.textContent = mem.ui.mute ? '🔕' : '🔔';
    els.soundBtn.title = mem.ui.mute ? 'Sonido desactivado: clic para activarlo'
      : 'Sonido activado (pausas, pausas largas, colas sin técnicos' + (ACUERDOS.length ? ', buzones de voz' : '') + '): clic para silenciar';
    els.minBtn.textContent = mem.ui.min ? '▢' : '—';
    els.minBtn.title = mem.ui.min ? 'Restaurar' : 'Minimizar';
    els.floatBtn.textContent = floatWin ? '↩' : '⧉';
    els.floatBtn.title = floatWin ? 'Devolver el panel a la página'
      : (supportsPip() ? 'Abrir en una ventana flotante, sobre todas las ventanas' : 'Abrir en una ventana aparte');
    var wantsReopen = !!mem.ui.floatWanted && !floatWin;
    els.floatBtn.classList.toggle('pulse', wantsReopen);
    els.banner.classList.toggle('show', wantsReopen);
  }

  function toggleMin() {
    mem.ui.min = !mem.ui.min; saveUi();
    els.panel.classList.toggle('min', !!mem.ui.min);
    if (mem.ui.min) resetBurst();
    updateButtons();
    fitFloatWindow();
  }

  // Na janela própria, minimizar também encolhe a janela até ficar só a barra do título.
  function fitFloatWindow() {
    if (!floatWin) return;
    try {
      var w = floatWin;
      var frame = Math.max(0, w.outerHeight - w.innerHeight);
      if (mem.ui.min) {
        var headH = Math.ceil(els.head.getBoundingClientRect().height) || 40;
        w.resizeTo(w.outerWidth, headH + frame);
      } else {
        w.resizeTo(w.outerWidth, (mem.ui.floatH || CFG.floatSize.height) + frame);
      }
    } catch (e) { /* o navegador pode recusar o redimensionamento */ }
  }

  function applySection(kind) {
    var closed = !!mem.ui['closed_' + kind];
    els.secHeads[kind].arrow.textContent = closed ? '▸' : '▾';
    els.lists[kind].style.display = closed ? 'none' : '';
    if (els.filters[kind]) els.filters[kind].bar.style.display = closed ? 'none' : '';
    if (kind === 'cambios' && els.relBar) els.relBar.style.display = closed ? 'none' : '';
  }

  // ---------- fase 2: simulação de religar canais (Apagado ou Simulación) ----------
  function updateRelBar() {
    var bar = els.relBar;
    if (!bar) return;
    var mode = relMode();
    bar.textContent = '';
    bar.appendChild(el('span', 'flabel', 'Simular religar canales:'));
    [['off', '⏹ Apagado'], ['sim', '🧪 Simulación']].forEach(function (m) {
      var c = el('span', 'chip' + (mode === m[0] ? ' on rel-' + m[0] : ''), m[1]);
      c.addEventListener('click', function (ev) { ev.stopPropagation(); setRelMode(m[0]); });
      bar.appendChild(c);
    });
    bar.appendChild(el('div', 'rhint', mode === 'sim'
      ? 'Simulación: anota a quién religaría los canales, sin cambiar nada en Five9. Para conectarlos de verdad, haz clic en el técnico.'
      : 'Apagado. Para conectar los canales de un técnico, haz clic en él y usa su ficha.'));
  }

  function setRelMode(m) {
    if (m === 'sim') mem.ui.religar = 'sim'; else delete mem.ui.religar;
    saveUi();
    updateRelBar();
    updateButtons();
    safeTick();
  }

  // ---------- filtros (En pausa: por tipo de pausa; habilidades: por habilidade) ----------
  // Cada linha traz em it.groups os grupos a que pertence. O filtro escolhido fica guardado em
  // ui.filtro_{kind} e só muda a lista: avisos, sons e totais do cabeçalho continuam com todos.
  function filterRows(kind, items) {
    var f = els.filters[kind];
    if (!f) return items;
    var counts = {}, order = [], emojiOf = {};
    items.forEach(function (it) {
      (it.groups || []).forEach(function (g) {
        if (!(g in counts)) { counts[g] = 0; order.push(g); emojiOf[g] = g === OVER_GROUP ? '⏱️' : (it.groupEmoji || ''); }
        counts[g]++;
      });
    });
    order.sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b, 'es'); });
    var sel = mem.ui['filtro_' + kind] || null;
    if (sel && !(sel in counts)) { counts[sel] = 0; order.push(sel); }   // ninguém nesse grupo agora: o filtro continua visível para poder tirá-lo
    updateFilterBar(kind, order, counts, emojiOf, sel, items.length);
    return sel ? items.filter(function (it) { return (it.groups || []).indexOf(sel) >= 0; }) : items;
  }

  function setFilter(kind, value) {
    if (value) mem.ui['filtro_' + kind] = value; else delete mem.ui['filtro_' + kind];
    saveUi();
    safeTick();
  }

  function updateFilterBar(kind, order, counts, emojiOf, sel, total) {
    var f = els.filters[kind];
    var sig = JSON.stringify([order, order.map(function (g) { return counts[g]; }), sel, total]);
    if (f.sig === sig) return;
    f.sig = sig;
    var bar = f.bar;
    bar.textContent = '';
    bar.classList.toggle('none', order.length < 2 && !sel);   // um grupo só: filtrar não ajuda
    if (f.mode === 'chips') {
      var all = el('span', 'chip' + (sel ? '' : ' on'), 'Todas · ' + total);
      all.title = 'Mostrar todas las pausas';
      all.addEventListener('click', function () { setFilter(kind, null); });
      bar.appendChild(all);
      order.forEach(function (g) {
        var c = el('span', 'chip' + (g === sel ? ' on' : '') + (counts[g] ? '' : ' zero-g'), (emojiOf[g] ? emojiOf[g] + ' ' : '') + g + ' · ' + counts[g]);
        c.title = g === sel ? 'Quitar el filtro' : 'Mostrar solo: ' + g;
        c.addEventListener('click', function () { setFilter(kind, g === sel ? null : g); });
        bar.appendChild(c);
      });
    } else {
      bar.appendChild(el('span', 'flabel', 'Filtrar:'));
      var s = el('select', 'fsel' + (sel ? ' on' : ''));
      var o0 = el('option', null, 'Todas las habilidades (' + total + ' técnicos)');
      o0.value = '';
      s.appendChild(o0);
      order.forEach(function (g) {
        var o = el('option', null, g + ' (' + counts[g] + ')');
        o.value = g;
        if (g === sel) o.selected = true;
        s.appendChild(o);
      });
      s.title = sel ? 'Solo técnicos con «' + sel + '» inactiva' : 'Mostrar solo los técnicos con una habilidad concreta inactiva';
      s.addEventListener('change', function () { setFilter(kind, s.value || null); });
      bar.appendChild(s);
      if (sel) {
        var x = el('span', 'fclear', '✕');
        x.title = 'Quitar el filtro';
        x.addEventListener('click', function () { setFilter(kind, null); });
        bar.appendChild(x);
      }
    }
  }

  function render(snap) {
    els.status.style.display = 'none';
    var now = Date.now();
    var rows = {
      cola: mem.queues.map(function (q) {
        return {
          key: 'q|' + q.id + '|' + q.since, emoji: '📞', anim: 'pulse', name: q.name, cls: 'wrap',
          detail: q.calls + (q.calls === 1 ? ' llamada esperando' : ' llamadas esperando') + ' · ' + queueTeam(q.b),
          time: fmtElapsed(now - q.since),
          tip: 'Sin ningún técnico libre para llamadas desde las ' + fmtClock(q.since) + ' (según el Vigía).' + (q.callbacks ? '\nDevoluciones de llamada en cola: ' + q.callbacks : '') +
            '\nSolo se avisan las colas que atiende algún técnico de tu vista.'
        };
      }),
      canal: snap.channels.map(function (c) {
        return { id: c.id, key: 'c|' + c.id + '|' + c.key, emoji: '🔌', name: c.name, detail: 'sin ' + c.missing.map(label).join(', ') + (c.onCall ? ' (en llamada)' : '') + relNote(c), time: fmtElapsed(now - c.since) };
      }),
      // livres há mais tempo primeiro
      libre: snap.free.slice().sort(function (a, b) { return a.since - b.since; }).map(function (x) {
        return {
          id: x.id, key: 'l|' + x.id + '|' + x.since, emoji: '🟢', name: x.name, detail: 'libre desde las ' + fmtClock(x.since), time: fmtElapsed(now - x.since),
          tip: 'En Listo, sin ninguna interacción y con todos sus canales: ' + x.channels.map(label).join(', ')
        };
      }),
      pausa: snap.pauses.slice().sort(function (a, b) { return a.since - b.since; }).map(function (p) {
        var reason = reasonName(p.rid), st = pauseStyle(reason), lim = pauseLimit(p.rid), dur = now - p.since;
        var over = lim && dur >= lim * 60000;
        return {
          id: p.id, key: 'p|' + p.id + '|' + p.key, emoji: st.emoji, anim: st.anim, name: p.name, cls: over ? 'over' : null,
          detail: reason + (over ? ' · ⏱️ +' + Math.floor((dur - lim * 60000) / 60000) + ' min' : ''), time: fmtElapsed(dur),
          groups: over ? [reason, OVER_GROUP] : [reason], groupEmoji: st.emoji,
          tip: 'En pausa desde las ' + fmtClock(p.since) + (p.restartedAt ? ' (Five9 reinició el contador a las ' + fmtClock(p.restartedAt) + ')' : '') + reasonOrigNote(p.rid) +
            (lim ? '\nLímite de ' + reason + ': ' + lim + ' min' + (over ? ' · ⏱️ ' + Math.floor((dur - lim * 60000) / 60000) + ' min sobre el límite' : '') : '\nSin límite de tiempo para este tipo de pausa')
        };
      }),
      historial: mem.history.slice(-CFG.historyShow).reverse().map(function (h) {
        var reason = reasonName(h.rid), lim = pauseLimit(h.rid), dur = h.end - h.start, over = lim && dur > lim * 60000;
        return {
          id: h.id, key: 'h|' + h.id + '|' + h.start, emoji: pauseStyle(reason).emoji, name: h.name, cls: over ? 'h-over' : null,
          detail: reason + ' → ' + nextLabel(h),
          time: fmtElapsed(dur),
          tip: reason + ' de ' + fmtClock(h.start) + ' a ' + fmtClock(h.end) + ' (' + fmtElapsed(dur) + ')' + reasonOrigNote(h.rid) +
            (over ? '\n⏱️ ' + Math.floor((dur - lim * 60000) / 60000) + ' min sobre el límite de ' + lim + ' min' : '')
        };
      }),
      cambios: relRows(),
      habilidad: snap.skills.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) {
        var names = s.skills.map(String).filter(function (n, i, a) { return a.indexOf(n) === i; });
        return { id: s.id, key: 's|' + s.id + '|' + s.key, emoji: '🧩', name: s.name, detail: s.skills.length + ' inactiva(s): ' + s.skills.join(', '), tip: s.skills.join('\n'), groups: names };
      }),
      acuerdo: ACUERDOS.length ? acuerdoRows() : []
    };
    SECTIONS.forEach(function (s) {
      var list = els.lists[s.kind];
      var allItems = rows[s.kind];
      if (s.hideEmpty) {   // seção que só aparece quando tem algo
        var hidden = !allItems.length;
        els.secHeads[s.kind].head.style.display = hidden ? 'none' : '';
        if (hidden) { list.style.display = 'none'; return; }
        applySection(s.kind);
      }
      var items = filterRows(s.kind, allItems);
      var filtered = items !== allItems;
      // acordo: o número é o de correios de voz pendentes (as linhas incluem chamadas e resumo)
      var count = s.kind === 'acuerdo' ? vmOpenItems(true).length : allItems.length;
      var countClass = count ? 'p-' + s.kind : 'zero';
      if (els.pills[s.kind]) {                   // o cabeçalho sempre mostra o total, sem filtro
        els.pills[s.kind].textContent = String(count);
        els.pills[s.kind].className = 'pill ' + countClass + (s.hideZero && !count ? ' hide' : '');
      }
      var total = s.kind === 'historial' ? mem.history.length : count;
      els.secHeads[s.kind].cnt.textContent = filtered ? items.length + ' de ' + total : String(total);
      els.secHeads[s.kind].cnt.className = 'cnt ' + (total ? 'p-' + s.kind : 'zero');
      els.secHeads[s.kind].cnt.title = filtered ? 'Filtro activo: ' + mem.ui['filtro_' + s.kind] : '';
      list.textContent = '';
      if (!items.length) { list.appendChild(el('div', 'empty', filtered ? 'Ningún técnico con este filtro ahora' : 'Ninguno')); return; }
      items.forEach(function (it) {
        var r = el('div', 'row r-' + s.kind + (it.cls ? ' ' + it.cls : '') + (mem.seen[it.key] ? ' seen' : ''));
        if (it.emoji) r.appendChild(el('span', 'emo' + (it.anim ? ' a-' + it.anim : ''), it.emoji));
        var nm = el('span', 'n', it.name);
        if (it.id) nm.title = skillsTip(snap.cfg[it.id]);    // passar o mouse no nome mostra as habilidades
        r.appendChild(nm);
        var d = el('span', 'd', it.detail); if (it.tip) d.title = it.tip; r.appendChild(d);
        if (it.time) r.appendChild(el('span', 't', it.time));
        if (it.id && snap.cfg[it.id]) r.title = 'Clic para abrir la ficha: canales y habilidades';
        r.addEventListener('click', function () {
          if (it.onClick) { it.onClick(); return; }   // linha de ação (ex.: buscar as filas do acordo)
          if (it.id && mem.lastSnap && mem.lastSnap.cfg[it.id]) { openAgentCard(it.id, it.key); return; }   // técnico: abre a ficha
          if (mem.seen[it.key]) delete mem.seen[it.key]; else mem.seen[it.key] = true;
          r.classList.toggle('seen', !!mem.seen[it.key]);
        });
        list.appendChild(r);
      });
    });
    els.footText.textContent = snap.loggedIn + ' técnicos conectados: ' + snap.free.length + ' disponibles, ' + snap.busy + ' atendiendo, ' +
      snap.pauses.length + ' en pausa · actualizado ' + new Date(snap.at).toLocaleTimeString('es-ES') +
      ' · haz clic en un técnico para ver su ficha y conectar sus canales o activar sus habilidades; pasa el ratón por su nombre para ver sus habilidades';
    renderSearch(snap);
    renderAgentCard(false);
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
    var size = { width: mem.ui.floatW || CFG.floatSize.width, height: mem.ui.min ? 48 : (mem.ui.floatH || CFG.floatSize.height) };
    if (supportsPip()) {
      window.documentPictureInPicture.requestWindow(size).then(function (w) { attachFloat(w, true); })
        .catch(function (e) { toast('info', 'No se pudo abrir la ventana flotante: ' + (e && e.message ? e.message : e)); });
      return;
    }
    var w = window.open('', FLOAT_NAME, 'popup=yes,width=' + size.width + ',height=' + size.height);
    if (!w) { toast('info', 'El navegador bloqueó la ventana. Permite las ventanas emergentes para el sitio de Five9 y vuelve a intentarlo.'); return; }
    w.document.open();
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Vigía Five9</title></head><body></body></html>');
    w.document.close();
    attachFloat(w, false);
  }

  function attachFloat(w, isPip) {
    floatWin = w; floatIsPip = isPip;
    var d = w.document;
    d.title = 'Vigía Five9';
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
    resetBurst();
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
    try {
      if (!w.closed) {
        mem.ui.floatW = w.innerWidth;
        if (!mem.ui.min) mem.ui.floatH = w.innerHeight;   // não guardar a altura da janela minimizada
      }
    } catch (e) { /* ignore */ }
    if (!mem.unloading) mem.ui.floatWanted = false;   // fechada pelo coordenador: não pedir para reabrir
    saveUi();
    if (mem.unloading) return;
    els.panel.classList.remove('float');
    host.style.cssText = '';
    document.body.appendChild(host);
    debounceT = null;
    resetBurst();
    startTimer();
    updateButtons();
    safeTick();
  }

  function onPageLeaving() {
    mem.unloading = true;
    setTimeout(function () { mem.unloading = false; }, 3000);   // se a saída for cancelada
    if (floatWin && !floatIsPip) {
      try {
        floatWin.document.body.textContent = 'La página de Five9 se recargó. Usa "Reabrir ventana" en el panel del Vigía.';
        floatWin.document.body.style.cssText = 'margin:0;padding:16px;background:#16202b;color:#c9d6e3;font:13px Segoe UI,Arial';
      } catch (e) { /* ignore */ }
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
    var snap = mem.lastSnap = readSnapshot(f);
    checkPauseLimits(snap);   // antes de raiseEvents: pausas já longas na primeira leitura não avisam
    raiseEvents(snap);
    checkQueues(f, snap);
    ensureRelLog(f.C);        // registro do dia das mudanças feitas pela ficha
    religar(f, snap);
    if (ACUERDOS.length) {
      loadCatalog(f.C);
      mem.acuerdos = readAcuerdos(f);
      maybePollVoicemails(f);
      checkVoicemailTimers();
      recordDays(f.C);
    }
    render(snap);
  }

  function safeTick() {
    if (stopped) return;
    try { tick(); } catch (e) {
      console.warn('[Vigía Five9]', e);
      mem.errors.push({ at: Date.now(), msg: String((e && e.message) || e).slice(0, 140) });   // só a mensagem, para o relato
      if (mem.errors.length > 5) mem.errors.shift();
    }
  }

  function stop() {
    stopped = true;
    stopTimer();
    resetBurst();
    if (tickerT) { clearTimeout(tickerT); tickerT = null; }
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
    var vm = mem.vm;
    return {
      version: VERSION, audio: audioCtx ? audioCtx.state : 'none', mute: !!mem.ui.mute, anim: !mem.ui.noAnim, min: !!mem.ui.min,
      float: floatWin ? (floatIsPip ? 'flotante' : 'aparte') : null, floatWanted: !!mem.ui.floatWanted, baseline: mem.baseline, history: mem.history.length,
      filtros: { pausa: mem.ui.filtro_pausa || null, habilidad: mem.ui.filtro_habilidad || null }, feedbackConfigurado: !!FEEDBACK_EMAIL, errores: mem.errors.length,
      acuerdos: ACUERDOS.map(function (a, i) {
        var r = mem.acuerdos[i];
        return { nombre: a.nombre, campanas: a.campaigns.length, entrantes: a.campaigns.filter(function (c) { return c.type === 'INBOUND'; }).length, llamadas: r ? r.calls.total : null, periodo: r ? r.range : null };
      }),
      buzones: ACUERDOS.length ? {
        hoy: Object.keys(vm.items).length, pendientes: vmOpenItems(true).length, colasVigiladas: vm.watch.length,
        colasConocidas: (mem.catalog.fixedSkills || []).length + vm.learned.length,
        busquedaColas: vm.scan ? { buscando: vm.scan.running, revisadas: vm.scan.done, total: vm.scan.total, encontradas: Object.keys(vm.scan.found).length } : null,
        ultimaLectura: vm.lastOkAt ? new Date(vm.lastOkAt).toLocaleTimeString('es-ES') : null, leyendo: vm.polling, error: vm.error || mem.catalog.error || null
      } : null,
      diasGuardados: Object.keys(mem.dias).length,
      limitesPausa: PAUSE_LIMITS.map(function (p) { return p.label + '=' + p.min; }).join(', '),
      pausasSobreLimite: mem.lastSnap ? mem.lastSnap.pauses.filter(function (p) { return p.over; }).length : null,
      colasSinTecnicos: mem.queues.length,
      cambiosHoy: changeCounts(),
      fichaAbierta: !!mem.ag.id,
      simulacion: RELIGAR ? relMode() : 'no habilitada en el paquete'
    };
  }

  // Demostración (para probar animación y sonido sin esperar a un técnico): __vigiaFive9.demo('WC')
  function demo(reason) {
    reason = reason || 'WC';
    if (/buz[oó]n|voicemail/i.test(reason)) {
      // Buzón de voz de demostración: aparece en la sección del acuerdo y avisa a los avisoMin (en ~20 s).
      if (!ACUERDOS.length) return 'demo: no hay acuerdos configurados';
      var ac = ACUERDOS[0];
      var it = mem.vm.items.demo = { id: 'demo', demo: true, ac: 0, number: '600000000', created: Date.now() - (ac.avisoMin * 60000 - 20000), skillId: 'demo', state: 'QUEUED', sawOpen: true };
      vmEvent('new', it);
      setTimeout(function () { delete mem.vm.items.demo; safeTick(); }, 120000);
      safeTick();
      return 'demo: buzón de voz (se borra en 2 min)';
    }
    if (/l[ií]mite/i.test(reason)) {   // pausa acima do limite
      toast('pausalarga', '⏱️ tecnico.demo lleva 12 min en WC (límite: 10 min) (demostración)');
      burst('⏱️', 'tecnico.demo · 12 min en WC', ['⏱️', '💩']);
      ticker('⏱️ tecnico.demo · 12 min en WC');
      playSound('long', true);
      return 'demo: pausa sobre el límite';
    }
    if (/cola/i.test(reason)) {        // fila sem técnico livre
      toast('cola', '📞 COLA_DEMO: 2 llamadas esperando y ningún técnico libre (4 conectados con la habilidad: 3 atendiendo, 1 en pausa) (demostración)');
      burst('📞', 'COLA_DEMO · 2 en espera', ['📞', '⏳']);
      ticker('📞 COLA_DEMO · 2 en espera');
      playSound('queue', true);
      return 'demo: cola sin técnicos libres';
    }
    if (/ficha/i.test(reason)) {       // ficha de um técnico de demonstração: os botões não enviam nada
      mem.demoAgent = {
        id: 'demo', name: 'tecnico.demo', fullName: 'Técnico de demostración', kind: 'ready', onCall: false,
        st: { emoji: '🔌', text: 'Listo sin Correo de voz, Chat', since: Date.now() - 95000 },
        ready: ['CALL', 'EMAIL'], allowed: ['CALL', 'VOICE_MAIL', 'CHAT', 'EMAIL'],
        channels: [{ ch: 'CALL', on: true }, { ch: 'VOICE_MAIL', on: false }, { ch: 'CHAT', on: false }, { ch: 'EMAIL', on: true }],
        skills: [
          { id: 'd1', name: 'COLA_DEMO_VOZ', level: 1, active: true }, { id: 'd2', name: 'COLA_DEMO_CHAT', level: 1, active: false },
          { id: 'd3', name: 'COLA_DEMO_CORREO', level: 2, active: false }, { id: 'd4', name: 'COLA_DEMO_BUZON', level: 2, active: true }
        ]
      };
      openAgentCard('demo');
      return 'demo: ficha de tecnico.demo (los botones no cambian nada en Five9)';
    }
    var st = reason === 'Listo' ? { emoji: '🎉', msg: '¡De vuelta!', parts: ['🎉', '🎊', '✨'] } : pauseStyle(reason);
    toast(reason === 'Listo' ? 'info' : 'pausa', st.emoji + ' tecnico.demo · ' + (st.msg || reason) + ' (demostración)');
    burst(st.emoji, 'tecnico.demo · ' + (st.msg || reason), st.parts);
    ticker(st.emoji + ' tecnico.demo');
    if (reason !== 'Listo') playSound(st.sound || 'chime', true);
    return 'demo: ' + reason;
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

  window.__vigiaFive9 = {
    version: VERSION, stop: stop, status: status, demo: demo,
    ficha: function (id) { openAgentCard(String(id)); },                            // abre a ficha de um técnico (pelo id)
    buscarColas: scanQueues,                                                        // filas dos correios de voz dos acordos
    informe: function (kind) { return kind ? reportData(kind) : reportSummary(); }  // dados do informe do dia, sem baixar
  };
  start();
})();
