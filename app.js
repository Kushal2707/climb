import {
  CAMPS, SUMMIT, dayKey, daysBetween, isComeback, buildPlan, metresFor,
  encodeInvite, decodeInvite, mergeMembers,
} from './logic.js';
import { startSquatCamera } from './camera.js';

const KEY = 'climb-v1';
const $ = s => document.querySelector(s);
const screen = $('#screen');
const nav = $('#nav');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const newId = () => Math.random().toString(36).slice(2, 10);

// Fictional example friends, clearly labelled, so a first-time visitor can see how a squad works
const sampleFriends = () => {
  const ago = n => dayKey(new Date(Date.now() - n * 86400000));
  return [
    { id: 'sample1', name: 'Asha', metres: 46, last: ago(0), sample: true },
    { id: 'sample2', name: 'Ravi', metres: 22, last: ago(4), sample: true },
  ];
};

let state = load();
let stopCamera = () => {};
let pendingInvite = readInvite();

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep in memory */ }
}
function readInvite() {
  const code = location.hash.startsWith('#join=') ? location.hash.slice(6) : '';
  if (code) history.replaceState(null, '', location.pathname + location.search);
  return code ? decodeInvite(code) : null;
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}
/** Draws a screen. `tab` shows the bottom bar with that tab selected. */
function show(html, tab) {
  stopCamera();
  screen.innerHTML = html;
  screen.scrollTop = 0;
  nav.hidden = !tab;
  if (tab) {
    nav.innerHTML = [['home', 'Today'], ['friends', 'Friends'], ['me', 'Me']]
      .map(([id, label]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${label}</button>`).join('');
    nav.querySelectorAll('button').forEach(b => (b.onclick = () => ({ home, friends, me })[b.dataset.tab]()));
  }
}
const on = (sel, fn) => screen.querySelectorAll(sel).forEach(el => (el.onclick = () => fn(el)));

const myMember = () => ({ id: state.id, name: state.name, metres: state.metres, last: state.last });
const squadMembers = () => [myMember(), ...state.friends];
const squadMetres = () => squadMembers().reduce((sum, m) => sum + m.metres, 0);

/* ---------- Onboarding: three questions ---------- */
function welcome() {
  show(`
    <p class="tag">Climb</p>
    <h1>Every rep moves you<br>and your friends up.</h1>
    ${mountain(68)}
    <p class="muted">${pendingInvite ? 'Your friend invited you to their climb.' : 'A few easy minutes at home. No equipment. No guilt if you miss a day.'}</p>
    <input id="name" maxlength="16" placeholder="Your nickname" autocomplete="off">
    <button class="btn" id="go">Start climbing</button>`);
  on('#go', () => {
    const name = $('#name').value.trim();
    if (!name) return toast('Type a nickname first');
    askLevel({ name });
  });
}
function question(step, title, options, pick) {
  show(`<p class="tag">${step} of 2</p><h1>${title}</h1>` +
    options.map(([v, label]) => `<button class="choice" data-v="${v}">${label}</button>`).join(''));
  on('.choice', el => pick(el.dataset.v));
}
function askLevel(draft) {
  question(1, 'How active are you now?', [
    ['new', 'I am just starting'], ['back', 'I tried before and stopped'], ['some', 'I move a little every week'],
  ], level => askTime({ ...draft, level }));
}
function askTime(draft) {
  question(2, 'How much time on a normal day?', [['5', '5 minutes'], ['10', '10 minutes'], ['15', '15 minutes']], m => {
    state = {
      ...draft, minutes: Number(m), id: newId(), squad: newId(),
      metres: 0, last: '', days: [], friends: sampleFriends(), boosted: {},
    };
    joinPending();
    save();
    home();
  });
}
function joinPending() {
  if (!pendingInvite || !state) return;
  if (pendingInvite.squad !== state.squad) {
    const real = state.friends.some(f => !f.sample);
    if (real && !confirm('This link is for another squad. Switch squads?')) { pendingInvite = null; return; }
    state.squad = pendingInvite.squad;
    state.friends = [];
  }
  state.friends = mergeMembers(state.friends.filter(f => !f.sample), pendingInvite.members, state.id);
  pendingInvite = null;
  save();
  toast('Squad updated');
}

/* ---------- Mountain drawing ---------- */
function mountain(metres) {
  const path = [[20, 180], [95, 150], [70, 118], [160, 100], [135, 68], [200, 22]];
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  const total = lengths.reduce((a, b) => a + b);
  const pointAt = fraction => {
    let left = Math.min(fraction, 1) * total;
    for (let i = 0; i < lengths.length; i++) {
      if (left <= lengths[i]) {
        const t = left / lengths[i];
        return [0, 1].map(k => path[i][k] + (path[i + 1][k] - path[i][k]) * t);
      }
      left -= lengths[i];
    }
    return path.at(-1);
  };
  const [x, y] = pointAt(metres / SUMMIT);
  const camps = CAMPS.map(c => {
    const [cx, cy] = pointAt(c.at / SUMMIT);
    return `<circle cx="${cx}" cy="${cy}" r="4" fill="${metres >= c.at ? '#b7ff00' : '#3a4a3b'}"/>`;
  }).join('');
  return `<svg class="mountain" viewBox="0 0 320 195" role="img" aria-label="Squad is ${metres} metres up of ${SUMMIT}">
    <path d="M0 195 L200 15 L320 195Z" fill="#111a12"/>
    <polyline points="${path.join(' ')}" fill="none" stroke="#3a4a3b" stroke-width="2" stroke-dasharray="5 5"/>
    ${camps}
    <path d="M200 22V4l18 6-18 6" stroke="#f4f7f2" fill="#b7ff00"/>
    <circle cx="${x}" cy="${y}" r="9" fill="#b7ff00" stroke="#050706" stroke-width="3"/>
  </svg>`;
}

/* ---------- Today ---------- */
function home() {
  const total = squadMetres();
  const next = CAMPS.find(c => total < c.at);
  const back = isComeback(state.last);
  const done = state.last === dayKey();
  const title = back ? 'Good to see you again' : done ? 'You moved today' : 'One small step today';
  const sub = back ? 'No catching up. A 2-minute restart, and every rep counts double.'
    : done ? 'Rest is fine. Or add one more round.' : `About ${state.minutes} minutes is enough.`;
  show(`
    <div class="row"><p class="tag">Climb</p><p class="muted">Hi ${esc(state.name)}</p></div>
    <div class="card">
      <div class="row"><div><span class="big">${total}</span> <span class="muted">m climbed together</span></div></div>
      ${mountain(total)}
      <p class="muted">${next ? `${next.at - total} m to ${next.name}` : 'Your squad reached the summit!'}</p>
      ${state.friends.some(f => f.sample) ? '<p class="muted">Includes two example friends until yours join.</p>' : ''}
    </div>
    <div class="card"><h2>${title}</h2><p class="muted">${sub}</p>
      <button class="btn" id="start">${back ? 'Restart gently' : done ? 'One more round' : 'Start'}</button>
      <button class="btn2" id="later">Not today</button>
    </div>`, 'home');
  on('#start', () => workout(buildPlan(state, back), back));
  on('#later', () => toast('That is okay. The mountain will wait.'));
}

/* ---------- Workout ---------- */
function workout(plan, comeback, index = 0, totalReps = 0) {
  const move = plan[index];
  let reps = 0;
  show(`
    <div class="row"><p class="tag">Move ${index + 1} of ${plan.length}</p><button class="pill" id="quit">Stop</button></div>
    <h1>${move.name}</h1><p class="muted">${move.how}</p>
    <div class="center"><span class="big" id="count">0</span><span class="muted"> / ${move.reps}</span></div>
    <div class="bar"><i id="fill" style="width:0"></i></div>
    ${move.camera ? '<div id="camArea"><button class="btn2" id="cam">Count with my camera</button></div>' : ''}
    <button class="btn" id="tap">+1 rep</button>
    <button class="btn2" id="next">Finish this move</button>
    <p class="muted center">Go at your pace. Stop if anything hurts.</p>`);

  const advance = () => {
    const sum = totalReps + reps;
    if (index + 1 < plan.length) workout(plan, comeback, index + 1, sum);
    else finish(sum, comeback);
  };
  const addRep = () => {
    if (reps >= move.reps) return;
    reps++;
    $('#count').textContent = reps;
    $('#fill').style.width = `${(reps / move.reps) * 100}%`;
    navigator.vibrate?.(30);
    if (reps === move.reps) {
      stopCamera();
      toast('Move done. Nice work.');
      $('#tap').textContent = index + 1 < plan.length ? 'Next move' : 'See my climb';
      $('#tap').onclick = advance;
      $('#next').hidden = true;
    }
  };
  on('#tap', addRep);
  on('#next', advance); // only reps actually done are counted
  on('#quit', () => finish(totalReps + reps, comeback));
  on('#cam', () => {
    $('#camArea').innerHTML = '<div class="cam"><video muted playsinline></video><span id="status">Allow camera access…</span></div>';
    stopCamera = startSquatCamera($('#camArea video'), addRep, msg => {
      const s = $('#status');
      if (s) s.textContent = msg;
    });
  });
}

function finish(reps, comeback) {
  if (!reps) { home(); return; }
  const gained = metresFor(reps, comeback);
  const before = squadMetres();
  state.metres += gained;
  state.last = dayKey();
  if (!state.days.includes(state.last)) state.days = [...state.days, state.last].slice(-60);
  save();
  const camp = CAMPS.find(c => before < c.at && before + gained >= c.at);
  show(`
    <p class="tag">${comeback ? 'Welcome back · double metres' : 'Done'}</p>
    <h1>You lifted your squad ${gained} m.</h1>
    ${mountain(squadMetres())}
    <div class="card center"><span class="big">${reps}</span><p class="muted">reps today</p>
      ${camp ? `<p class="tag">${camp.name} reached!</p>` : ''}</div>
    <button class="btn" id="share">Send my progress to friends</button>
    <button class="btn2" id="done">Back to today</button>`);
  on('#share', () => share(`I just moved our squad ${gained} m up on Climb. Your turn!`));
  on('#done', home);
}

/* ---------- Friends ---------- */
async function share(text) {
  const url = `${location.origin}${location.pathname}#join=` +
    encodeInvite(state.squad, squadMembers().filter(m => !m.sample));
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Link copied. Paste it to your friends.'); }
  } catch (e) {
    if (e.name !== 'AbortError') prompt('Copy this link', url);
  }
}

function friends() {
  const rows = squadMembers().sort((a, b) => b.metres - a.metres).map(m => {
    const gap = m.last ? daysBetween(m.last, dayKey()) : null;
    const when = gap === null ? 'not started yet' : gap <= 0 ? 'moved today' : gap === 1 ? 'moved yesterday' : `resting for ${gap} days`;
    const away = m.id !== state.id && (gap === null || gap >= 2);
    const boosted = state.boosted[m.id] === dayKey();
    return `<div class="card row" style="flex-direction:row">
      <div class="avatar">${esc(m.name.slice(0, 1).toUpperCase())}</div>
      <div class="grow"><h2>${esc(m.name)}${m.id === state.id ? ' (you)' : ''}</h2>
        <p class="muted">${m.metres} m · ${when}${m.sample ? ' · example' : ''}</p></div>
      ${away ? `<button class="pill" data-boost="${esc(m.id)}">${boosted ? 'Sent' : 'Boost'}</button>` : ''}</div>`;
  }).join('');
  show(`<p class="tag">Your squad</p><h1>Nobody climbs alone.</h1>${rows}
    <button class="btn" id="invite">Invite or update friends</button>
    <p class="muted">Progress travels inside the link. After a workout, send it again so friends see your new height. Example friends leave when a real friend joins.</p>`, 'friends');
  on('#invite', () => share('Climb with me! Every rep moves us both up.'));
  on('[data-boost]', async el => {
    const friend = state.friends.find(f => f.id === el.dataset.boost);
    state.boosted[friend.id] = dayKey();
    save();
    el.textContent = 'Sent';
    if (friend.sample) toast(`Example: ${friend.name} would get a friendly nudge`);
    else await share(`${friend.name}, no pressure. The mountain misses you. 2 minutes?`);
  });
}

/* ---------- Me ---------- */
function me() {
  const week = [...Array(7)].map((_, i) => new Date(Date.now() - (6 - i) * 86400000));
  show(`<p class="tag">Me</p><h1>${esc(state.name)}</h1>
    <div class="card"><h2>Last 7 days</h2><div class="days">${week.map(d =>
      `<div class="day ${state.days.includes(dayKey(d)) ? 'on' : ''}">${'SMTWTFS'[d.getDay()]}</div>`).join('')}</div>
      <p class="muted">${state.metres} m added by you, all time. Gaps never take metres away.</p></div>
    <div class="card"><h2>Privacy</h2><p class="muted">No login. Your data stays in this browser. Camera video never leaves your phone.</p></div>
    <button class="btn2" id="demo">Demo: pretend I missed 3 days</button>
    <button class="btn2" id="reset">Start over</button>`, 'me');
  on('#demo', () => {
    state.last = dayKey(new Date(Date.now() - 3 * 86400000));
    state.days = state.days.filter(d => d <= state.last);
    save();
    home();
  });
  on('#reset', () => {
    if (!confirm('Delete your progress on this phone?')) return;
    state = null;
    try { localStorage.removeItem(KEY); } catch { /* nothing stored */ }
    welcome();
  });
}

// An invite link opened while the app is already open in this tab
addEventListener('hashchange', () => {
  pendingInvite = readInvite();
  if (pendingInvite && state) { joinPending(); friends(); }
});

if (state) { joinPending(); home(); } else welcome();
