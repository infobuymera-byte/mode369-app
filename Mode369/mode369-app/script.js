// ==========================================
// MODE 369 — Core Logic
// ==========================================
const SESSION_KEY = 'mode369_session_v6';
const USER_KEY = e => 'mode369_user_v6_' + e;

// Auto-detect user timezone silently
const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

const CATEGORIES = ['Business', 'Health', 'Wealth', 'Relationships', 'Impact'];

let state = null;
let currentScreen = 'welcome';
let onboarding = null;
let ritualModal = null;

const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => { if (!d) return '—'; const dt = new Date(d + 'T00:00:00'); return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };

function save() { try { if (state && state.profile.email) localStorage.setItem(USER_KEY(state.profile.email), JSON.stringify(state)); } catch(e){} }
function loadFor(e) { try { const r = localStorage.getItem(USER_KEY(e)); return r ? JSON.parse(r) : null; } catch{ return null; } }
function getSession() { try { return localStorage.getItem(SESSION_KEY); } catch{ return null; } }
function setSession(e) { try { localStorage.setItem(SESSION_KEY, e); } catch{} }
function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch{} }

let toastTimer;
function toast(msg) {
  const r = document.getElementById('toast-root');
  r.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => r.innerHTML = '', 2500);
}

function getActiveGoal() {
  if (!state || !state.goals || state.goals.length === 0) return null;
  return state.goals.find(g => g.id === state.activeGoalId) || state.goals[0];
}

function getActiveConversation() {
  const goal = getActiveGoal();
  if (!state || !goal) return null;
  let conv = state.conversations.find(c => c.goalId === goal.id);
  if (!conv) {
    conv = { id: uid(), goalId: goal.id, stage: 'clarify', messages: [{ role: 'ai', content: `Welcome to MODE 369. I am your personal AI strategist.\n\nI have noted your primary goal: **${goal.title}**.\n\nTo build the perfect roadmap for you, I need a bit of context. **What is your current starting point with this goal?**` }] };
    state.conversations.push(conv);
  }
  return conv;
}

function ensureTodayRitual() {
  const k = today();
  if (!state.rituals[k]) {
    state.rituals[k] = { morning: { done: 0, target: 3 }, afternoon: { done: 0, target: 6 }, evening: { done: 0, target: 9 } };
  }
  return state.rituals[k];
}

async function generateCoachReply(msg) {
  const goal = getActiveGoal();
  const conv = getActiveConversation();
  try {
    const res = await fetch('/api/coach', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stage: conv.stage,
        goal: { title: goal.title, category: goal.category, deadline: goal.deadline, minutes_per_day: goal.minutesPerDay },
        messages: conv.messages.map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }))
      })
    });
    if (!res.ok) throw new Error('Network error');
    const data = await res.json();
    if (data.type === 'roadmap') return { type: 'roadmap', roadmap: { ...data.roadmap, goalId: goal.id } };
    return { type: 'text', text: data.text || "I understand. Let's keep moving forward." };
  } catch (err) {
    return { type: 'text', text: "I'm having trouble connecting right now. Please try again in a moment." };
  }
}

// ==========================================
// Rendering
// ==========================================
function render() {
  const app = document.getElementById('app');
  if (!app) return;
  let html = '';
  try {
    switch (currentScreen) {
      case 'welcome': html = renderWelcome(); break;
      case 'signup': html = renderSignup(); break;
      case 'signin': html = renderSignin(); break;
      case 'onboarding': html = renderOnboarding(); break;
      case 'home': html = renderHome(); break;
      case 'coach': html = renderCoach(); break;
      case 'goals': html = renderGoals(); break;
      case 'progress': html = renderProgress(); break;
      case 'profile': html = renderProfile(); break;
      default: html = renderWelcome();
    }
  } catch (e) { html = `<div style="padding:40px;text-align:center;">Something went wrong. <button class="btn primary mt" onclick="location.reload()">Reload Page</button></div>`; }
  
  if (ritualModal) html += renderRitualModal();
  app.innerHTML = html;

  if (currentScreen === 'coach') {
    const log = document.getElementById('chat-log');
    if (log) log.scrollTop = log.scrollHeight;
  }
}

function renderHeader() {
  const i = (state?.profile?.name || 'A')[0].toUpperCase();
  return `<header class="header">
    <div class="brand">MODE <span>369</span><small>INTELLIGENT EXECUTION</small></div>
    <div class="avatar">${i}</div>
  </header>`;
}

function renderBottomNav(active) {
  const icons = {
    home: `<svg viewBox="0 0 24 24"><path d="M3 12l9-9 9 9M5 10v10h14V10"/></svg>`,
    coach: `<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/></svg>`,
    goals: `<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm0-14a6 6 0 1 0 6 6 6 6 0 0 0-6-6zm0 10a4 4 0 1 1 4-4 4 4 0 0 1-4 4zm0-6a2 2 0 1 0 2 2 2 2 0 0 0-2-2z"/></svg>`,
    progress: `<svg viewBox="0 0 24 24"><path d="M3 3v18h18M8 17v-6m6 6V9m4 8V5"/></svg>`,
    profile: `<svg viewBox="0 0 24 24"><path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z"/></svg>`
  };
  const items = [['home', 'Home'], ['coach', 'Coach'], ['goals', 'Goals'], ['progress', 'Progress'], ['profile', 'Profile']];
  return `<nav class="bottom-nav">${items.map(([k, l]) => `<button class="nav-item ${active === k ? 'active' : ''}" onclick="nav('${k}')">${icons[k]}${l}</button>`).join('')}</nav>`;
}

function renderWelcome() {
  return `<div style="height: 100%; display: flex; flex-direction: column; padding: 60px 24px 40px; text-align: center; justify-content: center;">
    <div class="text-tiny mb" style="color: var(--accent);">Premium AI Coaching</div>
    <h1 class="text-large" style="font-size: 36px; margin-bottom: 16px;">Turn your vision into reality.</h1>
    <p class="text-small" style="font-size: 16px; margin-bottom: 48px; line-height: 1.6;">Transform your biggest ambitions into structured, daily execution with your personal AI strategist.</p>
    
    <div style="display: flex; flex-direction: column; gap: 12px; margin-top: auto;">
      <button class="btn primary" onclick="nav('signup')">Get Started</button>
      <button class="btn ghost" onclick="nav('signin')">Sign In</button>
    </div>
  </div>`;
}

function renderSignup() {
  return `<div style="padding: 40px 24px; height: 100%; display: flex; flex-direction: column;">
    <button class="btn ghost small mb" onclick="nav('welcome')" style="width: auto; align-self: flex-start; padding: 8px 12px;">← Back</button>
    <h1 class="text-large mt">Create your profile</h1>
    <p class="text-small mb" style="margin-bottom: 32px;">Set up your secure private workspace.</p>
    <form onsubmit="handleSignup(event)" style="flex: 1;">
      <div class="field"><label>Full Name</label><input class="input" id="signup-name" placeholder="e.g. Alexander" required></div>
      <div class="field"><label>Email Address</label><input class="input" type="email" id="signup-email" placeholder="you@domain.com" required></div>
      <button type="submit" class="btn primary mt" style="margin-top: 32px;">Create Account</button>
    </form>
  </div>`;
}

function renderSignin() {
  return `<div style="padding: 40px 24px; height: 100%; display: flex; flex-direction: column;">
    <button class="btn ghost small mb" onclick="nav('welcome')" style="width: auto; align-self: flex-start; padding: 8px 12px;">← Back</button>
    <h1 class="text-large mt">Welcome back</h1>
    <p class="text-small mb" style="margin-bottom: 32px;">Sign in to continue your progress.</p>
    <form onsubmit="handleSignin(event)" style="flex: 1;">
      <div class="field"><label>Email Address</label><input class="input" type="email" id="signin-email" placeholder="you@domain.com" required></div>
      <button type="submit" class="btn primary mt" style="margin-top: 32px;">Sign In</button>
    </form>
  </div>`;
}

function renderOnboarding() {
  const o = onboarding;
  let body = '';
  if (o.step === 1) {
    body = `<h1 class="text-large mt">Let's get to know you</h1><p class="text-small mb" style="margin-bottom: 32px;">Tell us a bit about yourself.</p>
      <form onsubmit="handleOb1(event)">
        <div class="field"><label>What should we call you?</label><input class="input" id="ob-name" value="${esc(o.name)}" required></div>
        <button type="submit" class="btn primary mt" style="margin-top: 32px;">Continue</button>
      </form>`;
  } else if (o.step === 2) {
    body = `<h1 class="text-large mt">What is your primary goal?</h1><p class="text-small mb" style="margin-bottom: 32px;">What is the single most important thing you want to achieve right now?</p>
      <form onsubmit="handleOb2(event)">
        <div class="field"><label>Your Goal</label><textarea class="input" id="ob-goal" rows="3" placeholder="e.g. Launch my business to $10k MRR" required>${esc(o.goal)}</textarea></div>
        <div class="field"><label>Category</label><div style="display:flex; gap:8px; flex-wrap:wrap;">${CATEGORIES.map(c => `<button type="button" class="btn ${o.category === c ? 'primary' : 'ghost'} small" onclick="setCat('${c}')">${c}</button>`).join('')}</div></div>
        <div class="field" style="margin-top: 20px;"><label>Target Date</label><input class="input" type="date" id="ob-deadline" value="${esc(o.deadline)}"></div>
        <button type="submit" class="btn primary mt" style="margin-top: 32px;">Continue</button>
      </form>`;
  } else {
    body = `<h1 class="text-large mt">You're all set.</h1><p class="text-small mb" style="margin-bottom: 32px;">Your AI coach is ready to build your roadmap.</p>
      <div class="card mb" style="background: var(--surface);">
        <div class="text-tiny mb">Your Goal</div>
        <p style="font-weight: 700; font-size: 18px; margin-bottom: 12px; line-height: 1.3;">${esc(o.goal)}</p>
        <div style="height:1px;background:var(--border);margin:16px 0;"></div>
        <p class="text-small" style="font-weight: 600;">${esc(o.category)} · Target: ${esc(o.deadline)}</p>
      </div>
      <div class="row" style="margin-top: 32px;"><button class="btn ghost" onclick="obBack()">Edit</button><button class="btn primary" onclick="finishOnboarding()">Enter MODE 369</button></div>`;
  }
  return `<div style="padding: 40px 24px;">${body}</div>`;
}

function renderHome() {
  const goal = getActiveGoal();
  if (!state || !goal) return '<div style="padding:40px;text-align:center;">Loading…</div>';
  const td = today();
  const actions = state.actions.filter(a => a.goalId === goal.id && a.scheduledDate <= td);
  const done = actions.filter(a => a.status === 'done').length;
  const pct = actions.length ? Math.round(done / actions.length * 100) : 0;
  const next = actions.find(a => a.status === 'pending');
  const ritual = ensureTodayRitual();
  const rPct = Math.round((ritual.morning.done + ritual.afternoon.done + ritual.evening.done) / 18 * 100);
  
  const r = 62, c = 2 * Math.PI * r, off = c - (pct / 100) * c;

  return `${renderHeader()}<main>
    <div class="card">
      <div class="text-tiny mb">Current Goal</div>
      <h3 class="text-medium" style="margin-bottom: 4px;">${esc(goal.title)}</h3>
      <p class="text-small" style="margin-bottom: 24px;">${esc(goal.category)}</p>
      
      <div class="ring-wrap">
        <div class="ring" style="width: 140px; height: 140px;">
          <svg width="140" height="140"><circle cx="70" cy="70" r="${r}" stroke="var(--bg)" stroke-width="10" fill="none"/><circle cx="70" cy="70" r="${r}" stroke="var(--accent)" stroke-width="10" fill="none" stroke-dasharray="${c}" stroke-dashoffset="${off}" stroke-linecap="round" style="transition: stroke-dashoffset 0.6s var(--spring)"/></svg>
          <div class="ring-center"><div class="ring-pct">${pct}%</div><div class="ring-label">Progress</div></div>
        </div>
      </div>
      <div class="center text-small">${done} of ${actions.length} tasks completed</div>
    </div>

    <div class="card">
      <div class="text-tiny mb">Next Task</div>
      ${next ? `<div class="mission" onclick="toggleAction('${next.id}')"><div class="check">✓</div><div><div class="title">${esc(next.title)}</div><div class="meta">Takes about ${next.effortMinutes || 15} minutes</div></div></div>` : `<div class="center text-small" style="padding: 16px 0;">All tasks completed for today.</div>`}
    </div>

    <div class="card">
      <div class="text-tiny mb">3-6-9 Daily Routine</div>
      <p class="text-small" style="margin-bottom: 16px;">Mental conditioning cycles.</p>
      <div class="ritual-grid">${['morning', 'afternoon', 'evening'].map(t => {
        const rr = ritual[t];
        return `<div class="ritual-tile ${rr.done >= rr.target ? 'complete' : ''}"><div class="lbl">${t}</div><div class="count">${rr.done}<small>/${rr.target}</small></div><button class="tap" onclick="openRitual('${t}')">${rr.done >= rr.target ? 'Done' : 'Start'}</button></div>`;
      }).join('')}</div>
      <div class="center text-small mt">${rPct}% completed</div>
    </div>

    <div class="card" style="background: var(--text-main); color: white; border: none; padding: 20px;">
      <div class="text-tiny" style="color: rgba(255,255,255,0.6); margin-bottom: 12px;">AI Coach</div>
      <button class="btn" style="background: white; color: var(--text-main);" onclick="nav('coach')">Open Chat</button>
    </div>
  </main>${renderBottomNav('home')}`;
}

function renderCoach() {
  const conv = getActiveConversation();
  if (!state || !conv) return '<div style="padding:40px;text-align:center;">Connecting…</div>';
  return `${renderHeader()}<main style="padding-bottom: 160px;">
    <div class="text-tiny" style="text-align: center; margin-bottom: 24px;">AI Chat</div>
    <div class="chat-log" id="chat-log">${conv.messages.map(m => `<div class="msg ${m.role === 'ai' ? 'ai' : 'user'}">${esc(m.content)}</div>`).join('')}${state.coachBusy ? '<div class="msg ai" style="opacity: 0.5;">Coach is thinking...</div>' : ''}</div>
    <div class="chat-dock">
      <form onsubmit="sendCoach(event)" style="display: flex; gap: 10px;">
        <input class="input" id="chat-input" placeholder="Type a message..." style="flex: 1; padding: 14px;">
        <button type="submit" class="btn primary" style="width: auto; padding: 0 24px;">Send</button>
      </form>
    </div>
  </main>${renderBottomNav('coach')}`;
}

function renderGoals() {
  const goal = getActiveGoal();
  if (!state || !goal) return '<div style="padding:40px;text-align:center;">Loading…</div>';
  const ms = state.milestones.filter(m => m.goalId === goal.id);
  if (ms.length === 0) return `${renderHeader()}<main><div class="card center" style="padding: 40px 20px;"><p class="text-small mb">Your roadmap has not been generated yet.</p><button class="btn primary mt" onclick="nav('coach')">Generate Roadmap</button></div></main>${renderBottomNav('goals')}`;
  
  return `${renderHeader()}<main>
    <div class="card">
      <div class="text-tiny mb">Active Goal</div>
      <h3 class="text-medium">${esc(goal.title)}</h3>
      <p class="text-small">${esc(goal.category)}</p>
    </div>
    ${ms.map(m => {
      const actions = state.actions.filter(a => a.milestoneId === m.id);
      return `<div class="card">
        <div class="text-tiny mb">${esc(m.title)}</div>
        ${actions.map(a => `<div class="mission ${a.status === 'done' ? 'done' : ''}" onclick="toggleAction('${a.id}')"><div class="check">✓</div><div><div class="title">${esc(a.title)}</div><div class="meta">Takes about ${a.effortMinutes} minutes</div></div></div>`).join('')}
      </div>`;
    }).join('')}
  </main>${renderBottomNav('goals')}`;
}

function renderProgress() {
  const goal = getActiveGoal();
  if (!state || !goal) return '<div style="padding:40px;text-align:center;">Loading…</div>';
  const ms = state.milestones.filter(m => m.goalId === goal.id);
  const msDone = ms.filter(m => m.status === 'done').length;
  const actions = state.actions.filter(a => a.goalId === goal.id);
  const aDone = actions.filter(a => a.status === 'done').length;
  
  return `${renderHeader()}<main>
    <div class="card">
      <div class="text-tiny mb">Milestone Completion</div>
      <h3 class="text-large">${msDone} of ${ms.length}</h3>
      <div class="progress-bar"><div class="progress-fill" style="width: ${ms.length ? msDone/ms.length*100 : 0}%"></div></div>
    </div>
    <div class="card">
      <div class="text-tiny mb">Task Execution</div>
      <h3 class="text-large">${aDone} of ${actions.length}</h3>
      <div class="progress-bar"><div class="progress-fill" style="width: ${actions.length ? aDone/actions.length*100 : 0}%"></div></div>
    </div>
  </main>${renderBottomNav('progress')}`;
}

function renderProfile() {
  return `${renderHeader()}<main>
    <div class="card center">
      <div class="avatar" style="width: 72px; height: 72px; font-size: 28px; margin: 0 auto 20px;">${state.profile.name[0].toUpperCase()}</div>
      <h2 class="text-medium">${esc(state.profile.name)}</h2>
      <p class="text-small">${esc(state.profile.email)}</p>
    </div>
    <div class="card">
      <button class="btn ghost mb" onclick="signOut()">Sign Out</button>
      <button class="btn ghost" style="color: var(--danger); border-color: var(--danger);" onclick="wipe()">Delete Account</button>
    </div>
  </main>${renderBottomNav('profile')}`;
}

function renderRitualModal() {
  const r = ensureTodayRitual()[ritualModal];
  return `<div class="modal-bg show" onclick="closeRitual(event)">
    <div class="modal" onclick="event.stopPropagation()">
      <div class="text-tiny" style="text-align: center; margin-bottom: 20px;">${ritualModal} Routine</div>
      <div class="center mb"><div style="font-size: 56px; font-weight: 800; color: var(--accent); letter-spacing: -2px;">${r.done} <span style="font-size: 24px; color: var(--text-muted);">of ${r.target}</span></div></div>
      <p class="text-small center mb" style="margin-bottom: 32px;">Read your affirmation aloud with intent, then tap to count.</p>
      <button class="btn primary mb" onclick="tapRitual('${ritualModal}')" ${r.done >= r.target ? 'disabled' : ''}>${r.done >= r.target ? 'Completed ✓' : 'Count (+1)'}</button>
      <button class="btn ghost" onclick="closeRitual(event)">Close</button>
    </div>
  </div>`;
}

// Handlers
window.nav = (screen) => { currentScreen = screen; render(); };

window.handleSignup = (e) => {
  e.preventDefault();
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value.toLowerCase();
  const ex = loadFor(email);
  if (ex) { state = ex; } else {
    state = { profile: { name, email, timezone: userTimezone, onboarded: false }, activeGoalId: null, goals: [], milestones: [], actions: [], rituals: {}, conversations: [] };
  }
  setSession(email); save();
  if (!state.profile.onboarded) startOb(); else nav('home');
};

window.handleSignin = (e) => {
  e.preventDefault();
  const email = document.getElementById('signin-email').value.toLowerCase();
  const ex = loadFor(email);
  if (!ex) { toast('Account not found'); return; }
  state = ex; setSession(email); save();
  if (!state.profile.onboarded) startOb(); else nav('home');
};

function startOb() {
  onboarding = { step: 1, name: state.profile.name, timezone: userTimezone, goal: '', category: 'Business', deadline: addDays(today(), 90) };
  nav('onboarding');
}

window.obBack = () => { onboarding.step--; render(); };
window.setCat = (c) => { onboarding.category = c; render(); };

window.handleOb1 = (e) => {
  e.preventDefault();
  onboarding.name = document.getElementById('ob-name').value;
  onboarding.step = 2; render();
};

window.handleOb2 = (e) => {
  e.preventDefault();
  onboarding.goal = document.getElementById('ob-goal').value;
  onboarding.deadline = document.getElementById('ob-deadline').value;
  onboarding.step = 3; render();
};

window.finishOnboarding = () => {
  state.profile.onboarded = true;
  state.profile.timezone = onboarding.timezone;
  const goal = { id: uid(), title: onboarding.goal, category: onboarding.category, deadline: onboarding.deadline, minutesPerDay: 30, createdAt: today() };
  state.goals = [goal]; state.activeGoalId = goal.id;
  state.conversations.push({ id: uid(), goalId: goal.id, stage: 'clarify', messages: [{ role: 'ai', content: `Welcome to MODE 369. I am your personal AI strategist.\n\nI have noted your primary goal: **${goal.title}**.\n\nTo build the perfect roadmap for you, I need a bit of context. **What is your current starting point with this goal?**` }] });
  save(); nav('coach');
};

window.sendCoach = async (e) => {
  e.preventDefault();
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text || state.coachBusy) return;
  input.value = '';
  
  const conv = getActiveConversation();
  conv.messages.push({ role: 'user', content: text });
  state.coachBusy = true; save(); render();

  const res = await generateCoachReply(text);
  state.coachBusy = false;

  if (res.type === 'roadmap') {
    state.pendingRoadmap = res.roadmap;
    conv.stage = 'propose';
    conv.messages.push({ role: 'ai', content: `Your roadmap is ready. I have organized it into milestones and daily tasks in your workspace.` });
    approveRoadmap();
  } else {
    conv.messages.push({ role: 'ai', content: res.text });
    save(); render();
  }
};

function approveRoadmap() {
  const p = state.pendingRoadmap; const goal = getActiveGoal();
  p.milestones.forEach((m, mi) => {
    const mid = uid();
    state.milestones.push({ id: mid, goalId: goal.id, title: m.title, status: 'pending' });
    m.actions.forEach((a, ai) => {
      state.actions.push({ id: uid(), goalId: goal.id, milestoneId: mid, title: a.title, effortMinutes: a.effort_minutes, scheduledDate: addDays(today(), mi + ai), status: 'pending' });
    });
  });
  state.pendingRoadmap = null; save(); nav('home');
}

window.toggleAction = (id) => {
  const a = state.actions.find(x => x.id === id);
  a.status = a.status === 'done' ? 'pending' : 'done'; save(); render();
};

window.openRitual = (phase) => { ritualModal = phase; render(); };
window.closeRitual = (e) => { if (e.target.classList.contains('modal-bg') || e.target.tagName === 'BUTTON') { ritualModal = null; render(); } };
window.tapRitual = (phase) => {
  const r = ensureTodayRitual()[phase];
  if (r.done < r.target) { r.done++; save(); render(); if (r.done === r.target) toast('Routine Complete!'); }
};

window.signOut = () => { clearSession(); state = null; nav('welcome'); };
window.wipe = () => { if (confirm('Are you sure you want to delete all your data?')) { localStorage.removeItem(USER_KEY(state.profile.email)); signOut(); } };

// ==========================================
// 3D INTERACTIVE BACKGROUND (Three.js)
// ==========================================
function init3D() {
  if (typeof THREE === 'undefined') return;
  const canvas = document.getElementById('bg-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 6;

  const group = new THREE.Group();
  scene.add(group);

  // Premium Floating Glass Ring
  const geometry = new THREE.TorusGeometry(2, 0.4, 64, 100);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.1,
    roughness: 0.1,
    transmission: 0.95, // Glass effect
    thickness: 1.5,
    ior: 1.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    side: THREE.DoubleSide
  });

  const torus = new THREE.Mesh(geometry, material);
  torus.rotation.x = Math.PI / 4;
  group.add(torus);

  // Lighting
  const ambient = new THREE.AmbientLight(0xffffff, 1.5);
  scene.add(ambient);

  const dirLight = new THREE.DirectionalLight(0xffffff, 2);
  dirLight.position.set(5, 5, 5);
  scene.add(dirLight);

  // Subtle color accents (Indigo and Soft Pink)
  const light1 = new THREE.PointLight(0x4F46E5, 6, 20);
  light1.position.set(-4, 4, 2);
  scene.add(light1);

  const light2 = new THREE.PointLight(0xF43F5E, 6, 20);
  light2.position.set(4, -4, 2);
  scene.add(light2);

  let targetX = 0, targetY = 0;
  window.addEventListener('pointermove', (e) => {
    targetX = (e.clientX / window.innerWidth - 0.5) * 1.5;
    targetY = (e.clientY / window.innerHeight - 0.5) * 1.5;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    // Gentle float
    torus.position.y = Math.sin(t * 1.2) * 0.2;
    
    // Parallax follow
    group.rotation.y += (targetX - group.rotation.y) * 0.05;
    group.rotation.x += (targetY - group.rotation.x) * 0.05;

    // Slow spin
    torus.rotation.z += 0.005;

    renderer.render(scene, camera);
  }
  animate();
}

// Boot
init3D();
const session = getSession();
if (session) { const ex = loadFor(session); if (ex) { state = ex; if (!state.profile.onboarded) startOb(); else nav('home'); } } else { nav('welcome'); }