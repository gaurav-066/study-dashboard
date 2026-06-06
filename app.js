// ── STATE ──────────────────────────────────────────────────────────────────
const S = {
  get(k, def) {
    try { const v = localStorage.getItem(k); return v !== null ? JSON.parse(v) : def; }
    catch { return def; }
  },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

function getTodayKey() { return new Date().toISOString().slice(0, 10); }

function getState() {
  const today = getTodayKey();
  return {
    today,
    coreDone: S.get(`core_${today}`, { dsa: false, devops: false, github: false }),
    customTasks: S.get(`custom_${today}`, []),
    striverDone: S.get('striver_done', []),
    linuxDone: S.get('linux_done', []),
    dsaWeekProblems: S.get('dsa_week_problems', {}),
    dsaTotalProblems: S.get('dsa_total', 0),
    currentWeek: S.get('current_week', 1),
    devopsSessions: S.get('devops_sessions', 0),
    logs: S.get('logs', []),
    streak: S.get('streak', 0),
    lastStreakDate: S.get('last_streak_date', ''),
    timerSessions: S.get(`timer_sessions_${today}`, 0),
    bannerDismissed: S.get(`banner_${today}`, false),
  };
}

// ── TIMER STATE ─────────────────────────────────────────────────────────────
let timerInterval = null;
let timerSeconds = 25 * 60;
let timerRunning = false;
let timerIsBreak = false;
let timerSessionsToday = 0;

// ── STREAK CALC ──────────────────────────────────────────────────────────────
function updateStreak(st) {
  const today = getTodayKey();
  const core = st.coreDone;
  const allDone = core.dsa && core.devops && core.github;
  if (!allDone) return;
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  const yKey = yesterday.toISOString().slice(0, 10);
  let streak = S.get('streak', 0);
  const last = S.get('last_streak_date', '');
  if (last === today) return;
  if (last === yKey) { streak++; }
  else { streak = 1; }
  S.set('streak', streak);
  S.set('last_streak_date', today);
}

// ── RENDER ───────────────────────────────────────────────────────────────────
function render() {
  const st = getState();
  renderBanner(st);
  renderStats(st);
  renderActiveTab(st);
}

function renderBanner(st) {
  const el = document.getElementById('banner');
  if (!el) return;
  if (st.bannerDismissed) { el.style.display = 'none'; return; }
  el.style.display = 'flex';
  const msgs = BRUTAL_MSGS;
  const msg = msgs[Math.floor(Date.now() / (1000 * 60 * 5)) % msgs.length];
  document.getElementById('banner-msg').textContent = msg;
}

function renderStats(st) {
  const coreCount = Object.values(st.coreDone).filter(Boolean).length;
  const totalDSA = S.get('dsa_total', 0);
  const streak = S.get('streak', 0);
  const devopsSessions = S.get('devops_sessions', 0);
  const striverDone = S.get('striver_done', []);
  const linuxDone = S.get('linux_done', []);
  document.getElementById('stat-streak').textContent = streak;
  document.getElementById('stat-core').textContent = coreCount + '/3';
  document.getElementById('stat-dsa').textContent = totalDSA;
  document.getElementById('stat-devops').textContent = devopsSessions;
  document.getElementById('stat-striver').textContent = striverDone.length + '/72';
  document.getElementById('stat-linux').textContent = linuxDone.length + '/25';
}

// ── TABS ──────────────────────────────────────────────────────────────────────
let activeTab = 'today';
function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === 'tab-' + tab));
  render();
}

function renderActiveTab(st) {
  if (activeTab === 'today') renderToday(st);
  if (activeTab === 'striver') renderStriver(st);
  if (activeTab === 'linux') renderLinux(st);
  if (activeTab === 'timer') renderTimer(st);
  if (activeTab === 'log') renderLog(st);
}

// ── TODAY TAB ─────────────────────────────────────────────────────────────────
function renderToday(st) {
  const el = document.getElementById('tab-today');
  const coreCount = Object.values(st.coreDone).filter(Boolean).length;
  const coreItems = [
    { key: 'dsa', icon: '⌨', name: 'DSA session done', time: '6:00 – 8:00 AM' },
    { key: 'devops', icon: '☁', name: 'DevOps session done', time: '10:00 AM – 2:00 PM' },
    { key: 'github', icon: '↑', name: 'GitHub push + 3-line log done', time: '9:00 – 9:30 PM' },
  ];
  const week = S.get('current_week', 1);
  const weekInfo = WEEK_SCHEDULE.find(w => w.week === week);
  const dayProblems = S.get(`dsa_day_${getTodayKey()}`, 0);

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div class="panel-title">Core tasks — <span>${coreCount}/3 done</span></div>
        <div class="progress-wrap" style="width:120px">
          <div class="progress-bar"><div class="progress-fill green" style="width:${Math.round(coreCount/3*100)}%"></div></div>
        </div>
      </div>
      ${coreItems.map(it => `
        <div class="core-task ${st.coreDone[it.key] ? 'done' : ''}" onclick="toggleCore('${it.key}')">
          <div class="task-icon">${it.icon}</div>
          <div class="task-info">
            <div class="task-name">${it.name}</div>
            <div class="task-time">${it.time}</div>
          </div>
          <div class="task-check">${st.coreDone[it.key] ? '✓' : ''}</div>
        </div>
      `).join('')}
    </div>

    <div class="panel">
      <div class="panel-header">
        <div class="panel-title">Today's DSA — <span>Week ${week}: ${weekInfo ? weekInfo.topic : '?'}</span></div>
      </div>
      <div class="dsa-counter">
        <label>Problems solved today:</label>
        <input type="number" min="0" id="dsa-today-input" value="${dayProblems}" />
        <button class="btn sm primary" onclick="logDayProblems()">Log</button>
      </div>
      ${weekInfo ? `
      <div class="progress-wrap">
        <div class="progress-label">
          <span>Week ${week} target</span>
          <span>${S.get('dsa_week_' + week, 0)} / ${weekInfo.target}</span>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, Math.round(S.get('dsa_week_'+week,0)/weekInfo.target*100))}%"></div></div>
      </div>` : ''}
    </div>

    <div class="panel">
      <div class="panel-header">
        <div class="panel-title">Custom tasks today</div>
        <button class="btn sm" onclick="clearDoneTasks()">Clear done</button>
      </div>
      <div class="checklist" id="custom-list">
        ${st.customTasks.length === 0 ? '<div class="empty">No custom tasks. Add one below.</div>' : ''}
        ${st.customTasks.map((t, i) => `
          <div class="check-item ${t.done ? 'done' : ''}" onclick="toggleCustom(${i})">
            <div class="check-box">${t.done ? '✓' : ''}</div>
            <div class="item-title">${t.text}</div>
            <button class="btn sm danger" onclick="event.stopPropagation();deleteCustom(${i})">✕</button>
          </div>
        `).join('')}
      </div>
      <div class="add-task-row">
        <input type="text" id="new-task-input" placeholder="Add a task..." onkeydown="if(event.key==='Enter')addCustomTask()" />
        <button class="btn primary" onclick="addCustomTask()">Add</button>
      </div>
    </div>

    ${renderEveningCheckin(st)}
  `;
}

function renderEveningCheckin(st) {
  const h = new Date().getHours();
  const show = h >= 20;
  const todayLog = S.get('logs', []).find(l => l.date === getTodayKey());
  if (todayLog) {
    return `
    <div class="panel">
      <div class="panel-header"><div class="panel-title">Evening check-in — <span>done</span></div></div>
      <div class="log-entry">
        <div class="log-content">${todayLog.note || '—'}</div>
        <div class="log-badges">
          <span class="badge blue">${todayLog.problems} problems</span>
          <span class="badge ${todayLog.pushed ? 'green' : 'red'}">${todayLog.pushed ? 'pushed' : 'no push'}</span>
        </div>
      </div>
    </div>`;
  }
  return `
  <div class="panel" id="checkin-panel" style="${show ? '' : 'opacity:0.4'}">
    <div class="panel-header">
      <div class="panel-title">Evening check-in ${show ? '' : '— <span>available after 8PM</span>'}</div>
    </div>
    <div class="checkin-form">
      <div class="form-group">
        <label>What did you learn in DevOps today?</label>
        <textarea id="ci-note" rows="3" placeholder="e.g. Learned chmod, chown, set up SSH keys..."></textarea>
      </div>
      <div class="form-group">
        <label>DSA problems solved today</label>
        <input type="number" id="ci-problems" min="0" value="0" />
      </div>
      <div class="form-group">
        <label>Pushed to GitHub?</label>
        <div class="toggle-row">
          <div class="toggle-btn yes" id="ci-yes" onclick="setPush(true)">Yes</div>
          <div class="toggle-btn no" id="ci-no" onclick="setPush(false)">No</div>
        </div>
      </div>
      <button class="btn primary" onclick="submitCheckin()">Submit check-in</button>
    </div>
  </div>`;
}

let pushVal = null;
function setPush(v) {
  pushVal = v;
  document.getElementById('ci-yes')?.classList.toggle('active', v === true);
  document.getElementById('ci-no')?.classList.toggle('active', v === false);
}

function submitCheckin() {
  const note = document.getElementById('ci-note')?.value.trim() || '';
  const problems = parseInt(document.getElementById('ci-problems')?.value) || 0;
  if (pushVal === null) { alert('Did you push to GitHub?'); return; }
  const logs = S.get('logs', []);
  logs.unshift({ date: getTodayKey(), note, problems, pushed: pushVal, ts: Date.now() });
  S.set('logs', logs.slice(0, 60));
  const total = S.get('dsa_total', 0) + problems;
  S.set('dsa_total', total);
  if (pushVal) S.set('devops_sessions', S.get('devops_sessions', 0) + 1);
  updateStreak(getState());
  render();
}

// ── STRIVER TAB ───────────────────────────────────────────────────────────────
let striverExpandedSection = null;
function renderStriver(st) {
  const el = document.getElementById('tab-striver');
  const done = S.get('striver_done', []);
  const currentWeek = S.get('current_week', 1);
  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div class="panel-title">Current week</div>
      </div>
      <div class="week-selector">
        ${WEEK_SCHEDULE.map(w => {
          const wDone = S.get('dsa_week_'+w.week, 0);
          const isDone = wDone >= w.target;
          return `<button class="week-btn ${currentWeek===w.week?'active':''} ${isDone?'done-week':''}" onclick="setWeek(${w.week})">W${w.week}: ${w.topic.split(' ')[0]}</button>`;
        }).join('')}
      </div>
      ${WEEK_SCHEDULE.filter(w => w.week === currentWeek).map(w => `
        <div class="progress-wrap">
          <div class="progress-label"><span>${w.topic}</span><span>${S.get('dsa_week_'+w.week,0)}/${w.target} problems</span></div>
          <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100,Math.round(S.get('dsa_week_'+w.week,0)/w.target*100))}%"></div></div>
        </div>
      `).join('')}
    </div>
    <div class="panel">
      <div class="panel-header">
        <div class="panel-title">Videos — <span>${done.length}/72 watched</span></div>
        <div class="progress-wrap" style="width:120px">
          <div class="progress-bar"><div class="progress-fill blue" style="width:${Math.round(done.length/72*100)}%"></div></div>
        </div>
      </div>
      ${STRIVER_SECTIONS.map(sec => {
        const secDone = sec.videos.filter(id => done.includes(id)).length;
        const isExpanded = striverExpandedSection === sec.tag;
        return `
        <div class="section-toggle ${isExpanded?'':'collapsed'}" onclick="toggleSection('${sec.tag}','striver')">
          <h3>${sec.name}</h3>
          <span class="chip ${secDone===sec.videos.length?'done':''}">${secDone}/${sec.videos.length}</span>
          <span class="arrow">▼</span>
        </div>
        <div class="section-body ${isExpanded?'':'collapsed'}">
          <div class="checklist scroll-list">
            ${sec.videos.map(id => {
              const v = STRIVER_VIDEOS.find(x => x.id === id);
              if (!v) return '';
              const isDone = done.includes(id);
              return `
              <div class="check-item ${isDone?'done':''}" onclick="toggleStriver(${id})">
                <div class="check-box">${isDone?'✓':''}</div>
                <div class="item-title">${v.title}</div>
                <div class="item-meta">${v.dur}</div>
                <a class="item-link" href="${v.url}" target="_blank" onclick="event.stopPropagation()">↗</a>
              </div>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>
  `;
}

// ── LINUX TAB ─────────────────────────────────────────────────────────────────
function renderLinux(st) {
  const el = document.getElementById('tab-linux');
  const done = S.get('linux_done', []);
  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div class="panel-title">Learn Linux TV — Beginners Playlist</div>
        <span class="chip ${done.length===25?'done':''}">${done.length}/25</span>
      </div>
      <div class="progress-wrap" style="margin-bottom:1rem">
        <div class="progress-label"><span>Progress</span><span>${Math.round(done.length/25*100)}%</span></div>
        <div class="progress-bar"><div class="progress-fill green" style="width:${Math.round(done.length/25*100)}%"></div></div>
      </div>
      <div class="checklist scroll-list">
        ${LINUX_VIDEOS.map(v => {
          const isDone = done.includes(v.id);
          return `
          <div class="check-item ${isDone?'done':''}" onclick="toggleLinux(${v.id})">
            <div class="check-box">${isDone?'✓':''}</div>
            <div class="item-title">${v.title}</div>
            <div class="item-meta">${v.dur}</div>
            <a class="item-link" href="${v.url}" target="_blank" onclick="event.stopPropagation()">↗</a>
          </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

// ── TIMER TAB ─────────────────────────────────────────────────────────────────
function renderTimer() {
  const el = document.getElementById('tab-timer');
  const mins = Math.floor(timerSeconds / 60).toString().padStart(2, '0');
  const secs = (timerSeconds % 60).toString().padStart(2, '0');
  el.innerHTML = `
    <div class="panel" style="text-align:center">
      <div class="timer-mode">${timerIsBreak ? 'break time' : 'focus session'}</div>
      <div class="timer-display ${timerIsBreak ? 'break' : ''}" id="timer-display">${mins}:${secs}</div>
      <div class="timer-controls">
        <button class="btn" onclick="setTimerLen(25)">25m</button>
        <button class="btn" onclick="setTimerLen(50)">50m</button>
        <button class="btn" onclick="setTimerLen(90)">90m</button>
      </div>
      <div class="timer-controls">
        <button class="btn primary" onclick="toggleTimer()">${timerRunning ? 'Pause' : 'Start'}</button>
        <button class="btn" onclick="resetTimer()">Reset</button>
      </div>
      <div class="timer-sessions" style="margin-top:1rem">Sessions today: <span>${timerSessionsToday}</span></div>
    </div>
    <div class="panel">
      <div class="panel-header"><div class="panel-title">Pomodoro guide</div></div>
      <div class="checklist">
        <div class="check-item"><div class="item-title">25 min work → 5 min break (standard)</div></div>
        <div class="check-item"><div class="item-title">50 min work → 10 min break (for DSA)</div></div>
        <div class="check-item"><div class="item-title">90 min deep work (for DevOps hands-on)</div></div>
      </div>
    </div>
  `;
}

function tickTimer() {
  if (timerSeconds <= 0) {
    clearInterval(timerInterval);
    timerRunning = false;
    playBeep();
    if (!timerIsBreak) {
      timerSessionsToday++;
      S.set(`timer_sessions_${getTodayKey()}`, timerSessionsToday);
      timerIsBreak = true;
      timerSeconds = 5 * 60;
    } else {
      timerIsBreak = false;
      timerSeconds = 25 * 60;
    }
    renderTimer();
    return;
  }
  timerSeconds--;
  const mins = Math.floor(timerSeconds / 60).toString().padStart(2, '0');
  const secs = (timerSeconds % 60).toString().padStart(2, '0');
  const el = document.getElementById('timer-display');
  if (el) el.textContent = `${mins}:${secs}`;
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
  } else {
    timerRunning = true;
    timerInterval = setInterval(tickTimer, 1000);
  }
  renderTimer();
}

function resetTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  timerIsBreak = false;
  timerSeconds = 25 * 60;
  renderTimer();
}

function setTimerLen(mins) {
  clearInterval(timerInterval);
  timerRunning = false;
  timerIsBreak = false;
  timerSeconds = mins * 60;
  renderTimer();
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 1.5);
  } catch {}
}

// ── LOG TAB ───────────────────────────────────────────────────────────────────
function renderLog(st) {
  const el = document.getElementById('tab-log');
  const logs = S.get('logs', []);
  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div class="panel-title">Daily log — <span>${logs.length} entries</span></div>
      </div>
      ${logs.length === 0 ? '<div class="empty">No entries yet. Complete your first evening check-in.</div>' : ''}
      ${logs.map(l => `
        <div class="log-entry">
          <div class="log-date">${l.date}</div>
          <div class="log-content">${l.note || '(no note)'}</div>
          <div class="log-badges">
            <span class="badge blue">${l.problems} DSA problems</span>
            <span class="badge ${l.pushed?'green':'red'}">${l.pushed?'pushed to GitHub':'no GitHub push'}</span>
          </div>
        </div>
      `).join('')}
    </div>
    <div class="reset-zone">
      <p>Danger zone — this cannot be undone</p>
      <button class="btn danger" onclick="resetToday()">Reset today's tasks</button>
      &nbsp;
      <button class="btn danger" onclick="resetAll()">Reset ALL data</button>
    </div>
  `;
}

// ── ACTIONS ───────────────────────────────────────────────────────────────────
function toggleCore(key) {
  const today = getTodayKey();
  const core = S.get(`core_${today}`, { dsa: false, devops: false, github: false });
  core[key] = !core[key];
  S.set(`core_${today}`, core);
  updateStreak(getState());
  render();
}

function addCustomTask() {
  const inp = document.getElementById('new-task-input');
  const text = inp?.value.trim();
  if (!text) return;
  const today = getTodayKey();
  const tasks = S.get(`custom_${today}`, []);
  tasks.push({ text, done: false });
  S.set(`custom_${today}`, tasks);
  render();
}

function toggleCustom(i) {
  const today = getTodayKey();
  const tasks = S.get(`custom_${today}`, []);
  if (tasks[i]) tasks[i].done = !tasks[i].done;
  S.set(`custom_${today}`, tasks);
  render();
}

function deleteCustom(i) {
  const today = getTodayKey();
  const tasks = S.get(`custom_${today}`, []);
  tasks.splice(i, 1);
  S.set(`custom_${today}`, tasks);
  render();
}

function clearDoneTasks() {
  const today = getTodayKey();
  const tasks = S.get(`custom_${today}`, []).filter(t => !t.done);
  S.set(`custom_${today}`, tasks);
  render();
}

function toggleStriver(id) {
  const done = S.get('striver_done', []);
  const idx = done.indexOf(id);
  if (idx >= 0) done.splice(idx, 1);
  else done.push(id);
  S.set('striver_done', done);
  render();
}

function toggleLinux(id) {
  const done = S.get('linux_done', []);
  const idx = done.indexOf(id);
  if (idx >= 0) done.splice(idx, 1);
  else done.push(id);
  S.set('linux_done', done);
  render();
}

function toggleSection(tag, playlist) {
  if (playlist === 'striver') {
    striverExpandedSection = striverExpandedSection === tag ? null : tag;
    renderStriver(getState());
  }
}

function setWeek(w) {
  S.set('current_week', w);
  render();
}

function logDayProblems() {
  const val = parseInt(document.getElementById('dsa-today-input')?.value) || 0;
  const today = getTodayKey();
  S.set(`dsa_day_${today}`, val);
  const week = S.get('current_week', 1);
  S.set('dsa_week_' + week, val);
  const total = S.get('dsa_total', 0);
  S.set('dsa_total', Math.max(total, val));
  render();
}

function resetToday() {
  if (!confirm('Reset today\'s tasks?')) return;
  const today = getTodayKey();
  S.set(`core_${today}`, { dsa: false, devops: false, github: false });
  S.set(`custom_${today}`, []);
  render();
}

function resetAll() {
  if (!confirm('Delete ALL data? This cannot be undone.')) return;
  localStorage.clear();
  render();
}

function dismissBanner() {
  S.set(`banner_${getTodayKey()}`, true);
  document.getElementById('banner').style.display = 'none';
}

// ── INIT ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  timerSessionsToday = S.get(`timer_sessions_${getTodayKey()}`, 0);
  render();
  setInterval(() => { if (activeTab === 'today') renderStats(getState()); }, 60000);
});
