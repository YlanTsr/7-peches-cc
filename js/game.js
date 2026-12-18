import { createWorld } from './world.js';
import { SINS, TYPES, TYPE_KEYS, MECHS, TEAM_COLORS, parseGroups, parseOpt } from './data.js';
import { sfx } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LET = 'ABCDEFGH';
const byId = Object.fromEntries(SINS.map((s) => [s.id, s]));
const SAVE = 'cc7p-v2';

const state = {
  phase: 'title', open: null, idx: 0, busy: false,
  teams: [], scores: [], solved: [],
  q: null, answers: [], corrected: false, chests: {},
};
const body = document.body;
const panel = $('#panel');
const pBody = $('.p-body');
const pFb = $('.p-fb');
const pBtn = $('.p-btn');
const pCons = $('.p-consigne');

// ---------- Sauvegarde ----------
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify({ teams: state.teams, scores: state.scores, solved: state.solved })); } catch (e) { /* stockage indisponible */ }
}
function loadSave() {
  try { const d = JSON.parse(localStorage.getItem(SAVE)); return d && d.teams && d.teams.length ? d : null; } catch (e) { return null; }
}
const total = (i) => Object.values(state.scores[i] || {}).reduce((a, b) => a + b, 0);

// ---------- Monde 3D ----------
const labels = {};
const world = createWorld($('#scene'), {
  onPick: (id) => openSin(id),
  onHover: (id) => Object.entries(labels).forEach(([k, el]) => el.classList.toggle('hover', k === id)),
  onFrame: placeLabels,
});
function placeLabels() {
  for (const s of SINS) {
    const el = labels[s.id];
    const p = world.project(world.sins[s.id].labelPos);
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    el.style.visibility = p.visible ? 'visible' : 'hidden';
  }
}

// ---------- HUD ----------
const badges = {};
for (const s of SINS) {
  const b = h('button', 'badge');
  b.style.setProperty('--c', s.color);
  b.title = s.name;
  b.innerHTML = `<span class="e">${s.emoji}</span>`;
  b.onclick = () => openSin(s.id);
  $('.badges').append(b);
  badges[s.id] = b;

  const t = h('button', 'tag');
  t.style.setProperty('--c', s.color);
  t.innerHTML = `<span class="e">${s.emoji}</span><span class="n">${s.name}</span>`;
  t.onclick = () => openSin(s.id);
  $('#labels').append(t);
  labels[s.id] = t;

  const e = h('span', null, s.emoji);
  e.style.animationDelay = `${SINS.indexOf(s) * 0.18}s`;
  $('.t-emojis').append(e);
}
function refreshHud() {
  for (const s of SINS) {
    const done = state.solved.includes(s.id);
    badges[s.id].classList.toggle('done', done);
    badges[s.id].classList.toggle('active', state.open === s.id);
    labels[s.id].classList.toggle('done', done);
    $('.n', labels[s.id]).textContent = done ? '✓' : s.name;
  }
}

// ---------- Écran titre : groupes ----------
const setupList = $('.setup-list');
function addTeamInput(name = '') {
  const n = setupList.children.length;
  if (n >= TEAM_COLORS.length) return;
  const row = h('div', 'setup-team');
  row.innerHTML = '<span class="dot"></span><input maxlength="22" spellcheck="false"><button class="rm" title="Retirer">×</button>';
  const inp = $('input', row);
  inp.value = name || `Groupe ${n + 1}`;
  inp.addEventListener('focus', () => inp.select());
  $('.rm', row).onclick = () => { if (setupList.children.length > 1) { row.remove(); recolor(); } };
  setupList.append(row);
  recolor();
}
function recolor() {
  [...setupList.children].forEach((r, i) => r.style.setProperty('--tc', TEAM_COLORS[i]));
  $('#add-team').hidden = setupList.children.length >= TEAM_COLORS.length;
}
for (let i = 0; i < 5; i++) addTeamInput();
$('#add-team').onclick = () => { sfx.click(); addTeamInput(); const inp = setupList.lastChild && $('input', setupList.lastChild); if (inp) inp.focus(); };

const saved = loadSave();
if (saved && (saved.solved.length || saved.scores.some((s) => Object.keys(s).length))) {
  $('.resume').hidden = false;
  $('.setup').hidden = true;
  $('#resume-info').textContent = `${saved.teams.map((t) => t.name).join(' · ')}  |  ${saved.solved.length} / 7 péchés vaincus`;
}
$('#resume').onclick = async () => {
  state.teams = saved.teams; state.scores = saved.scores; state.solved = [];
  renderTeams();
  body.classList.remove('title');
  world.setSpeed(40);
  for (const id of saved.solved) { await world.solve(id); state.solved.push(id); }
  world.setSpeed(1);
  world.drawBoard({ solved: state.solved.length });
  refreshHud();
  if (state.solved.length === SINS.length) return finale();
  enterClass();
};
$('#new-game').onclick = () => { sfx.click(); $('.resume').hidden = true; $('.setup').hidden = false; };
$('#start').onclick = () => {
  const names = $$('input', setupList).map((i, k) => i.value.trim() || `Groupe ${k + 1}`);
  state.teams = names.map((name, i) => ({ name, color: TEAM_COLORS[i] }));
  state.scores = names.map(() => ({}));
  state.solved = [];
  save();
  renderTeams();
  body.classList.remove('title');
  enterClass();
};
async function enterClass() {
  sfx.whoosh();
  await world.toClass(2.2);
  state.phase = 'class';
  body.classList.add('inclass');
  world.interactive = true;
}

// ---------- Barre des groupes ----------
const bar = $('#teams');
function renderTeams() {
  bar.replaceChildren();
  bar.style.setProperty('--n', state.teams.length);
  state.teams.forEach((t, i) => {
    const c = h('div', 'team');
    c.style.setProperty('--tc', t.color);
    c.innerHTML = `<div class="t-top"><span class="tn"></span><span class="ts">${total(i)}</span></div><div class="ta"></div><span class="plus">+1</span>`;
    $('.tn', c).textContent = t.name;
    bar.append(c);
  });
  body.classList.add('has-teams');
  new ResizeObserver(() => document.documentElement.style.setProperty('--barh', `${bar.offsetHeight}px`)).observe(bar);
}
function updateScores() {
  $$('.team', bar).forEach((c, i) => {
    const el = $('.ts', c);
    const v = String(total(i));
    if (el.textContent !== v) { el.textContent = v; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  });
}
function setAnswerKeys(keys, multi) {
  state.answers = state.teams.map(() => new Set());
  $$('.team', bar).forEach((c, i) => {
    c.classList.remove('ok', 'bad');
    const ta = $('.ta', c);
    ta.replaceChildren();
    for (const k of keys) {
      const b = h('button', 'ans', k);
      b.onclick = () => {
        if (state.corrected) return;
        sfx.select();
        const a = state.answers[i];
        if (a.has(k)) a.delete(k);
        else { if (!multi) a.clear(); a.add(k); }
        $$('.ans', ta).forEach((x) => x.classList.toggle('on', a.has(x.textContent)));
      };
      ta.append(b);
    }
  });
}

// ---------- Boutons ----------
$('#b-help').onclick = () => { sfx.click(); $('#help').classList.add('open'); };
$('#help').onclick = () => $('#help').classList.remove('open');
$('#b-sound').onclick = (e) => { e.currentTarget.textContent = sfx.toggle() ? '🔇' : '🔊'; };
$('#b-full').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
};
$('.p-close').onclick = () => closePanel();
$('#again').onclick = () => { try { localStorage.removeItem(SAVE); } catch (e) { /* rien */ } location.reload(); };
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Enter') $('#start').click(); return; }
  if (e.key === 'Escape') {
    if ($('#help').classList.contains('open')) $('#help').classList.remove('open');
    else if (state.open && !state.busy) closePanel();
  }
  if (e.key === 'Enter' && !pBtn.hidden && state.open) { e.preventDefault(); pBtn.click(); }
});

// ---------- Panneau ----------
function setBtn(text, fn) {
  if (!text) { pBtn.hidden = true; pBtn.onclick = null; return; }
  pBtn.hidden = false; pBtn.textContent = text; pBtn.onclick = fn;
}
function feedback(text = '', kind = '') {
  pFb.className = 'p-fb' + (kind ? ` ${kind} show` : '');
  pFb.textContent = text;
}

async function openSin(id) {
  if (state.phase !== 'class' || state.open || state.busy || state.solved.includes(id)) return;
  const s = byId[id];
  sfx.whoosh();
  state.open = id; state.idx = 0; state.chests = {};
  state.scores.forEach((sc) => { sc[id] = 0; });
  updateScores();
  world.interactive = false;
  body.classList.add('focus');
  refreshHud();
  panel.style.setProperty('--c', s.color);
  $('.p-emoji').textContent = s.emoji;
  $('.p-name').textContent = s.name;
  $('.p-mech').textContent = MECHS[s.mech].tag;
  renderQ();
  world.toSin(id, 1.2);
  await sleep(380);
  panel.classList.add('open');
  world.setShift(panel.offsetWidth / 2 + 12, 0.9);
}

function closePanel() {
  panel.classList.remove('open');
  world.setShift(0, 0.7);
  state.open = null;
  body.classList.remove('focus');
  refreshHud();
  state.busy = true;
  world.toClass(1.3).then(() => { state.busy = false; world.interactive = true; });
}

function renderQ() {
  const s = byId[state.open];
  $('.p-dots').replaceChildren(...s.items.map((_, i) => h('span', 'dot' + (i < state.idx ? ' done' : i === state.idx ? ' cur' : ''))));
  pBody.replaceChildren();
  pBody.classList.remove('enter'); void pBody.offsetWidth; pBody.classList.add('enter');
  feedback();
  setBtn(null);
  body.classList.remove('answering');
  if (state.idx >= s.items.length) return renderDone(s);
  pCons.textContent = MECHS[s.mech].consigne;
  state.corrected = false;
  state.q = GAMES[s.mech](s.items[state.idx], s);
  setAnswerKeys(state.q.keys, state.q.multi);
  body.classList.add('answering');
  setBtn('Corriger ✓', correct);
}

async function correct() {
  if (state.corrected) return;
  state.corrected = true;
  setBtn(null);
  const q = state.q;
  const good = new Set(q.correct);
  let nOk = 0;
  $$('.team', bar).forEach((c, i) => {
    const a = state.answers[i];
    const ok = a.size === good.size && [...a].every((x) => good.has(x));
    if (ok) { nOk++; state.scores[i][state.open] = (state.scores[i][state.open] || 0) + 1; }
    c.classList.add(ok ? 'ok' : 'bad');
    $$('.ans', c).forEach((b) => b.classList.toggle('right', good.has(b.textContent)));
  });
  if (nOk) sfx.ok(); else sfx.bad();
  updateScores();
  save();
  world.react(state.open, nOk > 0);
  await q.reveal();
  feedback(q.msg, 'ok');
  const last = state.idx === byId[state.open].items.length - 1;
  setBtn(last ? 'Terminer ✓' : 'Suivant →', next);
}
function next() { sfx.click(); state.idx++; renderQ(); }

function renderDone(s) {
  pCons.textContent = '';
  $$('.team', bar).forEach((c) => c.classList.remove('ok', 'bad'));
  const d = h('div', 'done');
  d.innerHTML = `<div class="big">${s.emoji}</div><h3>${s.name} ${s.id === 'orgueil' ? 'est vaincu' : 'est vaincue'} !</h3><div class="sinpts"></div>`;
  state.teams.forEach((t, i) => {
    const p = h('div', 'sp');
    p.style.setProperty('--tc', t.color);
    p.style.animationDelay = `${0.3 + i * 0.12}s`;
    p.innerHTML = `<span></span><b>+${state.scores[i][s.id] || 0}</b>`;
    $('span', p).textContent = t.name;
    $('.sinpts', d).append(p);
  });
  pBody.append(d);
  sfx.win();
  confetti(90, [s.color, '#fde047', '#ffffff']);
  setBtn('Libérer la classe ✨', () => liberate(s.id));
}

async function liberate(id) {
  setBtn(null);
  state.busy = true;
  if (!state.solved.includes(id)) state.solved.push(id);
  save();
  panel.classList.remove('open');
  world.setShift(0, 0.6);
  await sleep(450);
  sfx.poof();
  await world.solve(id);
  sfx.ok();
  state.open = null;
  refreshHud();
  world.drawBoard({ solved: state.solved.length });
  await sleep(900);
  body.classList.remove('focus');
  if (state.solved.length === SINS.length) return finale();
  await world.toClass(1.4);
  state.busy = false;
  world.interactive = true;
}

async function finale() {
  state.phase = 'final';
  body.classList.remove('inclass', 'focus');
  body.classList.add('final');
  const ranked = state.teams.map((t, i) => ({ ...t, i, tot: total(i) })).sort((a, b) => b.tot - a.tot);
  const best = ranked[0].tot;
  const winners = ranked.filter((r) => r.tot === best).map((r) => r.name);
  world.drawBoard({ final: true, winner: winners.join(' et ') });

  const tb = $('#recap tbody');
  tb.replaceChildren();
  let rank = 0, prev = null;
  ranked.forEach((r, k) => {
    if (r.tot !== prev) { rank = k + 1; prev = r.tot; }
    const tr = h('tr');
    tr.style.setProperty('--tc', r.color);
    tr.style.animationDelay = `${1.2 + k * 0.15}s`;
    const medal = ['🥇', '🥈', '🥉'][rank - 1] || rank;
    tr.innerHTML = `<td class="rk">${medal}</td><td class="nm"><span></span></td>${SINS.map((s) => `<td>${state.scores[r.i][s.id] || 0}</td>`).join('')}<td class="tot">${r.tot}</td>`;
    $('.nm span', tr).textContent = r.name;
    tb.append(tr);
  });
  $('#recap thead tr').innerHTML = `<th></th><th></th>${SINS.map((s) => `<th>${s.emoji}</th>`).join('')}<th>Total</th>`;

  world.toFinal(2.4);
  await sleep(600);
  world.setShift($('#recap').offsetWidth / 2 + 12, 1.2);
  await sleep(1800);
  sfx.fanfare();
  confetti(260, ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#fde047']);
  setTimeout(() => confetti(160, ['#fde047', '#ffffff', '#f59e0b']), 1400);
}

// ---------- Phrase ----------
function sentence(groups, { letters = {}, clickable = () => false, onClick } = {}) {
  const wrap = h('div', 'sentence');
  groups.forEach((g, i) => {
    if (g.gap) {
      const gp = h('span', 'gap'); gp.dataset.k = 'gap'; wrap.append(gp);
    } else {
      const can = clickable(g, i);
      const el = h(can ? 'button' : 'span', 'chip');
      el.dataset.k = g.k;
      if (letters[g.k]) el.dataset.letter = letters[g.k];
      if (g.slot) {
        el.classList.add('slot');
        if (g.fill) el.classList.add('filled');
        el.textContent = g.fill || '…';
      } else {
        el.textContent = i === 0 ? cap(g.t) : g.t;
      }
      if (can) el.addEventListener('click', () => onClick(g, i, el));
      wrap.append(el);
    }
    if (i === 0 && groups.length > 1 && (g.cc || g.moved)) wrap.append(h('span', 'punct', ','));
    if (i === groups.length - 1) wrap.append(h('span', 'punct', '.'));
  });
  return wrap;
}
const chipOf = (root, k) => root.querySelector(`[data-k="${k}"]`);
function markType(el, cc, withQ = true) {
  el.classList.remove('sel', 'target', 'bad');
  el.style.setProperty('--tc', TYPES[cc].c);
  el.dataset.tag = withQ ? `${TYPES[cc].q} → ${TYPES[cc].n}` : `CC de ${TYPES[cc].n}`;
  el.classList.add('ok');
}
function flip(root, change) {
  const first = new Map();
  root.querySelectorAll('[data-k]').forEach((el) => first.set(el.dataset.k, el.getBoundingClientRect()));
  change();
  root.querySelectorAll('[data-k]').forEach((el) => {
    const f = first.get(el.dataset.k);
    if (!f) return;
    const l = el.getBoundingClientRect();
    const dx = f.left - l.left, dy = f.top - l.top;
    if (Math.abs(dx) + Math.abs(dy) < 1) return;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.9,.25,1.1)' });
  });
}
const lettersFor = (groups, skipFirst = false) => {
  const map = {}; const keys = []; const byLetter = {};
  groups.forEach((g, i) => { if (skipFirst && i === 0) return; const L = LET[keys.length]; map[g.k] = L; keys.push(L); byLetter[L] = g; });
  return { map, keys, byLetter };
};

// ---------- Mini-jeux ----------
// Chaque jeu affiche la question et renvoie { keys, correct, multi, reveal, msg }.
const GAMES = {
  // Paresse : repérer tous les CC
  repere(item) {
    const groups = parseGroups(item.s);
    const L = lettersFor(groups);
    const sen = sentence(groups, { letters: L.map });
    pBody.append(sen);
    const ccs = groups.filter((g) => g.cc);
    return {
      keys: L.keys, multi: true,
      correct: ccs.map((g) => L.map[g.k]),
      msg: `✓ ${ccs.length} CC : ${ccs.map((g) => L.map[g.k]).join(' + ')}`,
      async reveal() {
        groups.forEach((g) => { const el = chipOf(sen, g.k); if (g.cc) markType(el, g.cc); else el.classList.add('dim'); });
      },
    };
  },

  // Gourmandise : Où ? Quand ? Comment ? Pourquoi ? Dans quel but ?
  type(item) {
    const groups = parseGroups(item.s);
    const tg = groups.find((g) => g.target);
    const sen = sentence(groups);
    pBody.append(sen);
    const tel = chipOf(sen, tg.k);
    tel.classList.add('target');
    const row = h('div', 'tbtns');
    TYPE_KEYS.forEach((key, i) => {
      const T = TYPES[key];
      const b = h('div', 'tbtn');
      b.style.setProperty('--tc', T.c);
      b.innerHTML = `<i class="lt">${LET[i]}</i><b>${T.q}</b><span>${T.n}</span>`;
      row.append(b);
    });
    pBody.append(row);
    const ci = TYPE_KEYS.indexOf(tg.cc);
    const T = TYPES[tg.cc];
    return {
      keys: TYPE_KEYS.map((_, i) => LET[i]), multi: false, correct: [LET[ci]],
      msg: `✓ ${LET[ci]} : ${T.q} → CC de ${T.n}`,
      async reveal() {
        [...row.children].forEach((b, i) => b.classList.add(i === ci ? 'ok' : 'dim'));
        markType(tel, tg.cc);
      },
    };
  },

  // Colère : test de suppression
  supprime(item) {
    const groups = parseGroups(item.s);
    const L = lettersFor(groups);
    const cc = groups.find((g) => g.cc);
    const holder = h('div');
    pBody.append(holder);
    let explore = false, busy = false;
    const rest = groups.filter((x) => x.k !== cc.k);
    const draw = (gs, cls = '') => {
      const sen = sentence(gs, { letters: explore ? {} : L.map, clickable: () => explore && !cls, onClick });
      if (cls) sen.classList.add(cls);
      holder.replaceChildren(sen);
    };
    async function onClick(g, i, el) {
      if (busy) return;
      busy = true;
      sfx.click();
      el.classList.add('strike');
      await sleep(450);
      flip(holder, () => draw(rest.map((x) => (x.k === g.k ? { gap: true, k: 'gap' } : x)), 'broken'));
      sfx.bad();
      await sleep(1600);
      flip(holder, () => { draw(rest); holder.firstChild.classList.add('good'); });
      busy = false;
    }
    draw(groups);
    return {
      keys: L.keys, multi: false, correct: [L.map[cc.k]],
      msg: `✓ ${L.map[cc.k]} : la phrase reste correcte, c’est un CC.`,
      async reveal() {
        chipOf(holder, cc.k).classList.add('strike');
        await sleep(500);
        explore = true;
        flip(holder, () => draw(rest));
        holder.firstChild.classList.add('good');
      },
    };
  },

  // Envie : test du déplacement
  deplace(item) {
    const groups = parseGroups(item.s);
    const L = lettersFor(groups, true);
    const cc = groups.find((g) => g.cc);
    const holder = h('div');
    pBody.append(holder);
    let explore = false, busy = false;
    const good = [{ ...cc, moved: true }, ...groups.filter((x) => x.k !== cc.k)];
    const draw = (gs, cls = '') => {
      const sen = sentence(gs, { letters: explore ? {} : L.map, clickable: (g, i) => explore && !cls && i > 0 && !g.cc, onClick });
      if (cls) sen.classList.add(cls);
      holder.replaceChildren(sen);
    };
    async function onClick(g) {
      if (busy) return;
      busy = true;
      sfx.whoosh();
      const bad = [{ ...g, moved: true }, ...groups.filter((x) => x.k !== g.k)];
      flip(holder, () => draw(bad, 'broken'));
      await sleep(400);
      sfx.bad();
      await sleep(1500);
      flip(holder, () => draw(good));
      holder.firstChild.classList.add('good');
      busy = false;
    }
    draw(groups);
    return {
      keys: L.keys, multi: false, correct: [L.map[cc.k]],
      msg: `✓ ${L.map[cc.k]} : il se déplace, c’est un CC.`,
      async reveal() {
        sfx.whoosh();
        explore = true;
        flip(holder, () => draw(good));
        holder.firstChild.classList.add('good');
      },
    };
  },

  // Orgueil : compléter avec le bon CC
  complete(item) {
    const groups = parseGroups(item.s);
    const slot = groups.find((g) => g.slot);
    const T = TYPES[item.ask];
    pCons.innerHTML = `Complète avec un <b style="color:${T.c}">complément circonstanciel de ${T.n}</b>`;
    const holder = h('div');
    holder.style.setProperty('--tc', T.c);
    pBody.append(holder);
    const draw = () => holder.replaceChildren(sentence(groups));
    draw();
    const opts = item.opts.map(parseOpt);
    const row = h('div', 'opts');
    opts.forEach((o, i) => {
      const b = h('div', 'opt');
      b.innerHTML = `<i class="lt">${LET[i]}</i><span></span>`;
      $('span', b).textContent = o.t;
      row.append(b);
    });
    pBody.append(row);
    const ci = opts.findIndex((o) => o.cc === item.ask);
    return {
      keys: opts.map((_, i) => LET[i]), multi: false, correct: [LET[ci]],
      msg: `✓ ${LET[ci]} : « ${opts[ci].t} »`,
      async reveal() {
        slot.fill = opts[ci].t;
        draw();
        markType(holder.querySelector('.slot'), item.ask, false);
        [...row.children].forEach((b, i) => {
          const OT = TYPES[opts[i].cc];
          b.style.setProperty('--tc', OT.c);
          b.classList.add(i === ci ? 'ok' : 'dim');
          b.append(h('span', 'lbl', `CC de ${OT.n}`));
        });
      },
    };
  },

  // Avarice : ranger la pièce dans le bon coffre
  tri(item) {
    const groups = parseGroups(item.s);
    const tg = groups.find((g) => g.target);
    const sen = sentence(groups);
    pBody.append(sen);
    const coin = chipOf(sen, tg.k);
    coin.classList.add('coin');
    const chests = h('div', 'chests');
    TYPE_KEYS.forEach((key, i) => {
      const T = TYPES[key];
      const c = h('div', 'chest');
      c.style.setProperty('--tc', T.c);
      c.innerHTML = `<i class="lt">${LET[i]}</i><div class="lid"></div><div class="box"><small>CC de</small><b>${T.n}</b><div class="count"></div></div>`;
      for (let n = 0; n < (state.chests[key] || 0); n++) $('.count', c).append(h('i'));
      chests.append(c);
    });
    pBody.append(chests);
    const ci = TYPE_KEYS.indexOf(tg.cc);
    return {
      keys: TYPE_KEYS.map((_, i) => LET[i]), multi: false, correct: [LET[ci]],
      msg: `✓ ${LET[ci]} : complément circonstanciel de ${TYPES[tg.cc].n}`,
      async reveal() {
        const chest = chests.children[ci];
        const r = coin.getBoundingClientRect();
        const cr = $('.box', chest).getBoundingClientRect();
        const fly = coin.cloneNode(true);
        fly.classList.add('flying');
        Object.assign(fly.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, fontSize: getComputedStyle(coin).fontSize });
        document.body.append(fly);
        coin.classList.add('ghost');
        sfx.coin();
        const dx = cr.left + cr.width / 2 - (r.left + r.width / 2);
        const dy = cr.top + cr.height / 2 - (r.top + r.height / 2);
        await fly.animate([
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(.85) rotate(-10deg)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(20deg)`, opacity: 0 },
        ], { duration: 750, easing: 'ease-in' }).finished;
        fly.remove();
        state.chests[tg.cc] = (state.chests[tg.cc] || 0) + 1;
        $('.count', chest).append(h('i'));
        [...chests.children].forEach((c, i) => c.classList.add(i === ci ? 'win' : 'dim'));
      },
    };
  },

  // Luxure : vrai ou faux
  vraifaux(item) {
    const card = h('div', 'vf-card', item.q);
    const row = h('div', 'vf-btns');
    const bV = h('div', 'vf v', 'VRAI');
    const bF = h('div', 'vf f', 'FAUX');
    row.append(bV, bF);
    pBody.append(card, row);
    return {
      keys: ['V', 'F'], multi: false, correct: [item.a ? 'V' : 'F'],
      msg: `✓ ${item.a ? 'VRAI' : 'FAUX'}${item.note ? ` · ${item.note}` : ''}`,
      async reveal() {
        (item.a ? bV : bF).classList.add('ok');
        (item.a ? bF : bV).classList.add('dim');
        card.classList.add('ok');
      },
    };
  },
};

// ---------- Confettis ----------
const fxc = $('#fx');
const fctx = fxc.getContext('2d');
let parts = [];
let fxRunning = false;
function confetti(n, colors) {
  fxc.width = innerWidth; fxc.height = innerHeight;
  for (let i = 0; i < n; i++) {
    parts.push({
      x: innerWidth * (0.2 + Math.random() * 0.6), y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 22, vy: -Math.random() * 20 - 6,
      w: 8 + Math.random() * 10, h: 5 + Math.random() * 7,
      r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: colors[Math.floor(Math.random() * colors.length)], life: 0,
    });
  }
  if (!fxRunning) { fxRunning = true; requestAnimationFrame(tick); }
}
function tick() {
  fctx.clearRect(0, 0, fxc.width, fxc.height);
  parts = parts.filter((p) => p.y < fxc.height + 40 && p.life < 300);
  for (const p of parts) {
    p.life++; p.vy += 0.55; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    fctx.save(); fctx.translate(p.x, p.y); fctx.rotate(p.r);
    fctx.scale(1, Math.abs(Math.cos(p.life * 0.15)) + 0.2);
    fctx.fillStyle = p.c; fctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    fctx.restore();
  }
  if (parts.length) requestAnimationFrame(tick);
  else { fxRunning = false; fctx.clearRect(0, 0, fxc.width, fxc.height); }
}

refreshHud();
