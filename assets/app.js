(() => {
  'use strict';
  const BASE_PATH = '/jobtrack';
  const API = `${BASE_PATH}/api`;
  const DEMO_EMAIL = 'demo@nevenbubnjar.dev';
  const DEMO_PASSWORD = 'JobTrackDemo2026!';
  const statuses = [
    { id: 'SAVED', label: 'Saved' }, { id: 'APPLIED', label: 'Applied' },
    { id: 'SCREENING', label: 'Screening' }, { id: 'INTERVIEW', label: 'Interview' },
    { id: 'OFFER', label: 'Offer' }, { id: 'REJECTED', label: 'Rejected' }, { id: 'WITHDRAWN', label: 'Withdrawn' },
  ];
  const skillCatalog = [
    ['JavaScript', ['javascript', 'ecmascript', 'js']], ['TypeScript', ['typescript', 'ts']],
    ['React', ['react', 'react.js', 'reactjs']], ['Vue', ['vue', 'vue.js', 'vuejs']], ['Angular', ['angular']],
    ['HTML', ['html', 'html5']], ['CSS', ['css', 'css3']], ['Tailwind CSS', ['tailwind', 'tailwind css']],
    ['Node.js', ['node.js', 'nodejs', 'node']], ['Express', ['express', 'express.js']], ['PHP', ['php']],
    ['Laravel', ['laravel']], ['Python', ['python']], ['Django', ['django']], ['Java', ['java']],
    ['Spring', ['spring boot', 'spring']], ['C#', ['c#', 'c sharp']], ['.NET', ['.net', 'dotnet']],
    ['SQL', ['sql']], ['PostgreSQL', ['postgresql', 'postgres']], ['MySQL', ['mysql']], ['MariaDB', ['mariadb']],
    ['MongoDB', ['mongodb', 'mongo']], ['Redis', ['redis']], ['GraphQL', ['graphql']], ['REST APIs', ['rest api', 'restful api', 'rest apis']],
    ['Docker', ['docker']], ['Kubernetes', ['kubernetes', 'k8s']], ['AWS', ['aws', 'amazon web services']],
    ['Azure', ['azure']], ['Google Cloud', ['google cloud', 'gcp']], ['Git', ['git', 'github']],
    ['CI/CD', ['ci/cd', 'continuous integration', 'continuous delivery']], ['Testing', ['testing', 'unit tests', 'integration tests']],
    ['Vitest', ['vitest']], ['Jest', ['jest']], ['Cypress', ['cypress']], ['Playwright', ['playwright']],
    ['Accessibility', ['accessibility', 'wcag', 'a11y']], ['Figma', ['figma']], ['Agile', ['agile', 'scrum']],
  ];
  const state = { user: null, applications: [], setupRequired: false, page: 'overview', search: '', filter: 'ALL', modal: null, editing: null, toastTimer: null, match: null };
  const $ = (selector, root = document) => root.querySelector(selector);
  const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isDemo = () => state.user?.email === DEMO_EMAIL;
  const statusLabel = (id) => statuses.find((item) => item.id === id)?.label || id;
  const initials = (text = '') => text.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'JT';
  const formatDate = (date, options = { month: 'short', day: 'numeric', year: 'numeric' }) => date ? new Intl.DateTimeFormat('en-US', options).format(new Date(`${date}T12:00:00`)) : '—';
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const daysUntil = (date) => Math.round((new Date(`${date}T12:00:00`).getTime() - new Date(`${todayISO()}T12:00:00`).getTime()) / 86400000);
  const tone = (status) => `status-${String(status || '').toLowerCase()}`;

  async function api(path, options = {}) {
    const response = await fetch(`${API}${path}`, { credentials: 'same-origin', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }
  const json = (body) => JSON.stringify(body);
  function notify(message, error = false) {
    const root = $('#toast-root'); root.innerHTML = `<div class="toast ${error ? 'toast-error' : ''}"><span>${error ? '!' : '✓'}</span>${escapeHtml(message)}<button data-action="dismiss-toast" aria-label="Dismiss notification">×</button></div>`;
    clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => { root.innerHTML = ''; }, 4500);
  }
  async function refresh() { state.applications = (await api('/applications')).applications; render(); }
  function showAuth() {
    const registering = state.page === 'register';
    $('#root').innerHTML = `<main class="auth-layout"><section class="auth-brand-panel"><div class="auth-brand"><span class="brand-mark">J</span><strong>jobtrack<span>.</span></strong></div><div class="auth-copy"><span class="eyebrow"><i></i> YOUR CAREER, IN FOCUS</span><h1>Make every<br><em>next step count.</em></h1><p>Keep applications, interviews, and follow-ups organized. Find the roles where your skills fit best.</p><div class="auth-preview"><div class="auth-preview-head"><span>APPLICATION PIPELINE</span><span>THIS MONTH</span></div><div class="mini-bars"><i style="height:44%"></i><i style="height:68%"></i><i style="height:52%"></i><i style="height:88%"></i><i style="height:64%"></i><i style="height:100%"></i><i style="height:78%"></i></div><div class="auth-preview-foot"><span><b></b> One clear view of your search</span><strong>JOBTRACK</strong></div></div></div><small class="auth-copy-foot">BUILT FOR THE NEXT OPPORTUNITY</small></section><section class="auth-form-panel"><div class="auth-form-wrap"><span class="auth-icon">↗</span><p class="panel-kicker">WELCOME TO JOBTRACK</p><h2>${registering ? 'Create your account' : 'Welcome back'}</h2><p class="auth-subtitle">${registering ? 'Set up your private job search workspace.' : 'Sign in to pick up where you left off.'}</p><form id="auth-form">${registering ? '<label>Full name<input name="name" placeholder="Alex Morgan" autocomplete="name" minlength="2" required></label>' : ''}<label>Email address<input name="email" type="email" placeholder="you@example.com" autocomplete="email" required></label><label>Password<input name="password" type="password" placeholder="At least 10 characters" autocomplete="${registering ? 'new-password' : 'current-password'}" minlength="10" required></label>${registering && state.setupRequired ? '<label>Private setup key<input name="setupKey" placeholder="Key from api/config.php" autocomplete="off" required></label>' : ''}<p class="auth-error" id="auth-error"></p><button class="button-primary auth-submit">${registering ? 'Create account' : 'Sign in'} <span>→</span></button></form><div class="demo-login"><span class="demo-label">PUBLIC DEMO ACCOUNT</span><p>Email <code>${DEMO_EMAIL}</code><br>Password <code>${DEMO_PASSWORD}</code></p><button class="button-secondary" type="button" data-action="fill-demo">Fill demo login</button><small>Shared sample data · read-only access</small></div><div class="auth-switch">${registering ? 'Already have an account?' : 'New to JobTrack?'} <button data-action="toggle-auth">${registering ? 'Sign in' : 'Create an account'}</button></div><div class="auth-secure">🔒 Your job search data is private to your account</div></div><div class="auth-legal">© ${new Date().getFullYear()} JOBTRACK · CAREER MANAGEMENT</div></section></main>`;
  }
  function statusChip(status) { return `<span class="status-chip ${tone(status)}"><i></i>${statusLabel(status)}</span>`; }
  function companyMark(app) { return `<span class="company-mark mark-${(app.company || 'job').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}">${escapeHtml(initials(app.company))}</span>`; }
  function followUpLabel(date) {
    if (!date) return '<span class="muted-dash">No follow-up</span>';
    const diff = daysUntil(date); const label = diff < 0 ? `${Math.abs(diff)}d overdue` : diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : formatDate(date, { month: 'short', day: 'numeric' });
    return `<span class="follow-label ${diff <= 1 ? 'follow-soon' : ''}"><i></i>${label}</span>`;
  }
  function applicationRow(app) {
    return `<article class="application-row"><div class="job-company">${companyMark(app)}<div><strong>${escapeHtml(app.company)}</strong><small>${escapeHtml(app.position)}</small></div></div><div class="job-status">${statusChip(app.status)}</div><div class="job-applied"><small>APPLIED</small><span>${formatDate(app.appliedOn)}</span></div><div class="job-follow"><small>FOLLOW-UP</small>${followUpLabel(app.followUpOn)}</div><div class="job-salary"><small>COMPENSATION</small><span>${escapeHtml(app.salary || 'Not listed')}</span></div><div class="job-actions">${app.jobUrl ? `<a href="${escapeHtml(app.jobUrl)}" target="_blank" rel="noopener noreferrer" title="Open job listing">↗</a>` : ''}<button data-action="edit-application" data-id="${app.id}" title="Edit application">•••</button></div></article>`;
  }
  function stats() {
    const apps = state.applications; const active = apps.filter((a) => !['REJECTED','WITHDRAWN','OFFER'].includes(a.status)).length;
    const interviews = apps.filter((a) => ['INTERVIEW','OFFER'].includes(a.status)).length;
    const offers = apps.filter((a) => a.status === 'OFFER').length;
    const rate = apps.length ? Math.round(interviews / apps.length * 100) : 0;
    return { total: apps.length, active, interviews, offers, rate };
  }
  function upcoming() {
    return state.applications.filter((a) => a.followUpOn && a.status !== 'REJECTED' && a.status !== 'WITHDRAWN' && daysUntil(a.followUpOn) <= 7).sort((a,b) => a.followUpOn.localeCompare(b.followUpOn)).slice(0,5);
  }
  function overviewPage() {
    const s = stats(); const apps = state.applications; const followups = upcoming();
    const pipeline = ['APPLIED','SCREENING','INTERVIEW','OFFER']; const max = Math.max(1, ...pipeline.map((p) => apps.filter((a) => a.status === p).length));
    const recent = [...apps].sort((a,b) => (b.appliedOn || '').localeCompare(a.appliedOn || '')).slice(0, 5);
    return `<section class="page-view"><div class="page-heading"><div><div class="eyebrow-line">${new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric'}).format(new Date()).toUpperCase()} <span>/</span> YOUR OVERVIEW</div><h1>Good ${new Date().getHours()<12?'morning':new Date().getHours()<18?'afternoon':'evening'}, ${escapeHtml(state.user.name.split(' ')[0])}<i>✳</i></h1><p>Here’s the latest on your job search.</p></div><button class="button-primary" data-action="new-application">＋ Add application</button></div><div class="stat-grid"><article class="stat-card"><span class="stat-icon violet">▤</span><div><small>TOTAL APPLICATIONS</small><strong>${s.total}</strong><em>all tracked roles</em></div><span class="stat-spark spark-violet">⌁</span></article><article class="stat-card"><span class="stat-icon blue">◷</span><div><small>ACTIVE APPLICATIONS</small><strong>${s.active}</strong><em>awaiting an outcome</em></div><span class="stat-spark spark-blue">⌁</span></article><article class="stat-card"><span class="stat-icon green">↗</span><div><small>INTERVIEW RATE</small><strong>${s.rate}%</strong><em>${s.interviews} roles reached interview</em></div><span class="stat-spark spark-green">⌁</span></article><article class="stat-card"><span class="stat-icon amber">✳</span><div><small>OFFERS</small><strong>${s.offers}</strong><em>opportunities received</em></div><span class="stat-spark spark-amber">⌁</span></article></div><div class="overview-grid"><section class="panel pipeline-panel"><div class="panel-heading"><div><span class="panel-kicker">YOUR SEARCH</span><h2>Application pipeline</h2></div><button class="text-action" data-action="applications">View all ↗</button></div><div class="pipeline-bars">${pipeline.map((status) => {const count=apps.filter(a=>a.status===status).length;return `<div class="pipeline-row"><span>${statusLabel(status)}</span><div><i class="bar-${status.toLowerCase()}" style="width:${Math.max(count?8:0,Math.round(count/max*100))}%"></i></div><b>${count}</b></div>`;}).join('')}</div><div class="pipeline-foot"><span><i></i> Updated from your applications</span><button data-action="skill-match">Check your skill match →</button></div></section><section class="panel follow-panel"><div class="panel-heading"><div><span class="panel-kicker">STAY IN TOUCH</span><h2>Follow-ups</h2></div><span class="count-pill">${followups.length}</span></div>${followups.length?`<div class="follow-list">${followups.map(a=>`<div class="follow-item">${companyMark(a)}<div><strong>${escapeHtml(a.company)}</strong><small>${escapeHtml(a.position)}</small></div>${followUpLabel(a.followUpOn)}</div>`).join('')}</div>`:'<div class="empty-small"><span>✓</span><b>You’re all caught up</b><small>No follow-ups due this week.</small></div>'}<button class="follow-link" data-action="applications">Review application list <span>↗</span></button></section><section class="panel recent-panel"><div class="panel-heading"><div><span class="panel-kicker">LATEST ACTIVITY</span><h2>Recent applications</h2></div><button class="text-action" data-action="applications">See all ↗</button></div><div class="application-list">${recent.length?recent.map(applicationRow).join(''):'<div class="empty-large"><span>▤</span><h3>Your search starts here</h3><p>Add your first job application to track the process.</p><button class="button-primary" data-action="new-application">＋ Add application</button></div>'}</div></section></div></section>`;
  }
  function applicationsPage() {
    const visible = state.applications.filter((app) => (state.filter === 'ALL' || app.status === state.filter) && `${app.company} ${app.position} ${app.notes}`.toLowerCase().includes(state.search.toLowerCase()));
    return `<section class="page-view"><div class="page-heading"><div><div class="eyebrow-line">YOUR CAREER / APPLICATION TRACKER</div><h1>Applications</h1><p>${visible.length} of ${state.applications.length} applications</p></div><button class="button-primary" data-action="new-application">＋ Add application</button></div><div class="panel applications-panel"><div class="application-toolbar"><label class="search-field"><span>⌕</span><input id="app-search" placeholder="Search companies, roles, notes…" value="${escapeHtml(state.search)}"></label><select id="status-filter"><option value="ALL">All statuses</option>${statuses.map(s=>`<option value="${s.id}" ${state.filter===s.id?'selected':''}>${s.label}</option>`).join('')}</select><span class="results-count">${visible.length} RESULTS</span></div><div class="application-list">${visible.length?visible.map(applicationRow).join(''):'<div class="empty-large"><span>⌕</span><h3>No matching applications</h3><p>Try a different search or status filter.</p></div>'}</div></div></section>`;
  }
  function remindersPage() {
    const items = state.applications.filter((a) => a.followUpOn && a.status !== 'REJECTED' && a.status !== 'WITHDRAWN').sort((a,b) => a.followUpOn.localeCompare(b.followUpOn));
    return `<section class="page-view"><div class="page-heading"><div><div class="eyebrow-line">YOUR CAREER / NEXT STEPS</div><h1>Follow-ups</h1><p>${items.length} reminders across your active applications.</p></div><button class="button-primary" data-action="new-application">＋ Add application</button></div><section class="panel applications-panel"><div class="panel-heading" style="padding:16px 18px"><div><span class="panel-kicker">KEEP THE CONVERSATION MOVING</span><h2>Upcoming and overdue</h2></div><span class="count-pill">${items.length}</span></div><div class="follow-list" style="padding:0 18px 18px">${items.length ? items.map((a) => `<article class="follow-item">${companyMark(a)}<div><strong>${escapeHtml(a.company)} · ${escapeHtml(a.position)}</strong><small>${escapeHtml(a.notes || a.interviewNotes || 'No notes added yet.')}</small></div>${followUpLabel(a.followUpOn)}<button class="button-secondary" data-action="edit-application" data-id="${a.id}">Open</button></article>`).join('') : '<div class="empty-large"><span>✓</span><h3>No follow-ups scheduled</h3><p>Add a reminder date to an application and it will appear here.</p><button class="button-primary" data-action="applications">View applications</button></div>'}</div></section></section>`;
  }
  function matcherPage() {
    const match = state.match;
    const skills = match ? match.skills : [];
    const matched = match ? skills.filter((s) => match.profile.has(s.name.toLowerCase())) : [];
    const missing = match ? skills.filter((s) => !match.profile.has(s.name.toLowerCase())) : [];
    const percent = match && skills.length ? Math.round(matched.length / skills.length * 100) : 0;
    return `<section class="page-view"><div class="page-heading"><div><div class="eyebrow-line">CAREER TOOLS / ROLE FIT</div><h1>Skill match analyzer</h1><p>Compare a job description with your skills to spot strengths and gaps.</p></div><button class="button-secondary" data-action="edit-skills">✎ Edit my skills</button></div><div class="matcher-grid"><section class="panel analyzer-panel"><div class="panel-heading"><div><span class="panel-kicker">JOB DESCRIPTION</span><h2>Paste the role requirements</h2></div><button class="text-action" data-action="example-job">Load example ↗</button></div><form id="analyzer-form"><label for="job-description">Job description or requirements</label><textarea id="job-description" name="description" placeholder="Paste the job description here…\n\nWe look for experience with React, TypeScript, REST APIs, SQL, and accessible interfaces." required>${escapeHtml(match?.description || '')}</textarea><div class="analyzer-form-foot"><small>Analysis runs in your browser. Your text is not sent to an AI service.</small><button class="button-primary">Analyze skill match <span>→</span></button></div></form></section><aside class="panel profile-panel"><div class="panel-heading"><div><span class="panel-kicker">YOUR PROFILE</span><h2>Skills on file</h2></div><button class="icon-action" data-action="edit-skills">✎</button></div><div class="profile-skill-list">${(state.user.skills||'').split(/[,\n]/).map(s=>s.trim()).filter(Boolean).map(s=>`<span>${escapeHtml(s)}</span>`).join('')||'<p>Add your skills so JobTrack can compare them with a role.</p>'}</div><button class="profile-link" data-action="edit-skills">Update skill profile <span>↗</span></button></aside></div>${match?`<section class="match-results"><div class="panel match-score-panel"><div class="match-score" style="--score:${percent}%"><div><strong>${percent}%</strong><small>SKILL MATCH</small></div></div><div><span class="panel-kicker">ROLE FIT SNAPSHOT</span><h2>${skills.length?`${matched.length} of ${skills.length} skills match`:'No supported technologies detected'}</h2><p>${skills.length?'This is a keyword comparison to help guide your review. It is not an automated hiring score.':'Try a description with specific technologies and tools.'}</p></div></div><div class="match-columns"><section class="panel skill-result"><div class="panel-heading"><div><span class="panel-kicker">ALREADY IN YOUR TOOLKIT</span><h2>Matched skills</h2></div><span class="count-pill green-count">${matched.length}</span></div><div class="match-chip-list">${matched.map(s=>`<span class="match-chip matched">✓ ${escapeHtml(s.name)}</span>`).join('')||'<p class="result-empty">No matches yet. Add relevant skills to your profile.</p>'}</div></section><section class="panel skill-result"><div class="panel-heading"><div><span class="panel-kicker">WORTH EXPLORING</span><h2>Skills to develop</h2></div><span class="count-pill amber-count">${missing.length}</span></div><div class="match-chip-list">${missing.map(s=>`<span class="match-chip missing">＋ ${escapeHtml(s.name)}</span>`).join('')||'<p class="result-empty">You have the listed technologies covered.</p>'}</div></section></div></section>`:''}</section>`;
  }
  function render() {
    if (!state.user) { showAuth(); return; }
    const pageTitle = state.page === 'applications' ? 'Applications' : state.page === 'matcher' ? 'Skill match' : state.page === 'reminders' ? 'Follow-ups' : 'Overview';
    const content = state.page === 'applications' ? applicationsPage() : state.page === 'matcher' ? matcherPage() : state.page === 'reminders' ? remindersPage() : overviewPage();
    $('#root').innerHTML = `<div class="app-layout"><aside class="sidebar" id="sidebar"><a href="#" class="brand"><span class="brand-mark">J</span><strong>jobtrack<span>.</span></strong></a><div class="workspace-card"><span class="workspace-avatar">${escapeHtml(initials(state.user.name))}</span><div><small>PERSONAL WORKSPACE</small><strong>${escapeHtml(state.user.name)}</strong></div><span class="chevron">⌄</span></div><p class="nav-caption">MENU</p><nav class="side-nav"><button class="${state.page==='overview'?'active':''}" data-action="overview"><span>▦</span> Overview</button><button class="${state.page==='applications'?'active':''}" data-action="applications"><span>▤</span> Applications <i>${state.applications.length}</i></button><button class="${state.page==='matcher'?'active':''}" data-action="skill-match"><span>✧</span> Skill match</button><button data-action="reminders"><span>◷</span> Follow-ups ${upcoming().length?`<i class="nav-alert">${upcoming().length}</i>`:''}</button></nav><div class="sidebar-tip"><span>✦ CAREER NOTE</span><p>Consistency beats intensity. A thoughtful follow-up can make your application stand out.</p></div><div class="sidebar-bottom"><div class="account-mini"><span class="workspace-avatar">${escapeHtml(initials(state.user.name))}</span><div><strong>${escapeHtml(state.user.name)}</strong><small>${escapeHtml(state.user.email)}</small></div><button data-action="logout" title="Sign out">↗</button></div></div></aside><main class="main-area"><header class="topbar"><button class="mobile-menu" data-action="mobile-menu">☰</button><div class="breadcrumbs"><span>Workspace</span><b>/</b><strong>${pageTitle}</strong></div><div class="topbar-right"><label class="global-search"><span>⌕</span><input id="global-search" placeholder="Search applications…" value="${escapeHtml(state.search)}"></label><button class="icon-button" data-action="edit-skills" title="Edit your skills">✧</button><span class="avatar-mini">${escapeHtml(initials(state.user.name))}</span></div></header>${isDemo()?'<div class="demo-banner">You are viewing the public demo workspace · Read-only</div>':''}${content}</main></div>`;
    if (state.modal) renderModal(); else $('#modal-root').innerHTML = '';
  }
  function modalFrame(title, subtitle, body) { return `<div class="modal-backdrop" data-action="modal-backdrop"><section class="modal"><header class="modal-head"><div><h2>${title}</h2><p>${subtitle}</p></div><button class="icon-button" data-action="close-modal" aria-label="Close">×</button></header>${body}</section></div>`; }
  function renderModal() {
    if (state.modal === 'application') {
      const a = state.editing || {};
      $('#modal-root').innerHTML = modalFrame(state.editing ? 'Edit application' : 'Add an application', 'Keep the details that will help you follow through.', `<form id="application-form" class="modal-form"><div class="form-two"><label>Company<input name="company" value="${escapeHtml(a.company||'')}" placeholder="e.g. Northstar Labs" maxlength="120" required autofocus></label><label>Position<input name="position" value="${escapeHtml(a.position||'')}" placeholder="e.g. Full-Stack Developer" maxlength="160" required></label></div><label>Job listing URL<input type="url" name="jobUrl" value="${escapeHtml(a.jobUrl||'')}" placeholder="https://company.com/careers/role"></label><div class="form-three"><label>Application date<input type="date" name="appliedOn" value="${escapeHtml(a.appliedOn||todayISO())}"></label><label>Status<select name="status">${statuses.map(s=>`<option value="${s.id}" ${a.status===s.id?'selected':''}>${s.label}</option>`).join('')}</select></label><label>Compensation<input name="salary" value="${escapeHtml(a.salary||'')}" placeholder="e.g. €55k–€70k"></label></div><div class="form-two"><label>Follow-up reminder<input type="date" name="followUpOn" value="${escapeHtml(a.followUpOn||'')}"><small>Set a date to keep your next step visible.</small></label><label>Interview notes<textarea name="interviewNotes" rows="3" placeholder="Interview dates, names, questions…">${escapeHtml(a.interviewNotes||'')}</textarea></label></div><label>Notes<textarea name="notes" rows="3" placeholder="What stood out about this role? What should you follow up on?">${escapeHtml(a.notes||'')}</textarea></label><div class="modal-actions">${state.editing?'<button type="button" class="danger-button" data-action="delete-application">Delete application</button>':''}<span></span><button type="button" class="button-secondary" data-action="close-modal">Cancel</button><button class="button-primary">${state.editing?'Save changes':'Add application'} <span>→</span></button></div></form>`);
    }
    if (state.modal === 'skills') {
      $('#modal-root').innerHTML = modalFrame('Your skill profile', 'Separate skills with commas. The analyzer compares these with technologies in a job description.', `<form id="skills-form" class="modal-form"><label>Skills<textarea name="skills" rows="7" placeholder="JavaScript, React, TypeScript, Node.js…">${escapeHtml(state.user.skills||'')}</textarea><small>Only your account stores this list. You can update it whenever your experience changes.</small></label><div class="modal-actions"><span></span><button type="button" class="button-secondary" data-action="close-modal">Cancel</button><button class="button-primary">Save skills</button></div></form>`);
    }
  }
  function analyze(description) {
    const text = description.toLowerCase(); const profile = new Set((state.user.skills || '').split(/[,\n]/).map(s=>s.trim().toLowerCase()).filter(Boolean));
    const found = skillCatalog.filter(([,aliases])=>aliases.some(alias=>new RegExp(`(^|[^a-z0-9+#.])${alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}([^a-z0-9+#.]|$)`,'i').test(text))).map(([name])=>({name}));
    state.match = { description, skills: found, profile }; state.page = 'matcher'; render();
  }
  async function onClick(event) {
    if (event.target.closest('input,textarea,select')) return;
    const target = event.target.closest('[data-action]'); if (!target) return;
    const action = target.dataset.action; const id = target.dataset.id;
    const blocked = ['new-application','edit-application','delete-application','edit-skills'];
    if (isDemo() && blocked.includes(action)) return notify('The public demo account is read-only.', true);
    try {
      if (action === 'toggle-auth') { state.page = state.page === 'register' ? 'login' : 'register'; showAuth(); }
      if (action === 'fill-demo') { state.page = 'login'; showAuth(); $('#auth-form [name=email]').value = DEMO_EMAIL; $('#auth-form [name=password]').value = DEMO_PASSWORD; }
      if (action === 'dismiss-toast') $('#toast-root').innerHTML = '';
      if (action === 'overview') { state.page = 'overview'; render(); }
      if (action === 'applications') { state.page = 'applications'; render(); }
      if (action === 'skill-match') { state.page = 'matcher'; render(); }
      if (action === 'reminders') { state.page = 'reminders'; render(); }
      if (action === 'new-application') { state.editing = null; state.modal = 'application'; renderModal(); }
      if (action === 'edit-application') { state.editing = state.applications.find(a=>a.id===id); state.modal = 'application'; renderModal(); }
      if (action === 'edit-skills') { state.modal = 'skills'; renderModal(); }
      if (action === 'close-modal') { state.modal = null; render(); }
      if (action === 'modal-backdrop' && event.target === target) { state.modal = null; render(); }
      if (action === 'mobile-menu') $('#sidebar').classList.toggle('sidebar-open');
      if (action === 'logout') { await api('/auth/logout',{method:'POST'}); state.user=null; state.applications=[]; state.modal=null; state.page='login'; showAuth(); }
      if (action === 'example-job') {
        const example = `About the role\nWe are looking for a product-minded full-stack engineer to build accessible web applications.\n\nRequirements\n- Strong JavaScript and TypeScript skills\n- Experience with React and Node.js\n- Build REST APIs with Express\n- Work with PostgreSQL and SQL\n- Use Git, Docker, and automated testing`;
        $('#job-description').value = example;
      }
      if (action === 'delete-application' && state.editing && confirm(`Delete the ${state.editing.position} application at ${state.editing.company}?`)) {
        await api(`/applications/${state.editing.id}`,{method:'DELETE'}); state.modal=null; state.editing=null; await refresh(); notify('Application deleted.');
      }
    } catch (error) { notify(error.message,true); }
  }
  async function onSubmit(event) {
    const form = event.target; if (!form.matches('form')) return;
    event.preventDefault(); const data = Object.fromEntries(new FormData(form).entries());
    try {
      if (form.id === 'auth-form') {
        const mode = state.page === 'register' ? 'register' : 'login';
        const result = await api(`/auth/${mode}`,{method:'POST',body:json(data)}); state.user=result.user; state.page='overview'; await refresh();
      }
      if (form.id === 'application-form') {
        const result = state.editing ? await api(`/applications/${state.editing.id}`,{method:'PATCH',body:json(data)}) : await api('/applications',{method:'POST',body:json(data)});
        state.applications=result.applications; state.modal=null; state.editing=null; render(); notify('Application saved.');
      }
      if (form.id === 'skills-form') {
        const result=await api('/profile/skills',{method:'PATCH',body:json(data)}); state.user.skills=result.skills; state.modal=null; render(); notify('Skill profile updated.');
      }
      if (form.id === 'analyzer-form') analyze(data.description);
    } catch(error) { if(form.id==='auth-form') $('#auth-error').textContent=error.message; else notify(error.message,true); }
  }
  document.addEventListener('click',onClick);
  document.addEventListener('submit',onSubmit);
  document.addEventListener('input',(event)=>{
    if(event.target.id==='app-search'||event.target.id==='global-search'){ state.search=event.target.value; if(event.target.id==='global-search'&&state.page!=='applications') state.page='applications'; render(); const field=$('#app-search')||$('#global-search'); field?.focus(); field?.setSelectionRange(state.search.length,state.search.length); }
  });
  document.addEventListener('change',(event)=>{ if(event.target.id==='status-filter'){state.filter=event.target.value;render();} });
  api('/setup/status').then(data=>{state.setupRequired=data.setupRequired;}).catch(()=>{}).finally(()=>{
    api('/auth/me').then(async data=>{state.user=data.user;state.page='overview';await refresh();}).catch(()=>{state.page='login';showAuth();});
  });
})();
