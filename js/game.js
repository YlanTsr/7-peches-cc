import { createWorld } from './world.js';
import { SINS, TYPES, MECHS, parseGroups, parseOpt } from './data.js';
import { sfx } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const byId = Object.fromEntries(SINS.map((s) => [s.id, s]));

const state = { phase: 'title', open: null, idx: 0, errors: 0, best: {}, busy: false };
const body = document.body;
const panel = $('#panel');
const pBody = $('.p-body');
const pFb = $('.p-fb');
const pBtn = $('.p-btn');
const pCons = $('.p-consigne');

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
  b.innerHTML = `<span class="e">${s.emoji}</span><span class="st"></span>`;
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
    const st = state.best[s.id];
    badges[s.id].classList.toggle('done', !!st);
    badges[s.id].classList.toggle('active', state.open === s.id);
    $('.st', badges[s.id]).textContent = st ? '★'.repeat(st) : '';
    if (st) { labels[s.id].classList.add('done'); $('.n', labels[s.id]).textContent = '✓'; }
  }
}

// ---------- Boutons ----------
$('#start').onclick = async () => {
  sfx.whoosh();
  body.classList.remove('title');
  await world.toClass(2.2);
  state.phase = 'class';
  body.classList.add('inclass');
  world.interactive = true;
};
$('#b-help').onclick = () => { sfx.click(); $('#help').classList.add('open'); };
$('#help').onclick = () => $('#help').classList.remove('open');
$('#b-sound').onclick = (e) => { e.currentTarget.textContent = sfx.toggle() ? '🔇' : '🔊'; };
$('#b-full').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
};
$('.p-close').onclick = () => closePanel();
$('#again').onclick = () => location.reload();
window.addEventListener('keydown', (e) => {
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
  if (state.phase !== 'class' || state.open || state.busy || state.best[id]) return;
  const s = byId[id];
  sfx.whoosh();
  state.open = id; state.idx = 0; state.errors = 0;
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
  const dots = $('.p-dots');
  dots.replaceChildren(...s.items.map((_, i) => h('span', 'dot' + (i < state.idx ? ' done' : i === state.idx ? ' cur' : ''))));
  pBody.replaceChildren();
  pBody.classList.remove('enter'); void pBody.offsetWidth; pBody.classList.add('enter');
  feedback();
  setBtn(null);
  if (state.idx >= s.items.length) return renderDone(s);
  pCons.textContent = MECHS[s.mech].consigne;
  GAMES[s.mech](s.items[state.idx], s);
}

function next() { sfx.click(); state.idx++; renderQ(); }

function win(msg = '✓ Bravo !') {
  sfx.ok();
  feedback(msg, 'ok');
  world.react(state.open, true);
  const last = state.idx === byId[state.open].items.length - 1;
  setBtn(last ? 'Terminer ✓' : 'Suivant →', next);
}
function fail(msg, allowNext = false) {
  state.errors++;
  sfx.bad();
  feedback(msg, 'bad');
  world.react(state.open, false);
  pBody.classList.remove('shake'); void pBody.offsetWidth; pBody.classList.add('shake');
  if (allowNext) {
    const last = state.idx === byId[state.open].items.length - 1;
    setBtn(last ? 'Terminer ✓' : 'Suivant →', next);
  }
}

function renderDone(s) {
  const stars = state.errors === 0 ? 3 : state.errors <= 2 ? 2 : 1;
  pCons.textContent = '';
  const d = h('div', 'done');
  d.innerHTML = `<div class="big">${s.emoji}</div><h3>${s.name} ${s.id === 'orgueil' ? 'est vaincu' : 'est vaincue'} !</h3>
    <div class="stars">${[1, 2, 3].map((i) => `<span class="${i <= stars ? 'on' : ''}" style="animation-delay:${0.3 + i * 0.2}s">★</span>`).join('')}</div>`;
  pBody.append(d);
  sfx.win();
  confetti(90, [s.color, '#fde047', '#ffffff']);
  setBtn('Libérer la classe ✨', () => liberate(s.id, stars));
}

async function liberate(id, stars) {
  setBtn(null);
  state.busy = true;
  state.best[id] = Math.max(stars, state.best[id] || 0);
  panel.classList.remove('open');
  world.setShift(0, 0.6);
  await sleep(450);
  sfx.poof();
  await world.solve(id);
  sfx.ok();
  state.open = null;
  refreshHud();
  const n = Object.keys(state.best).length;
  world.drawBoard({ solved: n });
  await sleep(900);
  body.classList.remove('focus');
  if (n === SINS.length) return finale();
  await world.toClass(1.4);
  state.busy = false;
  world.interactive = true;
}

async function finale() {
  state.phase = 'final';
  body.classList.remove('inclass');
  body.classList.add('final');
  const total = Object.values(state.best).reduce((a, b) => a + b, 0);
  world.drawBoard({ final: true, stars: total, maxStars: SINS.length * 3 });
  $('#final .score').textContent = `★ ${total} / ${SINS.length * 3}`;
  await world.toBoard(2.4);
  sfx.fanfare();
  confetti(260, ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#fde047']);
  setTimeout(() => confetti(160, ['#fde047', '#ffffff', '#f59e0b']), 1400);
}

// ---------- Phrase ----------
function sentence(groups, { clickable = () => false, onClick } = {}) {
  const wrap = h('div', 'sentence');
  groups.forEach((g, i) => {
    if (g.gap) {
      const gp = h('span', 'gap'); gp.dataset.k = 'gap'; wrap.append(gp);
    } else {
      const can = clickable(g, i);
      const el = h(can ? 'button' : 'span', 'chip');
      el.dataset.k = g.k;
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
function markType(el, cc) {
  el.classList.remove('sel', 'target', 'bad');
  el.style.setProperty('--tc', TYPES[cc].c);
  el.dataset.tag = `${TYPES[cc].q} → ${TYPES[cc].n}`;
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

// ---------- Mini-jeux ----------
const GAMES = {
  // Paresse : repérer tous les CC
  repere(item) {
    const groups = parseGroups(item.s);
    const sel = new Set();
    let done = false;
    const sen = sentence(groups, {
      clickable: () => true,
      onClick: (g, i, el) => {
        if (done) return;
        sfx.select();
        if (sel.has(g.k)) sel.delete(g.k); else sel.add(g.k);
        el.classList.toggle('sel', sel.has(g.k));
      },
    });
    pBody.append(sen);
    setBtn('Valider', () => {
      if (done) return;
      if (!sel.size) { feedback('Clique d’abord sur un groupe.', 'bad'); return; }
      const wrong = [...sel].filter((k) => !groups[k].cc);
      const missing = groups.filter((g) => g.cc && !sel.has(g.k));
      if (!wrong.length && !missing.length) {
        done = true;
        groups.forEach((g) => { if (g.cc) markType(chipOf(sen, g.k), g.cc); });
        win('✓ Bravo !');
      } else if (wrong.length) {
        wrong.forEach((k) => {
          const el = chipOf(sen, k);
          el.classList.add('bad');
          setTimeout(() => { el.classList.remove('bad', 'sel'); sel.delete(k); }, 1100);
        });
        fail(wrong.length > 1 ? '✗ Ces groupes ne sont pas des CC.' : '✗ Ce groupe n’est pas un CC.');
      } else {
        fail(`✗ Il manque ${missing.length > 1 ? 'des CC' : 'un CC'} !`);
      }
    });
  },

  // Gourmandise : Où ? Quand ? Comment ?
  type(item) {
    const groups = parseGroups(item.s);
    const tg = groups.find((g) => g.target);
    const sen = sentence(groups);
    pBody.append(sen);
    const tel = chipOf(sen, tg.k);
    tel.classList.add('target');
    let done = false;
    const row = h('div', 'tbtns');
    for (const key of ['L', 'T', 'M']) {
      const T = TYPES[key];
      const b = h('button', 'tbtn');
      b.style.setProperty('--tc', T.c);
      b.innerHTML = `<b>${T.q}</b><span>${T.n}</span>`;
      b.onclick = () => {
        if (done || b.classList.contains('bad')) return;
        if (key === tg.cc) {
          done = true;
          b.classList.add('ok');
          markType(tel, key);
          win(`✓ ${T.q} → CC de ${T.n}`);
        } else {
          b.classList.add('bad');
          fail('✗ Essaie encore.');
        }
      };
      row.append(b);
    }
    pBody.append(row);
  },

  // Colère : test de suppression
  supprime(item) {
    const groups = parseGroups(item.s);
    let done = false, busy = false;
    const holder = h('div');
    pBody.append(holder);
    const draw = (gs, cls = '') => {
      const sen = sentence(gs, { clickable: () => !cls, onClick });
      if (cls) sen.classList.add(cls);
      holder.replaceChildren(sen);
    };
    async function onClick(g, i, el) {
      if (done || busy) return;
      busy = true;
      sfx.click();
      el.classList.add('strike');
      await sleep(500);
      if (g.cc) {
        done = true;
        flip(holder, () => draw(groups.filter((x) => x.k !== g.k), 'good'));
        win('✓ La phrase reste correcte : c’est un CC.');
      } else {
        flip(holder, () => draw(groups.map((x) => (x.k === g.k ? { gap: true, k: 'gap' } : x)), 'broken'));
        fail('✗ La phrase ne tient plus : ce n’est pas un CC.');
        await sleep(1900);
        busy = false;
        flip(holder, () => draw(groups));
      }
    }
    draw(groups);
  },

  // Envie : test du déplacement
  deplace(item) {
    const groups = parseGroups(item.s);
    let done = false, busy = false;
    const holder = h('div');
    pBody.append(holder);
    const draw = (gs, cls = '') => {
      const sen = sentence(gs, { clickable: (g, i) => !cls && i > 0, onClick });
      if (cls) sen.classList.add(cls);
      holder.replaceChildren(sen);
    };
    async function onClick(g) {
      if (done || busy) return;
      busy = true;
      sfx.whoosh();
      const moved = [{ ...g, moved: true }, ...groups.filter((x) => x.k !== g.k)];
      flip(holder, () => draw(moved, g.cc ? 'good' : 'broken'));
      await sleep(650);
      if (g.cc) {
        done = true;
        win('✓ Il se déplace : c’est un CC.');
      } else {
        fail('✗ La phrase ne tient plus : ce n’est pas un CC.');
        await sleep(1800);
        busy = false;
        flip(holder, () => draw(groups));
      }
    }
    draw(groups);
  },

  // Orgueil : compléter avec le bon CC
  complete(item) {
    const groups = parseGroups(item.s);
    const slot = groups.find((g) => g.slot);
    const T = TYPES[item.ask];
    pCons.innerHTML = `Complète avec un <b style="color:${T.c}">CC de ${T.n}</b> <span class="q-pill" style="--tc:${T.c}">${T.q}</span>`;
    const holder = h('div');
    holder.style.setProperty('--tc', T.c);
    pBody.append(holder);
    const draw = () => holder.replaceChildren(sentence(groups));
    draw();
    let done = false;
    const opts = h('div', 'opts');
    for (const o of shuffle(item.opts.map(parseOpt))) {
      const b = h('button', 'opt', o.t);
      b.onclick = async () => {
        if (done || b.classList.contains('bad')) return;
        slot.fill = o.t;
        draw();
        const sl = holder.querySelector('.slot');
        if (o.cc === item.ask) {
          done = true;
          b.classList.add('ok');
          markType(sl, o.cc);
          win('✓ Bravo !');
        } else {
          const OT = TYPES[o.cc];
          sl.classList.add('bad');
          b.classList.add('bad');
          b.style.setProperty('--tc', OT.c);
          b.append(h('span', 'lbl', OT.n));
          fail(`✗ « ${o.t} » répond à ${OT.q} → CC de ${OT.n}`);
          await sleep(1200);
          if (!done) { slot.fill = null; draw(); }
        }
      };
      opts.append(b);
    }
    pBody.append(opts);
  },

  // Avarice : ranger les pièces
  tri(item) {
    const coins = shuffle(item.coins.map(parseOpt));
    let left = coins.length;
    let selected = null;
    const pile = h('div', 'pile');
    const chests = h('div', 'chests');
    const chestEls = {};
    for (const key of ['L', 'T', 'M']) {
      const T = TYPES[key];
      const c = h('div', 'chest');
      c.style.setProperty('--tc', T.c);
      c.innerHTML = `<div class="lid"></div><div class="box"><b>${T.q}</b><span class="nm">${T.n}</span><div class="count"></div></div>`;
      c.onclick = () => { if (selected) drop(selected, key); };
      chests.append(c);
      chestEls[key] = c;
    }
    const chestAt = (x, y) => {
      for (const [k, c] of Object.entries(chestEls)) {
        const r = c.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return k;
      }
      return null;
    };
    const unselect = () => { if (selected) selected.classList.remove('sel'); selected = null; };

    function drop(coin, key) {
      const o = coin._o;
      const chest = chestEls[key];
      unselect();
      if (o.cc === key) {
        sfx.coin();
        const r = coin.getBoundingClientRect();
        const cr = chest.querySelector('.box').getBoundingClientRect();
        const fly = coin.cloneNode(true);
        fly.classList.add('flying');
        fly.style.left = `${r.left}px`; fly.style.top = `${r.top}px`; fly.style.width = `${r.width}px`; fly.style.transform = 'none';
        document.body.append(fly);
        coin.classList.add('gone');
        coin.style.transform = '';
        const dx = cr.left + cr.width / 2 - (r.left + r.width / 2);
        const dy = cr.top + cr.height / 2 - (r.top + r.height / 2);
        fly.animate([
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 60}px) scale(.8)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0 },
        ], { duration: 520, easing: 'ease-in' }).onfinish = () => {
          fly.remove();
          chest.querySelector('.count').append(h('i'));
          chest.classList.remove('bump'); void chest.offsetWidth; chest.classList.add('bump');
        };
        world.react(state.open, true);
        left--;
        if (left === 0) setTimeout(() => win('✓ Tous les coffres sont remplis !'), 550);
      } else {
        coin.style.transform = '';
        coin.classList.add('bad');
        chest.classList.remove('no'); void chest.offsetWidth; chest.classList.add('no');
        setTimeout(() => coin.classList.remove('bad'), 700);
        fail('✗ Mauvais coffre.');
      }
    }

    for (const o of coins) {
      const coin = h('div', 'coin', o.t);
      coin._o = o;
      coin.addEventListener('pointerdown', (e) => {
        if (coin.classList.contains('gone')) return;
        e.preventDefault();
        coin.setPointerCapture(e.pointerId);
        const sx = e.clientX, sy = e.clientY;
        let dragging = false;
        const move = (ev) => {
          const dx = ev.clientX - sx, dy = ev.clientY - sy;
          if (!dragging && Math.hypot(dx, dy) > 8) { dragging = true; unselect(); coin.classList.add('drag'); }
          if (dragging) {
            coin.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.03}deg) scale(1.08)`;
            const k = chestAt(ev.clientX, ev.clientY);
            Object.entries(chestEls).forEach(([kk, c]) => c.classList.toggle('hot', kk === k));
          }
        };
        const up = (ev) => {
          coin.removeEventListener('pointermove', move);
          coin.removeEventListener('pointerup', up);
          coin.removeEventListener('pointercancel', up);
          Object.values(chestEls).forEach((c) => c.classList.remove('hot'));
          if (dragging) {
            coin.classList.remove('drag');
            const k = chestAt(ev.clientX, ev.clientY);
            if (k) drop(coin, k); else coin.style.transform = '';
          } else {
            sfx.select();
            if (selected === coin) unselect();
            else { unselect(); selected = coin; coin.classList.add('sel'); }
          }
        };
        coin.addEventListener('pointermove', move);
        coin.addEventListener('pointerup', up);
        coin.addEventListener('pointercancel', up);
      });
      pile.append(coin);
    }
    pBody.append(pile, chests);
  },

  // Luxure : vrai ou faux
  vraifaux(item) {
    pCons.textContent = 'Vrai ou faux ?';
    const card = h('div', 'vf-card', item.q);
    const row = h('div', 'vf-btns');
    const bV = h('button', 'vf v', 'VRAI');
    const bF = h('button', 'vf f', 'FAUX');
    let answered = false;
    const answer = (ans, btn) => {
      if (answered) return;
      answered = true;
      const ok = ans === item.a;
      const good = item.a ? bV : bF;
      good.classList.add('ok');
      (item.a ? bF : bV).classList.add('dim');
      card.classList.add(ok ? 'ok' : 'bad');
      const msg = (item.a ? 'VRAI' : 'FAUX') + (item.note ? ` · ${item.note}` : '');
      if (ok) win(`✓ ${msg}`); else fail(`✗ ${msg}`, true);
    };
    bV.onclick = () => answer(true, bV);
    bF.onclick = () => answer(false, bF);
    row.append(bV, bF);
    pBody.append(card, row);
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
