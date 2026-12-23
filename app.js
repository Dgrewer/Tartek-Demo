(function () {
    'use strict';
    const D = TarTekDomain, S = TarTekStorage, app = document.querySelector('#app'), modal = document.querySelector('#modal');
    const showComponents = new URLSearchParams(location.search).get('vy') === 'komponenter';
    let state = showComponents ? TarTekSeed() : S.read() || TarTekSeed(), view = 'overview', settingKey = '', role = 'admin', employee = '', jobId = '', query = '', filter = 'all', assigneeFilter = 'all', split = false, planDate = D.day(), chat = [], chatSuggestion = null, modalHandler = null, toastTimer, photoURLs = [];
    const usable = s => Array.isArray(s?.workspaces) && s.workspaces.some(w => w.id === s.active) && s.workspaces.every(w => Array.isArray(w.members) && w.members.some(m => m.role === 'admin') && Array.isArray(w.jobs) && Array.isArray(w.modules) && Array.isArray(w.reminders) && Array.isArray(w.resources) && w.settings);
    if (!usable(state)) {
        S.useMemory('Tidigare data har en okänd struktur. De har inte skrivits över. Du använder en tillfällig demo.');
        state = TarTekSeed();
    }
    /* Customer contact came later. Older saved data gets the demo links and messages for the demo jobs that are where the demo left them, and an empty conversation for the rest. */
    function addCustomerContact(s) {
        let changed = false;
        const base = TarTekSeed().workspaces;
        for (const x of s.workspaces)
            for (const j of x.jobs) {
                if (Array.isArray(j.messages))
                    continue;
                const d = base.find(y => y.id === x.id)?.jobs.find(y => y.id === j.id);
                j.messages = d && d.stage === j.stage ? structuredClone(d.messages) : [];
                if (!j.share && d?.share && !s.workspaces.some(y => y.jobs.some(k => k.share?.token === d.share.token)))
                    j.share = { ...d.share };
                changed = true;
            }
        for (const x of s.workspaces)
            if (!x.customerNotices) {
                D.catchUpNotices(x);
                changed = true;
            }
        return changed;
    }
    if (addCustomerContact(state))
        try { S.save(state); } catch { /* Shown as a storage problem when the app first saves. */ }
    const A = globalThis.TarTekAssistant, w = () => state.workspaces.find(w => w.id === state.active), actor = () => role === 'admin' ? { id: leadId(), role: 'admin' } : { id: employee, role: 'employee' }, getJob = id => D.scopedJob(w(), id), getTask = (j, id) => D.scopedTask(j, id), esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), attr = esc;
    const money = x => new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 }).format(Number(x) || 0) + ' kr', name = id => D.member(w(), id)?.name || 'Ej tilldelad', fmt = d => { if (!d)
        return '–'; const days = Math.round((new Date(d + 'T12:00:00') - new Date(D.day() + 'T12:00:00')) / 86400000); return days === 0 ? 'Idag' : days === 1 ? 'Imorgon' : days === -1 ? 'Igår' : new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }); }, longDate = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' }), daysAgo = d => Math.max(0, Math.round((new Date(D.day() + 'T12:00:00') - new Date(d + 'T12:00:00')) / 86400000));
    const paths = { stop: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>', logo: '<path d="M4 5h16M12 5v14M4 5l4 4m12-4-4 4"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>', home: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>', car: '<path d="m5 7 2-4h10l2 4m-14 0-2 5v5h18v-5l-2-5H5ZM5 17v3m14-3v3M7 12h2m6 0h2"/>', carFront: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M5 8 6.7 4h10.6L19 8l2 3v7h-3v-2H6v2H3v-7l2-3Zm2 0h10l-1-2H8L7 8Zm-1 4a1.2 1.2 0 1 0 2.4 0A1.2 1.2 0 0 0 6 12Zm9.6 0a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 0 0-2.4 0Z"/>', calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2"/>', users: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v3"/>', spark: '<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Zm7 1v4m-2-2h4"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3 4 0 .7 3 2 .9 2.7-1.6 2 3.5-2.2 2 .1 2.4 2.2 2-2 3.5-2.8-1.6-2 .9-.7 3H10l-.7-3-2-.9-2.8 1.6-2-3.5 2.2-2v-2.4l-2.2-2 2-3.5 2.8 1.6 2-.9.7-3Z"/>', plus: '<path d="M12 5v14M5 12h14"/>', arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>', chev: '<path d="m9 18 6-6-6-6"/>', back: '<path d="m15 18-6-6 6-6"/>', check: '<path d="m5 12 4 4L19 6"/>', checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', warning: '<path d="M10.3 4.5a2 2 0 0 1 3.4 0l8 13.5A2 2 0 0 1 20 21H4a2 2 0 0 1-1.7-3l8-13.5ZM12 9v4m0 4h.01"/>', shield: '<path d="M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>', invoice: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6m-6 4h6m-6 4h3"/>', search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10M7 5l9 4"/>', lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', phone: '<path d="m4 3 4-1 3 5-3 3a14 14 0 0 0 6 6l3-3 5 3-1 4c-9 3-20-8-17-17Z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', photo: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12" r="4"/><path d="M8 5l1-2h6l1 2"/>', note: '<path d="M4 4h16v13l-4 4H4V4Zm12 17v-4h4M8 8h8m-8 4h8"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', edit: '<path d="m5 16 11-11 3 3L8 19l-4 1 1-4Zm9-9 3 3"/>', play: '<path d="m8 5 12 7-12 7V5Z"/>', pause: '<path d="M9 5v14m6-14v14"/>', layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>', download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>', upload: '<path d="M12 17V5m-5 5 5-5 5 5M4 16v5h16v-5"/>', trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6"/>', refresh: '<path d="M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5m-4 4a8 8 0 0 0 14 5l3-3m0 5v-5h-5"/>', bell: '<path d="M4 18h16l-2-4V9a6 6 0 0 0-12 0v5l-2 4Zm6 3h4"/>', flag: '<path d="M5 21V4h14l-2 4 2 4H5"/>', chat: '<path d="M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V5a1 1 0 0 1 1-1Z"/>', send: '<path d="M21 3 3 10l7 3 3 7 8-17ZM10 13l5-5"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/>', tool: '<path d="M14 7a5 5 0 0 0-6-5l3 3-2 3-3 1-3-3a5 5 0 0 0 5 6l8 8a2 2 0 0 0 3-3l-8-8"/>', key: '<circle cx="8" cy="15" r="5"/><path d="m12 11 8-8m-3 3 3 3m-6 0 3 3"/>', dot: '<circle cx="12" cy="12" r="3"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', house: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z"/>', dots: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>' };
    const ic = (k, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[k] || paths.dot}</svg>`;
    const btn = (label, act, opts = {}) => `<button type="button" class="btn ${opts.class || ''}" data-act="${attr(act)}" ${opts.id ? `data-id="${attr(opts.id)}"` : ''} ${opts.tid ? `data-tid="${attr(opts.tid)}"` : ''} ${opts.extra ? `data-extra="${attr(opts.extra)}"` : ''} ${opts.disabled ? 'disabled' : ''} ${opts.title ? `title="${attr(opts.title)}"` : ''}>${opts.icon ? ic(opts.icon) : ''}${esc(label)}</button>`;
    const badge = (label, cls = '') => `<span class="badge dot ${cls}">${esc(label)}</span>`;
    const activeTasks = j => j.tasks.filter(t => !D.finished(t));
    function statusBadge(status, details = false) {
        if (!status)
            return '';
        const pill = `<span class="status-pill status-${status.code}" data-status="${status.code}">${ic(status.icon, 'sm')} ${esc(status.label)}</span>`;
        if (!details || !status.reason && !status.waiting)
            return pill;
        return `<span class="status-with-detail">${pill}${status.reason ? `<span>${esc(status.reason)}</span>` : ''}${status.waiting ? `<span>${esc(status.waiting)}</span>` : ''}</span>`;
    }
    const jobStatus = j => D.displayStatus(w(), j);
    const colorName = j => D.CAR_COLORS[D.carColor(j.carColor)]?.[0] || '';
    function carSwatch(color) {
        const [label, hex] = D.CAR_COLORS[D.carColor(color)] || ['Färg ej angiven', ''];
        return `<span class="car-swatch${hex ? '' : ' color-unknown'}" data-color="${attr(D.carColor(color))}" style="--car-color:${hex || 'transparent'}" title="${attr(label)}" aria-hidden="true">${ic('carFront')}</span>`;
    }
    function vehicle(j, size = '') {
        const model = esc(j.car), registration = esc(j.reg);
        const details = ['heading', 'card'].includes(size) && colorName(j) ? registration + ', ' + esc(colorName(j).toLowerCase()) : registration;
        const container = size === 'heading' ? 'div' : 'span';
        const name = size === 'heading' ? `<h1 class="vehicle-model">${model}</h1>` : `<strong class="vehicle-model">${model}</strong>`;
        return `<${container} class="vehicle${size ? ' vehicle-large' : ''}${size === 'hero' ? ' vehicle-hero' : ''}">${carSwatch(j.carColor)}<${container} class="vehicle-id">${name}<span class="vehicle-reg">${details}</span></${container}></${container}>`;
    }
    function colorPicker(value = '', labelledBy = '') {
        const selected = D.carColor(value);
        const choices = [...Object.entries(D.CAR_COLORS), ['', ['Ingen färg']]];
        const label = labelledBy ? '' : '<legend>Bilens färg (valfritt)</legend>';
        return `<fieldset class="color-picker"${labelledBy ? ` aria-labelledby="${attr(labelledBy)}"` : ''}>${label}<div class="color-options">${choices.map(([id, [label]]) => `<label class="color-option"><input type="radio" name="carColor" value="${id}" ${id === selected ? 'checked' : ''}><span>${carSwatch(id)}${label}</span></label>`).join('')}</div></fieldset>`;
    }
    const areaName = x => D.MODULES[x]?.name || 'Allmänt';
    /* Undo: the last saved change can be taken back for ten seconds from the toast, as long as nothing else has been saved since. Changes that reach the customer, photos and whole-workspace actions cannot be undone. */
    let lastChange = null;
    const NO_UNDO = /arbetsplats|säkerhetskopia|foto|statussida|statuslänk|skickat|sms/i;
    function toast(msg, error = false, undo = false) { const el = document.querySelector('#toast'); el.textContent = msg; if (undo) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-undo'; b.dataset.undo = ''; b.textContent = 'Ångra'; el.append(' ', b);
    } if (error) { /* F30: a problem stays until it is closed or replaced, so nobody misses it. */
        const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-close'; b.dataset.toastClose = ''; b.setAttribute('aria-label', 'Stäng meddelandet'); b.innerHTML = ic('close'); el.append(b);
    } el.className = 'show' + (error ? ' error' : '') + (undo ? ' has-undo' : '') + (undo && role === 'employee' ? ' big-undo' : ''); el.setAttribute('role', error ? 'alert' : 'status'); clearTimeout(toastTimer); if (!error) {
        /* The message waits while it is pointed at or holds the focus, so there is time to reach Ångra. */
        const hide = () => { if (el.matches(':hover') || el.contains(document.activeElement)) { toastTimer = setTimeout(hide, 2000); return; } el.className = ''; if (undo && lastChange?.after === state) lastChange = null; };
        toastTimer = setTimeout(hide, undo ? 10000 : 4800); } }
    function commit(fn) { const before = state, clone = structuredClone(state), cw = clone.workspaces.find(x => x.id === clone.active); const result = fn(cw, actor(), clone); S.save(clone); state = clone; lastChange = { before, after: clone }; return result; }
    function savedToast(msg) { const undo = !!lastChange && lastChange.after === state && !NO_UNDO.test(msg); if (!undo) lastChange = null; else lastChange.msg = msg; toast(msg, false, undo); }
    function undoLast() {
        const c = lastChange; lastChange = null;
        if (!c || c.after !== state || c.before.active !== state.active) { toast('Det går inte att ångra längre.', true); return; }
        const back = structuredClone(c.before), cw = back.workspaces.find(x => x.id === back.active), now = state.workspaces.find(x => x.id === state.active);
        /* The change goes away, but the job history keeps a line saying it was undone. */
        for (const j of cw.jobs) {
            const after = now.jobs.find(x => x.id === j.id);
            if (after && JSON.stringify(after) !== JSON.stringify(j))
                D.note(cw, j, actor(), `Ångrade: ${c.msg.replace(/\.$/, '')}.`);
        }
        S.save(back); state = back;
        if (jobId && !w().jobs.some(j => j.id === jobId)) { view = 'jobs'; jobId = ''; }
        render(); toast('Ändringen är ångrad.');
    }
    function mutate(fn, msg = 'Sparat') { try {
        const r = commit(fn);
        render();
        if (msg)
            savedToast(msg);
        return r;
    }
    catch (e) {
        toast(e.message, true);
        return undefined;
    } }
    function setView(v) { view = v; jobId = ''; settingKey = ''; render(); window.scrollTo(0, 0); }
    /* In the demo you switch between leads too. The one chosen must still be a lead in this workspace, or it falls back to the owner. */
    let lead = '';
    const leadId = () => { const m = D.member(w(), lead); return m?.role === 'admin' ? m.id : D.owner(w()).id; };
    /* K1: the job card goes back to where it was opened from, and that page lights up in the menu. Planering keeps its day, week and scroll. */
    const ORIGIN = { jobs: 'Jobb', plan: 'Planering', overview: 'Idag', mine: 'Mina jobb', assistant: 'Assistent', reminders: 'Påminnelser' };
    let jobFrom = '', scrollMemo = null;
    const jobOrigin = () => ORIGIN[jobFrom] && (role === 'admin' ? jobFrom !== 'mine' : ['mine'].includes(jobFrom)) ? jobFrom : role === 'admin' ? 'jobs' : 'mine';
    function openJob(id) { getJob(id); if (view !== 'job') { jobFrom = view; scrollMemo = { view, y: window.scrollY }; } jobId = id; view = 'job'; render(); window.scrollTo(0, 0); }
    /* Back one step: the job card, Inställningar, the assistant and every open window get their own place in the browser history.
       The phone's back gesture, swipe back in Safari and the custom edge swipe all go back the same way: a window closes first, then the page before. */
    const SUB_VIEWS = ['job', 'settings', 'assistant', 'reminders'];
    let closeFromPop = false, skipPop = 0, pushAfterBack = false;
    const navState = () => ({ tartek: true, view, jobId, sub: settingKey, depth: history.state?.depth || 0 });
    function track() {
        if (showComponents || onCustomerPage())
            return;
        const s = history.state;
        if (!s?.tartek) { history.replaceState(navState(), ''); return; }
        if (s.modal || skipPop || (s.view === view && s.jobId === jobId && (s.sub || '') === settingKey))
            return;
        if (SUB_VIEWS.includes(view))
            history.pushState({ tartek: true, view, jobId, sub: settingKey, depth: (s.depth || 0) + 1, from: { view: s.view, jobId: s.jobId, sub: s.sub || '' } }, '');
        else
            history.replaceState({ tartek: true, view, jobId, sub: settingKey, depth: s.depth || 0 }, '');
    }
    function pushModalEntry() {
        if (showComponents)
            return;
        if (skipPop) { pushAfterBack = true; return; }
        history.pushState({ ...(history.state || {}), modal: true, href: location.href }, '');
    }
    /* The arrow at the top of the job card and of Mer's pages goes back in the history when that is where it points, so the history stays in step. */
    function backTo(target) {
        if (!onCustomerPage() && history.state?.from?.view === target && !modal.open)
            history.back();
        else {
            setView(target);
            if (scrollMemo?.view === target) window.scrollTo(0, scrollMemo.y);
        }
    }
    function goBack() {
        if (modal.open) {
            if (!modalLocked)
                closeModal();
            return true;
        }
        if (!onCustomerPage() && (history.state?.depth || 0) > 0) {
            history.back();
            return true;
        }
        return false;
    }
    function changeWorkspace(id) { if (id === state.active)
        return; if (!state.workspaces.some(x => x.id === id))
        return; const old = state.active; state.active = id; try {
        S.save(state);
    }
    catch (e) {
        state.active = old;
        toast('Kunde inte spara arbetsplats.', true);
        return;
    } role = 'admin'; settingKey = ''; lead = ''; employee = ''; query = ''; filter = 'all'; assigneeFilter = 'all'; chat = []; chatSuggestion = null; planDate = D.day(); setView('overview'); }
    function changeRole(value) { const m = D.member(w(), value); if (value === 'admin' || m?.role === 'admin') {
        role = 'admin';
        lead = m?.id || '';
        employee = '';
        setView('overview');
    }
    else if (w().members.some(m => m.id === value && m.role === 'employee')) {
        role = 'employee';
        employee = value;
        setView('mine');
    } }
    function workspaceSelect() { return `<select class="workspace-select" data-change="workspace" aria-label="Välj arbetsplats">${state.workspaces.map(x => `<option value="${attr(x.id)}" ${x.id === state.active ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`; }
    function roleSelect() { return `<select class="role-select" data-change="role" aria-label="Välj demoroll">${D.leads(w()).map(m => `<option value="${m.id === D.owner(w()).id ? 'admin' : attr(m.id)}" ${role === 'admin' && leadId() === m.id ? 'selected' : ''}>${esc(m.name)} · arbetsledare</option>`).join('')}${w().members.filter(m => m.role === 'employee' && !m.noApp).map(m => `<option value="${attr(m.id)}" ${role === 'employee' && employee === m.id ? 'selected' : ''}>${esc(m.name)} · medarbetare</option>`).join('')}</select>`; }
    const navItems = () => role === 'admin' ? [['overview', 'Idag', 'house'], ['jobs', 'Jobb', 'car'], ['plan', 'Planering', 'calendar'], ['more', 'Mer', 'menu']] : [['mine', 'Mina jobb', 'tool'], ['more', 'Mer', 'menu']];
    const navActive = v => view === v || (view === 'job' && (v === jobOrigin() || (v === 'more' && ['assistant', 'reminders'].includes(jobOrigin())))) || (v === 'more' && ['assistant', 'settings', 'reminders'].includes(view));
    function nav(mobile = false) { const t = performance.now() - sweepAt, sweeping = mobile && role === 'admin' && t < SPIN_MS; return `<nav class="${mobile ? 'bottom-nav' : 'nav'}${sweeping ? ' sweep' : ''}"${sweeping ? ` style="--spin-delay:-${Math.round(t)}ms"` : ''} aria-label="Huvudmeny">${navItems().map(([v, n, i]) => `<button type="button" data-act="nav" data-extra="${v}" class="${navActive(v) ? 'active' : ''}" ${navActive(v) ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('')}</nav>`; }
    /* For a lead the logo is the way to the assistant: tap to open it, hold to talk. A rainbow ring turns twice when the app opens and when something new has happened. */
    let spinAt = -1e9, sweepAt = -1e9;
    const SPIN_MS = 2400;
    /* Hold to ask is taught until it has been used once. HINT_V is raised when the hold gesture changes, so the hint comes back after such an update.
       n: how many app starts the menu row has shown its rainbow line. done: a hold has opened the assistant. */
    const HINT_KEY = 'tartek-hold-hint', HINT_V = 1;
    let holdHint = (() => { try { const h = JSON.parse(localStorage.getItem(HINT_KEY)); if (h && h.v === HINT_V) return h; return { v: HINT_V, n: 0, done: !!h?.done }; } catch { return { v: HINT_V, n: 0, done: false }; } })();
    const saveHint = () => { try { localStorage.setItem(HINT_KEY, JSON.stringify(holdHint)); } catch { /* the hint simply shows again */ } };
    let sweptThisStart = false;
    /* A: when the app starts, the menu row at the bottom gets the same rainbow as the logo. The first three starts, and once after an update for someone who already knows. */
    function sweepOnStart() { if (sweptThisStart || spinAt < 0) return; sweptThisStart = true; if (holdHint.n >= (holdHint.done ? 1 : 3)) return; sweepAt = spinAt; holdHint.n++; saveHint(); }
    function spin() { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) spinAt = performance.now(); }
    /* compact: the mark alone, for the job view's top bar on a phone. */
    const brand = (compact = false) => { const mark = `<span class="brand-mark">${ic('logo')}</span>`, label = compact ? '' : '<span class="brand-name">tartek.</span>'; if (role !== 'admin' || showComponents)
        return `${mark}${label}`; const t = performance.now() - spinAt, spinning = t < SPIN_MS;
        return `<button type="button" class="brand-btn${compact ? ' brand-compact' : ''}" data-act="assistant-open" aria-label="${compact ? '' : 'tartek. '}Din assistent. Håll in för att prata." title="Tryck för assistenten, håll in för att prata"><span class="brand-ring${spinning ? ' spin' : ''}"${spinning ? ` style="--spin-delay:-${Math.round(t)}ms"` : ''}>${mark}</span>${label}</button>`; };
    /* "Something new" is a new item on the assistant's list or a new unread notice, for the lead who is looking. */
    const seenNews = new Map();
    function checkNews() { if (role !== 'admin' || showComponents) return; const me = actor().id, cw = w();
        const now = new Set([...D.actions(cw).map(a => `${a.type}|${a.jobId}|${a.tid || ''}|${a.text}`), ...D.noticesFor(cw, me).filter(n => !n.read).map(n => n.id), ...cw.jobs.filter(D.unanswered).map(j => 'msg|' + D.messages(j).at(-1).id), ...cw.jobs.flatMap(j => D.messages(j).filter(m => m.kind === 'decision').map(m => 'dec|' + m.id))]);
        const before = seenNews.get(me);
        if (!before || [...now].some(k => !before.has(k))) spin();
        if (!before) sweepOnStart();
        seenNews.set(me, now); }
    let renderedView = '', moreSweepAt = -1e9;
    /* Keyboard and screen reader: the page is redrawn after each choice, so the focus is put back on the same control.
       On a new page it goes to the heading, which a screen reader then reads. Nothing happens on the first page, or behind an open window. */
    let focusPage = null, modalOpener = null;
    const pageKey = () => [onCustomerPage() ? 'kund' : view, jobId, settingKey, role, employee].join('|');
    const FOCUS_KEYS = ['act', 'change', 'id', 'tid', 'extra', 'fold'];
    function focusMark(e = document.activeElement) {
        if (!e || e === document.body) return null;
        const own = app.contains(e), at = e.matches('summary') ? e.parentElement : e, data = FOCUS_KEYS.map(k => at.dataset?.[k]);
        const same = x => x.tagName === e.tagName && FOCUS_KEYS.every((k, i) => (x.matches('summary') ? x.parentElement : x).dataset?.[k] === data[i]) && x.id === e.id && x.name === e.name;
        const named = data.some(Boolean) || !!e.id || !!e.name;
        const list = own && named ? [...app.querySelectorAll(e.tagName)].filter(same) : [];
        return { same, nth: list.indexOf(e), tag: e.tagName, typing: e.matches('textarea, input:not([type=checkbox], [type=radio])'), found: list.length > 0 };
    }
    function focusBack(mark) {
        const list = mark?.found ? [...app.querySelectorAll(mark.tag)].filter(mark.same) : [], el = list[mark?.nth] || list[0];
        /* On a phone a text field would bring the keyboard up again. */
        if (el && el.checkVisibility?.() !== false && !(mark.typing && matchMedia('(pointer: coarse)').matches)) el.focus({ preventScroll: true });
        else if (!mark?.typing) focusHeading();
    }
    function focusHeading() { const h = app.querySelector('main h1, h1'); if (!h) return; h.tabIndex = -1; h.focus({ preventScroll: true }); }
    function render() {
        const key = pageKey(), turned = focusPage !== null && focusPage !== key, mark = focusMark();
        draw();
        if (!modal.open) {
            if (turned) focusHeading();
            else if (focusPage !== null && mark) focusBack(mark);
            focusPage = pageKey();
        }
        else if (focusPage === null) focusPage = key;
        const h = app.querySelector('main h1, h1');
        if (h && !onCustomerPage()) document.title = `${(view === 'overview' ? 'Idag' : view === 'job' ? h.closest('.vehicle, .vehicle-large')?.innerText || h.innerText : h.innerText).replace(/\s+/g, ' ').trim()} – TarTek`;
    }
    function draw() {
        /* Mer → Assistent gets the rainbow line each time Mer is opened, until a hold has opened the assistant. */
        if (view === 'more' && renderedView !== 'more' && !holdHint.done && !matchMedia('(prefers-reduced-motion: reduce)').matches) moreSweepAt = performance.now();
        renderedView = view;
        for (const url of photoURLs)
            URL.revokeObjectURL(url);
        photoURLs = [];
        if (onCustomerPage()) {
            app.innerHTML = customerView();
            if (custWid)
                hydratePhotos(custWid);
            return;
        }
        document.title = TITLE;
        checkNews();
        const currentName = role === 'admin' ? name(leadId()) : name(employee);
        const title = ({ overview: 'Idag', jobs: 'Jobb', job: 'Jobb', plan: 'Planering', mine: 'Mina jobb', more: 'Mer', assistant: 'Assistent', settings: 'Inställningar', reminders: 'Påminnelser' })[view];
        if (role === 'employee' && !['mine', 'job', 'more'].includes(view))
            view = 'mine';
        const main = ({ overview: todayView, jobs: jobsView, job: jobView, plan: planView, mine: () => employeeView(employee), more: moreView, assistant: assistantView, settings: settingsView, reminders: remindersView })[view]();
        const splitPerson = w().members.find(m => m.role === 'employee' && !m.noApp && m.id === previewEmployee)?.id || w().members.find(m => m.role === 'employee' && !m.noApp)?.id;
        app.innerHTML = `<div class="shell view-${view}${view === 'settings' && SETTING_PAGES[settingKey] ? ' view-subpage' : ''}"><aside class="sidebar"><div class="brand">${brand()}</div>${nav()}<div class="side-bottom"><div class="side-note">${esc(w().name)}<br>${esc(currentName)}</div></div></aside><main class="main"><div class="mobile-top"><div class="mobile-line"><div class="mobile-brand">${brand()}</div><div class="mobile-actions">${role === 'admin' && ['overview', 'jobs'].includes(view) ? btn('Nytt jobb', 'new-job', { class: 'primary', icon: 'plus' }) : role === 'admin' && view === 'plan' ? btn('Planera moment', 'plan-pick', { class: 'primary', icon: 'plus' }) : `<span class="mobile-person">${esc(currentName)}</span>`}${bell()}</div></div></div><div class="top-bell">${bell()}</div><div class="content">${S.issue ? `<div class="notice" role="status">${ic('warning', 'sm')} ${esc(S.issue)}</div>` : ''}${split && role === 'admin' && splitPerson && !['settings', 'more'].includes(view) ? `<div class="split-shell"><div>${main}</div><aside class="employee-preview"><div class="preview-heading"><span class="eyebrow">Mobilvy · samma data</span>${ic('layout')}</div><select class="preview-person" data-change="preview" aria-label="Medarbetare i delad vy">${w().members.filter(m => m.role === 'employee' && !m.noApp).map(m => `<option value="${attr(m.id)}" ${m.id === splitPerson ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>${employeeView(splitPerson, true)}</aside></div>` : main}</div></main>${nav(true)}</div>`;
        hydratePhotos();
        if (view === 'plan')
            planAfterRender();
        track();
        setTimeout(noticeCheck);
    }
    /* Notices: a bell at the top right with a red dot while something is unread. */
    function bell() {
        const n = showComponents ? 0 : D.unread(w(), actor().id);
        return `<button type="button" class="bell" data-act="notices" aria-label="${n ? `Notiser, ${n} ${n === 1 ? 'oläst' : 'olästa'}` : 'Notiser'}">${ic('bell')}${n ? '<span class="bell-dot" aria-hidden="true"></span>' : ''}</button>`;
    }
    const noticeTime = iso => { const d = new Date(iso), ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return (ds === D.day() ? '' : fmt(ds) + ' ') + d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }); };
    function noticeState(n) {
        if (n.kind === 'order')
            return D.orderOpen(w(), n) ? 'Väntar på ditt OK' : n.answer?.type === 'ok' ? 'Du har bekräftat' : n.answer?.type === 'message' ? 'Du har svarat' : 'Inte längre aktuell';
        if (n.kind === 'reply')
            return D.replyOpen(w(), n) ? 'Väntar på dig' : 'Hanterat';
        if (['customer', 'decision'].includes(n.kind))
            return D.customerWaits(w(), n) ? 'Väntar på svar' : n.handled ? 'Hanterat' : '';
        return '';
    }
    function noticesDialog() {
        const list = D.noticesFor(w(), actor().id), unread = list.some(n => !n.read);
        const rows = list.map(n => { const j = w().jobs.find(x => x.id === n.jobId), state = noticeState(n);
            return `<button type="button" class="inbox-row${n.read ? '' : ' unread'}" data-act="notice-open" data-id="${attr(n.id)}"><span class="inbox-dot" aria-hidden="true"></span><span class="inbox-main"><strong>${esc(n.title)}</strong><span class="inbox-text">${esc(n.lines.join(' '))}</span><span class="inbox-meta">${[state, noticeTime(n.at), j ? j.car + ' ' + j.reg : ''].filter(Boolean).map(esc).join(' · ')}</span></span>${n.read ? '' : '<span class="sr-only">Oläst</span>'}</button>`; }).join('');
        showModal('Notiser', list.length ? `<div class="inbox">${rows}</div>` : '<p class="empty">Inga notiser ännu.</p>', null, '', { foot: `<div class="dialog-foot">${unread ? btn('Markera alla som lästa', 'notices-read', { class: 'ghost' }) : ''}${btn('Stäng', 'close-modal', { class: 'primary' })}</div>` });
    }
    /* The job order fills the screen of the person who does the work, and goes away only with OK or a message. */
    function orderDialog(n) {
        const j = w().jobs.find(x => x.id === n.jobId), t = j?.tasks.find(x => x.id === n.taskId), lead = name(n.from);
        const body = `<div class="order-card">${j ? `<div class="order-car">${vehicle(j, 'card')}</div>` : ''}<ul class="order-lines">${n.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>${t ? `<p class="order-plan">${ic('calendar', 'sm')}<span>Planerat ${esc(D.planOf(w(), t))}</span></p>` : ''}</div><input type="hidden" name="mode" value="ok"><div class="order-write" hidden>${field(`Meddelande till ${lead}`, textArea('message', '', 'maxlength="200" rows="3"'), true, 'Högst 200 tecken.')}</div>`;
        const foot = `<div class="dialog-foot order-foot"><button type="button" class="btn order-write-btn" data-act="order-write">Skicka meddelande till ${esc(lead)}</button><button type="submit" class="btn primary order-ok">OK, uppfattat</button></div>`;
        showModal(n.title, body, fd => { const message = fd.get('mode') === 'message'; formCommit((cw, a) => D.answerOrder(cw, a, n.id, message ? { type: 'message', text: formValue(fd, 'message') } : { type: 'ok' }), message ? `Meddelandet är skickat till ${lead}.` : `${lead} ser att du har tagit emot ordern.`); }, 'OK', { locked: true, message: true, foot, head: `<span class="order-from">Order från ${esc(lead)}</span>${esc(n.title)}` });
    }
    /* A message from a worker opens for the lead, who can move the task to someone else or keep it. */
    function replyDialog(n) {
        const j = w().jobs.find(x => x.id === n.jobId), t = j?.tasks.find(x => x.id === n.taskId), who = name(n.from);
        const body = `<div class="order-card">${j ? `<div class="order-car">${vehicle(j, 'card')}</div>` : ''}<blockquote class="reply-quote">”${esc(n.lines[0])}”</blockquote>${t ? `<p class="order-plan">${ic('calendar', 'sm')}<span>${esc(t.name)} · ${esc(who)} · planerat ${esc(D.planOf(w(), t))}</span></p>` : ''}</div>`;
        const foot = `<div class="dialog-foot reply-foot">${btn('Senare', 'close-modal', { class: 'ghost' })}${btn(`Behåll ${who}`, 'reply-keep', { id: n.id })}${t ? btn('Byt medarbetare', 'reply-move', { id: n.id, class: 'primary' }) : btn('Öppna jobbet', 'reply-job', { id: n.id, class: 'primary' })}</div>`;
        showModal(`Meddelande från ${who}`, body, null, '', { foot, message: true });
    }
    const popped = new Set();
    function noticeCheck() {
        if (modal.open || showComponents || onCustomerPage())
            return;
        if (role === 'employee') {
            const n = D.pendingOrders(w(), employee)[0];
            if (n)
                orderDialog(n);
            return;
        }
        if (alarmCheck())
            return;
        const n = D.pendingReplies(w()).find(x => x.to === actor().id && !popped.has(x.id));
        if (n) {
            popped.add(n.id);
            replyDialog(n);
        }
    }
    let previewEmployee = '';
    async function hydratePhotos(wid = w().id) { for (const img of app.querySelectorAll('img[data-photo]')) {
        try {
            const blob = await S.get(wid, img.dataset.photo);
            if (blob && img.isConnected) {
                const url = URL.createObjectURL(blob);
                photoURLs.push(url);
                img.src = url;
            }
            else if (img.isConnected)
                img.alt = 'Bilden saknas lokalt';
        }
        catch {
            img.alt = 'Bilden kan inte läsas';
        }
    } }
    /* V3 Idag (bild 1 och 3): what the signed-in person must do now, one row per car. */
    const smallScreen = () => typeof matchMedia === 'function' && matchMedia('(max-width: 820px)').matches;
    const folds = {};
    const foldOpen = key => !!folds[key];
    const weekday = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { weekday: 'long' });
    const shortDate = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }).replace('.', '');
    const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
    function since(d) { const n = daysAgo(d); return n === 1 ? 'sedan igår' : n < 7 ? `sedan i ${weekday(d)}s` : `sedan ${shortDate(d)}`; }
    function startWhen(row) {
        const x = row.main, j = row.jobId && w().jobs.find(j => j.id === row.jobId);
        if (row.bucket === 1)
            return j.due < D.day() ? 'Skulle lämnats ut ' + since(j.due).replace('sedan ', '') : 'Ska lämnas ut idag';
        if (x.date < D.day())
            return 'Försenad ' + since(x.date);
        return row.bucket === 3 ? 'Idag' : row.bucket === 4 ? 'Imorgon' : capital(weekday(x.date)) + ' ' + shortDate(x.date);
    }
    /* The date to the right of a car is always its delivery day, the same in Idag and Jobb. */
    /* G3: "nr 1187", not "Faktura 1187" after the word Fakturerad. */
    const invoiceNo = j => { const ref = String(j.invoice?.ref || '').trim().replace(/^(faktura|fakturanr|fakturanummer|nr)\.?\s*/i, ''); return ref ? ', nr ' + ref : ''; };
    function dueChip(j, long = false) {
        const d = D.deliveryDay(j), late = D.deliveryLate(j), out = ['delivered', 'invoiced'].includes(j.stage);
        /* F20: in Börja här the day says what it is about: Lämnas ut idag. */
        /* G2: a car that has left shows when it left, so the pill is not read as a deadline. */
        const text = !long ? (out ? 'Utlämnad ' + shortDate(d) : D.dayText(d)) : (out ? 'Utlämnad ' : late ? 'Skulle lämnats ut ' : 'Lämnas ut ') + D.relDay(d);
        return `<span class="date-pill${late ? ' late' : ''}" title="${attr((out ? 'Utlämnad ' : 'Lämnas ut ') + shortDate(d))}">${esc(text)}</span>`;
    }
    /* F28: a step that should have been done says when. */
    const LATE_VERB = { message: 'besvarats', answer: 'frågats', insurance: 'frågats', payment: 'frågats', invoice: 'skickats', supplement: 'bedömts', price: 'setts över', deliver: 'lämnats ut', qc: 'gjorts', draft: 'planerats' };
    const lateText = (x, date) => date && date < D.day() && !/skulle/i.test(x.detail || '') ? `Skulle ha ${LATE_VERB[x.type] || 'gjorts'} ${D.relDay(date)}` : '';
    const doLabel = { message: 'Svara', answer: 'Registrera svar', stopped: 'Registrera svar', part: 'Ring leverantören', supplement: 'Bedöm skadan', invoice: 'Fakturan är skickad', payment: 'Markera betald', price: 'Se över priset', qc: 'Gör kontrollen', deliver: 'Lämna ut', draft: 'Lägg till moment', problem: 'Problemet är löst', reminder: 'Hantera påminnelse' };
    const doIcon = { message: 'chat', part: 'phone', deliver: 'key', qc: 'check', invoice: 'check', payment: 'check', problem: 'check' };
    function doButton(x, cls) { return x.type === 'reminder' ? btn(doLabel.reminder, 'reminder-action', { id: x.reminderId, class: cls }) : btn(doLabel[x.type] || 'Öppna jobbet', 'next-action', { id: x.jobId, tid: x.tid, extra: x.type, class: cls, icon: doIcon[x.type] }); }
    function startHere(row) {
        if (!row)
            return `<section class="start-here" aria-labelledby="start-title"><div class="start-top"><span class="eyebrow">Börja här</span></div><h2 id="start-title">Inget väntar på dig just nu</h2><p class="why">Verkstaden har det den behöver.</p></section>`;
        const j = row.jobId && getJob(row.jobId), x = j ? D.nextStep(w(), j) : row.main;
        const second = j ? row.bucket === 1 ? btn('Ändra utlämningsdag', 'move-due', { id: j.id, icon: 'calendar' }) : btn('Öppna jobbet', 'open-job', { id: j.id }) : '';
        return `<section class="start-here" aria-labelledby="start-title"><div class="start-top"><span class="eyebrow">Börja här</span>${j ? dueChip(j, true) : `<span class="start-when">${esc(startWhen(row))}</span>`}</div>${j ? `<button type="button" class="start-car" data-act="open-job" data-id="${attr(j.id)}"><span class="sr-only">Öppna </span>${vehicle(j, 'hero')}</button>` : ''}${j && x.type === 'stopped' ? `<span class="start-flag">${stopFlag(x)}</span>` : ''}<h2 id="start-title">${esc(x.text)}</h2><p class="why">${esc(x.detail)}</p><div class="btn-row">${doButton(x, 'accent')}${second}</div></section>`;
    }
    /* A stopped car carries its status in icon and word, so the most serious state is never the quietest row. */
    const stopFlag = x => x.type === 'stopped' ? `<span class="status-pill status-stopped row-flag" data-status="stopped">${ic('stop', 'sm')} Stoppad</span>` : '';
    const stepText = (x, detail = x.detail) => `<span class="row-text">${stopFlag(x)}<strong class="todo">${esc(x.text)}</strong>${detail ? `<span class="why">${esc(detail.replace(/\.$/, ''))}</span>` : ''}</span>`;
    function todayRow(row) {
        const j = row.jobId && getJob(row.jobId), x = j ? D.nextStep(w(), j) : row.main;
        const act = j ? `data-act="open-job" data-id="${attr(j.id)}"` : `data-act="reminder-action" data-id="${attr(x.reminderId)}"`;
        const when = row.bucket === 2 ? lateText(x, row.main.date) : '';
        return `<button type="button" class="today-row" ${act}><span class="row-car">${j ? vehicle(j) : `<strong class="vehicle-model">Påminnelse</strong>`}</span>${j ? dueChip(j) : ''}${stepText(x, when ? `${when}. ${x.detail || ''}`.trim() : x.detail)}</button>`;
    }
    const groupTitle = (title, count, cls = '') => `<h2 class="${cls}">${esc(title)} <span class="count">${count}</span></h2>`;
    function foldCard(key, title, count, summary, body, forceOpen = false) { return `<details class="fold" data-fold="${key}" ${forceOpen || foldOpen(key) ? 'open' : ''}><summary><span class="fold-text">${groupTitle(title, count)}<span class="why">${esc(summary)}</span></span>${ic('chev', 'fold-icon')}</summary>${body}</details>`; }
    const listText = parts => parts.length < 2 ? parts.join('') : parts.slice(0, -1).join(', ') + ' och ' + parts.at(-1);
    /* B: a hint that the logo opens the assistant. It stays until it is closed or until a hold has opened the assistant; a plain tap on the logo does not count. */
    const TIP_KEY = 'tartek-tip-logo';
    let tipSeen = (() => { try { return localStorage.getItem(TIP_KEY) === 'seen'; } catch { return false; } })();
    function seeTip() { tipSeen = true; try { localStorage.setItem(TIP_KEY, 'seen'); } catch { /* the hint simply comes back next visit */ } }
    function logoTip() {
        if (tipSeen || holdHint.done || role !== 'admin' || showComponents)
            return '';
        return `<aside class="logo-tip" aria-label="Tips">${ic('spark')}<p><strong>Fråga din assistent.</strong> ${smallScreen() ? 'Tryck på loggan. Eller prova att hålla in loggan eller menyraden längst ned, så kan du fråga direkt var du än är i appen.' : 'Tryck på loggan. Eller prova att hålla in den, så kan du fråga direkt var du än är i appen.'}</p><button type="button" class="iconbtn" data-act="tip-close" aria-label="Stäng tipset">${ic('close')}</button></aside>`;
    }
    function todayView() {
        const me = actor().id, rows = D.todayList(w(), me), first = rows[0], rest = rows.slice(1), cars = rows.filter(r => r.jobId).length, mobile = smallScreen();
        const groups = Object.entries(D.BUCKETS).map(([b, title]) => [Number(b), title, rest.filter(r => r.bucket === Number(b))]).filter(([, , list]) => list.length);
        const list = groups.map(([b, title, list]) => {
            const body = `<div class="panel today-list">${list.map(todayRow).join('')}</div>`;
            if (mobile && b >= 4)
                return foldCard(b === 4 ? 'tomorrow' : 'later', title, list.length, listText(list.map(r => r.jobId ? getJob(r.jobId).car : r.main.text)), body);
            /* The car in Börja här counts in its group too, so the number matches the side panel and Jobb. */
            const inStart = first && first.bucket === b && first.jobId && b === 1;
            return `<section class="today-group">${groupTitle(title, list.length + (inStart ? 1 : 0), b <= 2 ? 'late' : '')}${inStart ? `<p class="group-note">${esc(getJob(first.jobId).car)} står i Börja här.</p>` : ''}${body}</section>`;
        }).join('');
        const out = D.deliveriesToday(w()), crew = D.workshopNow(w(), me);
        const outPanel = mobile ? '' : `<section class="side-section">${groupTitle('Lämnas ut idag', out.length)}<div class="panel today-list">${out.length ? out.map(j => `<button type="button" class="side-row" data-act="open-job" data-id="${attr(j.id)}"><span class="line-main">${vehicle(j)}</span>${statusBadge(jobStatus(j))}</button>`).join('') : '<p class="empty">Inga bilar ska lämnas ut idag.</p>'}</div></section>`;
        const crewBody = `<div class="panel today-list">${crew.length ? crew.map(c => `<button type="button" class="side-row" data-act="open-job" data-id="${attr(c.job.id)}"><span class="line-main"><strong class="person">${esc(c.member.name)}</strong><span class="why">${esc(c.line)}</span></span>${statusBadge(c.status)}</button>`).join('') : '<p class="empty">Ingen arbetar på ett moment just nu.</p>'}</div>`;
        const crewSummary = crew[0] ? (crew[0].status.code === 'running' ? `${crew[0].member.name} ${crew[0].line.charAt(0).toLowerCase() + crew[0].line.slice(1)}` : `${crew[0].member.name}: ${crew[0].line}`) : 'Inget pågår';
        const crewPanel = mobile ? foldCard('now', 'Verkstaden nu', crew.length, crewSummary, crewBody) : `<section class="side-section">${groupTitle('Verkstaden nu', crew.length)}${crewBody}</section>`;
        const lead = cars ? `${cars === 1 ? '1 bil behöver' : cars + ' bilar behöver'} dig` : 'Inget väntar på dig just nu';
        return `<div class="page-head today-head"><div><h1>${esc(capital(longDate(D.day())))}</h1><p class="lead">${lead}</p></div>${btn('Nytt jobb', 'new-job', { class: 'primary head-new', icon: 'plus' })}</div><div class="today-grid"><div class="today-main">${logoTip()}${startHere(first)}${list}${mobile ? crewPanel : ''}</div>${mobile ? '' : `<aside class="today-side" aria-label="Verkstaden idag">${outPanel}${crewPanel}</aside>`}</div>`;
    }
    function dueDialog(j) { showModal('Ändra utlämningsdag', `<p class="small muted" style="margin-bottom:12px">${esc(j.car)} · ${esc(j.reg)}. Den ursprungligt utlovade dagen sparas i historiken.</p>${fields([field('Ny utlämningsdag', input('due', j.due, 'date', `required min="${D.day()}"`)), field('Varför flyttas den?', textArea('reason', '', 'required maxlength="300"'), true)])}`, fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id); D.ensure(!D.closed(x), 'Jobbet är avslutat.'); const due = formValue(fd, 'due'), reason = formValue(fd, 'reason'); D.ensure(due && due >= D.day() && reason, 'Ange en dag från och med idag och en orsak.'); const old = x.due; x.due = due; D.note(cw, x, a, `Utlämning flyttad ${old} → ${due}. ${reason}`); D.jobChanged(cw, a, x, `Lämnas ut ${D.relDay(due)} i stället för ${D.relDay(old)}. ${reason}`); }, 'Utlämningsdagen är ändrad. Övriga hinder gäller fortfarande.')); }
    let beforeMore = null;
    function moreView() {
        const links = role === 'admin' ? [['nav', 'assistant', 'Assistent', 'spark', `Fråga om läget eller skapa en påminnelse. Håll in ${smallScreen() ? 'loggan eller menyraden' : 'loggan'} för att fråga direkt.`], ['nav', 'reminders', 'Påminnelser', 'bell', 'Sådant du vill bli påmind om, med eller utan klockslag.'], ['nav', 'settings', 'Inställningar', 'settings', 'Företag, arbetsområden, personal och säkerhetskopia.']] : [];
        const splitButton = role === 'admin' && w().members.some(m => m.role === 'employee' && !m.noApp) ? `<div class="full split-toggle">${btn(split ? 'Stäng delad vy' : 'Visa delad vy', 'split', { icon: 'layout' })}</div>` : '';
        return `<div class="page-head"><div><h1>Mer</h1></div></div>${links.length ? `<div class="panel today-list more-links">${links.map(([act, v, n, i, help]) => { const t = performance.now() - moreSweepAt, sweeping = v === 'assistant' && t < SPIN_MS; return `<button type="button" class="side-row${sweeping ? ' sweep' : ''}"${sweeping ? ` style="--spin-delay:-${Math.round(t)}ms"` : ''} data-act="${act}" data-extra="${v}">${ic(i)}<span class="line-main"><strong class="todo">${n}</strong><span class="why">${help}</span></span>${ic('chev')}</button>`; }).join('')}</div>` : ''}<section class="more-demo"><h2>Demo</h2><div class="panel panel-pad form-grid"><label class="field">Arbetsplats${workspaceSelect()}</label>${role === 'admin' ? `<div class="full">${btn('Ny arbetsplats', 'new-workspace', { icon: 'plus' })}</div>` : ''}<label class="field">Visa som${roleSelect()}</label>${splitButton}<p class="why full">Fiktiv lokal demo. Ingen inloggning och ingen synk mellan enheter.</p></div></section>`;
    }
    /* V3 Jobb (bild 1): grouped by the same status as in every other view, one row per car. */
    const JOB_GROUPS = ['stopped', 'waiting', 'ready', 'running', 'done'];
    const QUICK = { all: ['Alla', () => true], today: ['Lämnas idag', D.deliversToday], invoice: ['Fakturera', D.needsInvoice], unpaid: ['Obetalda', D.unpaid] };
    const isFinal = j => (['closed', 'invoiced'].includes(j.stage) || !!j.paid) && !D.unpaid(j); /* G1: an unpaid invoice stays in sight until it is paid. */
    /* Finished jobs stay in the list for 30 days. Older ones are found by searching. */
    const finalDay = j => j.invoice?.date || j.delivered || (j.history?.[0]?.at ? D.localDay(j.history[0].at) : j.due);
    const oldFinal = j => isFinal(j) && finalDay(j) < D.day(-30);
    const listed = j => !!query.trim() || !oldFinal(j);
    let personPicker = false;
    function matchesSearch(j) {
        const text = [j.reg, j.car, colorName(j), j.customer, j.description, j.case?.number, j.case?.company].join(' ').toLowerCase().replace(/\s/g, '');
        if (query && !text.includes(query.toLowerCase().replace(/\s/g, '')))
            return false;
        return assigneeFilter === 'all' || j.ownerId === assigneeFilter || j.tasks.some(t => t.assignee === assigneeFilter);
    }
    function filteredJobs() { const quick = (QUICK[filter] || QUICK.all)[1]; return w().jobs.filter(j => quick(j) && listed(j) && matchesSearch(j)); }
    /* In Jobb the heading is the same next step as in Idag. Where the group says the car can go or is going, the line under it names the task that decides that, so the row never contradicts its group. */
    function jobRow(j) {
        const x = D.nextStep(w(), j), status = x.type !== 'status' && ['ready', 'running'].includes(jobStatus(j).code) ? D.jobSummary(w(), j).line : '', detail = status || x.detail;
        return `<button type="button" class="today-row job-row" data-act="open-job" data-id="${attr(j.id)}"><span class="row-car">${vehicle(j)}</span>${dueChip(j)}${stepText(x, detail)}</button>`;
    }
    const statusOf = code => ({ code, ...D.DISPLAY_STATUS[code] });
    const carNames = list => listText(list.slice(0, 3).map(j => j.car)) + (list.length > 3 ? ` och ${list.length - 3} till` : '');
    function jobRows() {
        const list = filteredJobs().sort((a, b) => String(a.due).localeCompare(String(b.due)) || a.reg.localeCompare(b.reg));
        const hidden = query.trim() || filter !== 'all' ? 0 : w().jobs.filter(oldFinal).length;
        const older = hidden ? `<p class="why jobs-older">${hidden === 1 ? 'Ett avslutat jobb är äldre' : hidden + ' avslutade jobb är äldre'} än 30 dagar. Sök på registreringsnummer eller kund för att hitta ${hidden === 1 ? 'det' : 'dem'}.</p>` : '';
        if (!w().jobs.length)
            return `<div class="panel empty jobs-empty"><p><strong>Inga jobb än.</strong></p><p>Lägg till det första jobbet, eller läs in pågående jobb från Excel.</p><div class="btn-row">${btn('Nytt jobb', 'new-job', { class: 'primary', icon: 'plus' })}${btn('Läs in från Excel', 'jobs-import', { icon: 'upload' })}</div></div>`;
        if (!list.length)
            return `<div class="panel empty">Inga jobb matchar.</div>${older}`;
        const by = code => list.filter(j => !isFinal(j) && !D.unpaid(j) && D.displayStatus(w(), j)?.code === code);
        const groups = JOB_GROUPS.map(code => [code, by(code)]).filter(([, rows]) => rows.length).map(([code, rows]) => `<section class="job-group" aria-label="${attr(statusOf(code).label)}, ${rows.length}"><h2 class="job-group-head">${statusBadge(statusOf(code))}<span class="count">${rows.length}</span></h2><div class="panel today-list">${rows.map(jobRow).join('')}</div></section>`).join('');
        const fold = (key, title, rows) => rows.length ? foldCard(key, title, rows.length, carNames(rows), `<div class="today-list">${rows.map(jobRow).join('')}</div>`, !!query.trim()) : '';
        const unpaid = list.filter(D.unpaid), unpaidGroup = unpaid.length ? `<section class="job-group" aria-label="Väntar på betalning, ${unpaid.length}"><h2 class="job-group-head">${statusBadge({ code: 'waiting', icon: 'invoice', label: 'Väntar på betalning' })}<span class="count">${unpaid.length}</span></h2><div class="panel today-list">${unpaid.map(jobRow).join('')}</div></section>` : '';
        return groups + unpaidGroup + fold('jobs-draft', 'Utkast', by('draft')) + fold('jobs-closed', 'Avslutade', list.filter(isFinal)) + older;
    }
    function jobsView() {
        const all = w().jobs, person = assigneeFilter !== 'all', showPeople = personPicker || person;
        const chips = Object.entries(QUICK).filter(([key, [, fn]]) => key !== 'unpaid' || filter === key || all.some(j => fn(j))).map(([key, [label, fn]]) => `<button type="button" class="chip${(QUICK[filter] ? filter : 'all') === key ? ' on' : ''}" data-act="job-filter" data-extra="${key}" aria-pressed="${(QUICK[filter] ? filter : 'all') === key}">${label} <span class="count">${all.filter(j => fn(j) && !oldFinal(j)).length}</span></button>`).join('');
        const people = showPeople ? `<div class="chip-row" role="group" aria-label="Visa jobb för en person">${[['all', 'Alla'], ...w().members.map(m => [m.id, m.name])].map(([id, n]) => `<button type="button" class="chip${assigneeFilter === id ? ' on' : ''}" data-act="person-filter" data-extra="${attr(id)}" aria-pressed="${assigneeFilter === id}">${esc(n)}</button>`).join('')}</div>` : '';
        return `<div class="page-head jobs-head"><div><h1>Jobb</h1></div>${btn('Nytt jobb', 'new-job', { class: 'primary head-new', icon: 'plus' })}</div><div class="job-tools"><div class="search-row"><label class="search-wrap">${ic('search')}<input id="job-search" type="search" value="${attr(query)}" placeholder="Bil, regnr, kund" aria-label="Sök på bil, regnummer, färg eller kund"></label><button type="button" class="iconbtn person-toggle${person ? ' on' : ''}" data-act="person-picker" aria-expanded="${showPeople}" aria-label="Person, visa jobb för en person">${ic('users')}<span aria-hidden="true">Person</span></button></div>${people}<div class="chip-row quick-chips" role="group" aria-label="Snabbfilter">${chips}</div></div><div id="job-results" class="job-results">${jobRows()}</div>`;
    }
    /* V3 Jobbkort (bild 1): the car, where it is in the flow, the one thing in the way, the work, the rest behind a tap. */
    const dayMonth = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
    const weekdayShort = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
    function dueLine(j) {
        const who = j.customer || 'Kund ej angiven';
        if (j.stage === 'closed')
            return `${who}. Avslutad utan reparation.`;
        /* The same words as the date on the right in Idag and Jobb, with the date after for certainty. */
        const rel = d => D.dayText(d).toLowerCase(), when = d => [D.day(), D.day(1)].includes(d) ? rel(d) : `${/sen$/.test(rel(d)) ? 'för ' : ''}${rel(d)}, ${weekdayShort(d)}`;
        if (D.closed(j))
            return `${who}. Lämnades ut ${D.dayText(j.delivered || D.day()) === 'Idag' ? 'idag' : when(j.delivered || D.day())}.`;
        if (j.due < D.day())
            return `${who}. Skulle ha lämnats ut ${when(j.due)}.`;
        return `${who}. Lämnas ut ${when(j.due)}.`;
    }
    function flowBar(j) { const step = D.flowStep(j); return `<ol class="flow" aria-label="Var bilen är i flödet">${D.flowNames(j).map((n, i) => `<li class="${i <= step ? 'reached' : ''}${i === step ? ' now' : ''}"${i === step ? ' aria-current="step"' : ''}><span class="flow-bar" aria-hidden="true"></span><span class="flow-name">${n}</span></li>`).join('')}</ol>`; }
    const menuItem = (label, act, opts = {}) => btn(label, act, { ...opts, class: 'menu-item' });
    function menu(label, items) { const list = items.filter(Boolean); return list.length ? `<details class="more-menu"><summary aria-label="${attr(label)}">${ic('dots')}</summary><div class="menu-list">${list.join('')}</div></details>` : ''; }
    function hinderBox(j) {
        const cust = D.addressee(j.customer), company = j.case?.company || 'försäkringen';
        const box = (tone, title, detail, first, second) => `<section class="hinder hinder-${tone}" aria-labelledby="hinder-title"><h2 id="hinder-title">${esc(title)}</h2><p>${esc(detail)}</p><div class="btn-row">${first}${second || ''}</div></section>`;
        const callCustomer = btn('Ring ' + cust, 'contact', { id: j.id, extra: 'customer', icon: 'phone' });
        if (D.needsInvoice(j))
            return box('next', 'Fakturera', `Bilen lämnades ut ${dayMonth(j.delivered || D.day())}. Skicka fakturan från ert ekonomisystem.`, btn('Fakturan är skickad', 'invoice', { id: j.id, class: 'primary', icon: 'check' }), btn('Betald på plats', 'paid', { id: j.id }));
        if (D.unpaid(j)) {
            const ask = D.payAskDay(j, w()) <= D.day();
            return box('next', ask ? 'Fråga om betalningen' : 'Väntar på betalning', `Fakturerad ${dayMonth(j.invoice?.date || D.day())}${invoiceNo(j)}. ${ask ? `Förföll ${dayMonth(D.dueDay(j, w()))}. Ingen betalning registrerad.` : `Förfaller ${dayMonth(D.dueDay(j, w()))}.`}`, btn('Markera betald', 'paid', { id: j.id, class: 'primary', icon: 'check' }), ask ? callCustomer : '');
        }
        const h = D.jobHinder(w(), j);
        if (!h) {
            if (D.closed(j) || j.stage === 'draft' || !j.tasks.length || !j.tasks.every(D.finished))
                return '';
            const move = btn('Ändra utlämningsdag', 'move-due', { id: j.id, icon: 'calendar' });
            return j.qc ? box('next', 'Lämna ut bilen', 'Allt är klart och kontrollerat.', btn('Lämna ut', 'deliver', { id: j.id, class: 'primary', icon: 'key' }), move) : box('next', 'Gör kvalitetskontroll', 'Allt arbete är klart.', btn('Gör kontrollen', 'qc', { id: j.id, class: 'primary', icon: 'check' }), move);
        }
        const x = h.item, primary = { id: j.id, class: 'primary' };
        const buttons = {
            answer: () => [btn('Registrera svar', 'answer', { ...primary, tid: x.tid, extra: x.type }), x.answerer === 'insurance' ? btn('Ring ' + company, 'contact', { id: j.id, extra: 'insurance', icon: 'phone' }) : callCustomer],
            part: () => [btn('Delen har kommit', 'part-received', { ...primary, extra: x.partId, icon: 'check' }), btn('Flytta uppföljning', 'followup', { id: j.id, icon: 'calendar' })],
            problem: () => [btn('Problemet är löst', 'clear-problem', { ...primary, tid: x.tid, icon: 'check' }), btn('Ändra omfattning', 'revise', { id: j.id, tid: x.tid, icon: 'edit' })],
            supplement: () => [btn('Bedöm skadan', 'add-task', { ...primary, extra: j.supplements.find(s => s.status === 'new')?.id }), callCustomer],
            price: () => [btn('Se över priset', 'price', primary), callCustomer],
            draft: () => [btn('Lägg till moment', 'add-task', { ...primary, icon: 'plus' }), btn('Redigera', 'edit-job', { id: j.id, icon: 'edit' })],
            wait: () => [btn('Planera om', 'assign', { ...primary, tid: x.tid, icon: 'calendar' }), btn('Visa planeringen', 'nav', { extra: 'plan' })],
        };
        if (x.type === 'stopped') {
            const task = j.tasks.find(t => t.id === x.tid), insurer = task && D.waitInfo(w(), j, task)?.answerer === 'insurance';
            return box(h.tone, h.title, h.detail, btn('Registrera svar', 'answer', { ...primary, tid: x.tid, extra: 'stopped' }), insurer ? btn('Ring ' + company, 'contact', { id: j.id, extra: 'insurance', icon: 'phone' }) : callCustomer);
        }
        const [first, second] = (buttons[x.type] || buttons.wait)();
        return box(h.tone, h.title, h.detail, first, second);
    }
    function approvalsMini(t, showComplete = false) {
        const required = D.necessary(t);
        if (!showComplete && required.every(k => D.approved(t, k)))
            return '';
        const rows = required.map(k => {
            const d = t.approvals[k], valid = D.approved(t, k), current = d?.version === t.version;
            const refused = current && ['no', 'withdrawn'].includes(d.decision), pending = current && d.decision === 'pending';
            const by = t.payer === 'insurance' && k !== 'order' ? 'Försäkringen' : 'Kunden';
            const code = valid ? 'ready' : refused ? 'stopped' : 'waiting';
            const answer = valid ? `${by} sa ja${d.signed ? ', signerat' : ''}` : refused ? d.decision === 'withdrawn' ? `${by} tog tillbaka` : `${by} sa nej` : pending ? 'Inte än' : 'Saknas';
            /* What is in place stays quiet. Only what is missing or refused gets signal colour. */
            return `<div class="approval-line ${valid ? 'approval-ok' : 'status-' + code}" data-status="${code}"><span>${ic(valid ? 'check' : refused ? 'stop' : 'clock', 'sm')} ${D.LABEL[k]}</span><span>${esc(answer)}</span></div>`;
        });
        return `<div class="approval-mini">${rows.join('')}</div>`;
    }
    function momentCard(j, t, i, isAdmin, same = 0) {
        const info = D.waitInfo(w(), j, t), locked = D.closed(j) || D.finished(t), r = D.readiness(w(), j, t), ids = { id: j.id, tid: t.id };
        const pill = info ? statusBadge({ ...info, label: info.code === 'waiting' ? info.pill : info.label }) : '';
        const items = isAdmin && !locked ? [
            r.ready && t.status !== 'running' ? menuItem(t.status === 'paused' ? 'Återuppta' : 'Starta', 'task-start', { ...ids, icon: 'play' }) : '',
            t.status === 'running' ? menuItem('Klar', 'task-done', { ...ids, icon: 'check' }) : '',
            menuItem('Planera', 'assign', { ...ids, icon: 'calendar' }),
            menuItem('Registrera svar', 'answer', { ...ids, icon: 'shield' }),
            t.problem ? menuItem('Problemet är löst', 'clear-problem', { ...ids, icon: 'check' }) : menuItem('Anmäl problem', 'task-problem', { ...ids, icon: 'flag' }),
            menuItem('Ändra omfattning', 'revise', { ...ids, icon: 'edit' }),
        ] : [];
        const own = !isAdmin && !locked && t.assignee === employee;
        const controls = own ? `<div class="moment-actions">${t.status === 'running' ? btn('Klar', 'task-done', { ...ids, class: 'primary', icon: 'check' }) : r.ready ? btn(t.status === 'paused' ? 'Återuppta' : 'Starta jobbet', 'task-start', { ...ids, class: 'accent', icon: 'play' }) : ''}${btn('Anmäl ett problem', 'task-problem', { ...ids, icon: 'flag' })}</div>` : '';
        const reason = !locked && info?.code === 'stopped' ? `<p class="moment-reason">${esc([info.line + '.', t.problem && !info.answerer ? t.problem : ''].join(' ').trim())}</p>` : '';
        return `<article class="moment" id="task-${attr(t.id)}"><div class="moment-head"><div class="moment-name"><h3>${i + 1}. ${esc(t.name)}</h3><p class="why">${esc(name(t.assignee))}, ${esc(D.relDay(t.date))} ${esc(t.time)}</p></div>${menu('Fler val för ' + t.name, items)}</div>${pill}${same ? `<p class="approval-same">${ic('check', 'sm')} Samma klartecken som moment ${same}.</p>` : t.status !== 'cancelled' && !D.finished(t) ? approvalsMini(t) : ''}${reason}${controls}</article>`;
    }
    /* Moments with exactly the same go-aheads show them once; the next ones point back instead of repeating three rows. */
    function momentCards(j, tasks, isAdmin) {
        const seen = new Map();
        return tasks.map(t => {
            const i = j.tasks.indexOf(t), mini = t.status !== 'cancelled' && !D.finished(t) ? approvalsMini(t) : '', same = mini && seen.get(mini) || 0;
            if (mini && !same)
                seen.set(mini, i + 1);
            return momentCard(j, t, i, isAdmin, same);
        }).join('');
    }
    function detailList(rows) { return `<dl class="detail-list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v || '–')}</dd></div>`).join('')}</dl>`; }
    function infoRow(key, title, summary, body, openByDefault = false) { return `<details class="info-row" data-fold="${attr(key)}" ${(folds[key] ?? openByDefault) ? 'open' : ''}><summary><span class="fold-text"><strong class="info-title">${esc(title)}</strong><span class="why">${esc(summary).replace(/(\d) kr\b/g, '$1\u00a0kr')}</span></span>${ic('chev', 'fold-icon')}</summary><div class="info-body">${body}</div></details>`; }
    const rowActions = (...list) => `<div class="btn-row">${list.filter(Boolean).join('')}</div>`;
    const amount = x => new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 }).format(Number(x) || 0);
    const PRICE_FORM = { approx: 'Ungefärligt pris', fixed: 'Fast pris', ceiling: 'Pristak', running: 'Löpande pris' };
    const PART_STATUS = { received: 'har kommit', ordered: 'beställd', waiting: 'inte beställd' };
    function photoGrid(j) { return j.photos.length ? `<div class="photo-grid">${j.photos.map(p => `<div class="photo"><figure><img data-photo="${attr(p.id)}" alt="${attr(p.name)}"><figcaption>${esc(p.name)}</figcaption></figure>${role === 'admin' && !D.closed(j) ? `<button type="button" class="linkbtn photo-show${p.show ? ' on' : ''}" data-act="photo-show" data-id="${attr(j.id)}" data-extra="${attr(p.id)}">${p.show ? `${ic('eye', 'sm')}<span class="sr-only">Kunden ser: </span>${D.PHOTO_SHOW[p.show]}` : 'Visa för kunden'}</button>` : p.show ? `<span class="why photo-show">${ic('eye', 'sm')}<span class="sr-only">Kunden ser: </span>${D.PHOTO_SHOW[p.show]}</span>` : ''}${role === 'admin' && !j.supplements.some(s => s.photoId === p.id) ? `<button type="button" class="iconbtn" data-act="delete-photo" data-id="${attr(j.id)}" data-extra="${attr(p.id)}" aria-label="Ta bort foto">${ic('close', 'sm')}</button>` : ''}</div>`).join('')}</div>` : '<p class="why">Inga foton än.</p>'; }
    function jobRowsAdmin(j) {
        const open = !D.closed(j), k = key => j.id + ':' + key, rows = [];
        rows.push(customerRow(j, k('customer')));
        const fresh = j.supplements.filter(s => s.status === 'new');
        if (j.supplements.length)
            rows.push(infoRow(k('supp'), 'Tillägg', fresh.length ? `${fresh.length === 1 ? 'En ny skada' : fresh.length + ' nya skador'} att bedöma` : `${j.supplements.length} bedömda`, j.supplements.map(s => `<div class="history-row"><strong>${esc(s.text)}</strong><br><span>${esc(name(s.actor))}, ${esc(new Date(s.at).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' }))}. ${s.status === 'new' ? 'Inte bedömd.' : 'Bedömd.'}</span>${s.status === 'new' && open ? rowActions(btn('Bedöm skadan', 'add-task', { id: j.id, extra: s.id, icon: 'plus' })) : ''}</div>`).join('')));
        if (j.case || w().modules.includes('insurance')) {
            const c = j.case;
            rows.push(infoRow(k('ins'), 'Försäkring', c ? `${c.company}. ${c.granted ? `${amount(c.granted)} av ${money(c.requested)} beviljat` : 'Inget beviljat än'}` : 'Inget ärende', c ? `${detailList([['Skadenummer', c.number], ['Handläggare', c.handler], ['Kalkyl', c.calc], ['Begärt', money(c.requested)], ['Beviljat', c.granted ? money(c.granted) : 'Inget än'], ['Självrisk', money(c.deductible)], ['Senaste kontakt', fmt(c.lastContact)], ['Nästa uppföljning', fmt(c.followup)], ['Läge', c.status]])}${c.notes ? `<p class="why">${esc(c.notes)}</p>` : ''}<p class="why">Beviljat belopp är inget löfte om utbetalning.</p>${open ? rowActions(btn('Ändra ärendet', 'case', { id: j.id, icon: 'edit' }), btn('Kopiera uppföljning', 'copy-followup', { id: j.id, icon: 'copy' }), btn('Flytta uppföljning', 'followup', { id: j.id, extra: 'insurance', icon: 'calendar' })) : ''}` : `<p class="why">Inget försäkringsärende kopplat.</p>${open ? rowActions(btn('Lägg till ärende', 'case', { id: j.id, icon: 'plus' })) : ''}`));
        }
        const p = j.price, risk = D.priceRisk(j), hasPrice = p.base || p.forecast || j.labor || j.material;
        const priceRows = [['Prisform', PRICE_FORM[p.form]], ['Pris', p.base ? money(p.base) : ''], ['Prognos', p.forecast ? money(p.forecast) : ''], ['Arbete', j.labor ? money(j.labor) : ''], ['Material', j.material ? money(j.material) : ''], ['Villkor', p.terms]].filter(([, v]) => v);
        const invoiced = j.stage === 'invoiced' ? `Fakturerad ${dayMonth(j.invoice?.date || D.day())}${invoiceNo(j)}` : '';
        const invoiceText = j.paid ? (invoiced ? invoiced + '. ' : '') + D.paidText(j) : invoiced ? invoiced + '. Inte betald' : j.stage === 'delivered' ? 'Fakturan är inte skickad' : '';
        /* G3: no "0 kr". Without a price, the work and material that are entered, or nothing. */
        const sum = (j.labor || 0) + (j.material || 0), priceSummary = (p.base || p.forecast) ? `${PRICE_FORM[p.form]} ${money(p.base || p.forecast)}${risk ? '. ' + (risk.level === 'high' ? 'Över gränsen' : 'Nära gränsen') : ''}` : sum ? `Arbete och material ${money(sum)}` : 'Inget pris inlagt';
        rows.push(infoRow(k('price'), 'Pris och faktura', invoiceText ? `${priceSummary}. ${invoiceText}` : priceSummary, `${hasPrice ? detailList(priceRows) : '<p class="why">Inget pris inlagt.</p>'}${invoiceText ? `<p class="invoice-state">${esc(invoiceText)}.</p>` : ''}${risk ? `<p class="why">${esc(risk.text)} Gräns ${money(risk.limit)}.</p>` : ''}${rowActions(open ? btn(hasPrice ? 'Ändra priset' : 'Lägg in pris', 'price', { id: j.id, icon: 'edit' }) : '', D.needsInvoice(j) ? btn('Markera fakturerad', 'invoice', { id: j.id, icon: 'check' }) : '', ['delivered', 'invoiced'].includes(j.stage) && !j.paid ? btn('Markera betald', 'paid', { id: j.id, icon: 'check' }) : '')}`));
        rows.push(infoRow(k('photo'), 'Foton', j.photos.length ? `${j.photos.length} ${j.photos.length === 1 ? 'foto' : 'foton'}` : 'Inga än', `${photoGrid(j)}${open ? rowActions(btn('Lägg till foto', 'photo', { id: j.id, icon: 'photo' }), btn('Ny skada? Stoppa och fota', 'report', { id: j.id, icon: 'warning' })) : ''}`));
        rows.push(infoRow(k('parts'), 'Reservdelar', j.parts.length ? j.parts.map(x => `${x.name}, ${PART_STATUS[x.status] || x.status}`).join('. ') : 'Inga', `${j.parts.length ? j.parts.map(x => `<div class="setting-row"><div><strong>${esc(x.name)}</strong><div class="why">${esc(upperFirst(PART_STATUS[x.status] || x.status))}</div></div>${open && x.status !== 'received' ? btn('Delen har kommit', 'part-received', { id: j.id, extra: x.id, icon: 'check' }) : ''}</div>`).join('') : '<p class="why">Inga reservdelar registrerade.</p>'}${open && activeTasks(j).length ? rowActions(btn('Lägg till del', 'part', { id: j.id, icon: 'plus' })) : ''}`));
        const last = j.history[0];
        rows.push(infoRow(k('hist'), 'Historik', j.history.length <= 1 ? `Registrerad ${D.relDay(j.created)}` : `${j.history.length} händelser, senast ${D.relDay(last.at.slice(0, 10))}`, `${j.history.map(h => `<div class="history-row"><strong>${esc(h.text)}</strong><br><span>${esc(h.actor)}, ${esc(new Date(h.at).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' }))}</span></div>`).join('') || '<p class="why">Inga händelser.</p>'}${open ? rowActions(btn('Skriv anteckning', 'contact', { id: j.id, extra: 'note', icon: 'note' })) : ''}`));
        rows.push(infoRow(k('job'), 'Jobbet', `Ansvarig ${name(j.ownerId)}. Utlämning ${j.due ? fmt(j.due).toLowerCase() : 'inte satt'}`, `<p class="job-description">${esc(j.description)}</p>${detailList([['Ansvarig', name(j.ownerId)], ['Inkommen', fmt(j.created)], ['Utlämning', fmt(j.due)], ['Först utlovad', fmt(j.originalDue)]])}`));
        return `<div class="info-rows">${rows.join('')}</div>`;
    }
    const upperFirst = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    function jobView() {
        const j = getJob(jobId), isAdmin = role === 'admin';
        if (!isAdmin && !j.tasks.some(t => t.assignee === employee))
            return '<div class="panel empty">Detta jobb är inte tilldelat dig.</div>';
        const open = !D.closed(j), done = j.tasks.filter(t => t.status === 'done').length, tasks = isAdmin ? j.tasks : j.tasks.filter(t => t.assignee === employee);
        const jobActs = (isAdmin && open ? [menuItem('Påminn mig', 'remind-job', { id: j.id, icon: 'bell' }), menuItem('Redigera', 'edit-job', { id: j.id, icon: 'edit' }), menuItem('Lägg till moment', 'add-task', { id: j.id, icon: 'plus' }), menuItem('Ändra utlämningsdag', 'move-due', { id: j.id, icon: 'calendar' }), menuItem(j.share?.sent ? 'Skicka statuslänken igen' : 'Skicka statuslänk', 'cust-link', { id: j.id, icon: 'chat' }), menuItem('Avsluta utan reparation', 'close-job', { id: j.id, icon: 'stop' })] : isAdmin ? [menuItem('Påminn mig', 'remind-job', { id: j.id, icon: 'bell' }), j.paid ? menuItem('Ångra betalning', 'unpaid', { id: j.id, icon: 'refresh' }) : ''] : []).filter(Boolean), jobMenu = menu('Fler val för jobbet', jobActs);
        const bar = `<div class="job-bar"><div class="job-bar-start"><span class="job-brand">${brand(true)}</span><button type="button" class="back" data-act="back" data-extra="${jobOrigin()}">${ic('back')} ${ORIGIN[jobOrigin()]}</button>${smallScreen() ? '' : vehicle(j, 'heading')}</div><div class="job-bar-end"><span class="job-bell">${bell()}</span>${jobMenu}</div></div>`;
        const head = `<header class="job-hero">${smallScreen() ? vehicle(j, 'heading') : ''}<p class="job-due">${esc(dueLine(j)).replace(/\S+ \d+ \p{L}{3}\.?(?=\.|$)/u, '<span class="nowrap">$&</span>')}</p>${j.stage === 'closed' ? '' : flowBar(j)}</header>`;
        const work = `<section class="job-work" aria-labelledby="work-title"><h2 id="work-title">Arbete <span class="count">${done} av ${j.tasks.length} klara</span></h2>${tasks.length ? `<div class="panel moments">${momentCards(j, tasks, isAdmin)}</div>` : `<div class="panel empty">Inga moment än.</div>`}</section>`;
        /* F27: the same choices as "…" at the top, last on the page and within reach of the thumb. */
        const moreRow = jobActs.length && smallScreen() ? `<div class="info-rows job-more">${infoRow(j.id + ':more', 'Fler val', open ? 'Påminnelse, ändringar och avsluta' : 'Påminnelse', `<div class="job-more-list">${jobActs.join('')}</div>`)}</div>` : '';
        const side = isAdmin ? jobRowsAdmin(j) + moreRow : `<div class="info-rows">${infoRow(j.id + ':photo', 'Foton', j.photos.length ? `${j.photos.length} ${j.photos.length === 1 ? 'foto' : 'foton'}` : 'Inga än', `${photoGrid(j)}${open ? rowActions(btn('Lägg till foto', 'photo', { id: j.id, icon: 'photo' }), btn('Ny skada? Stoppa och fota', 'report', { id: j.id, icon: 'warning' })) : ''}`)}</div>`;
        return `${bar}<div class="job-layout"><div class="job-main">${head}${isAdmin ? notesTop(j) + customerAsk(j) + hinderBox(j) : ''}${work}</div><aside class="job-side" aria-label="Övrigt om jobbet">${side}</aside></div>`;
    }
    /* V3 Medarbetarens vy (bild 2): one big button for what can start now, plain reasons for the rest. */
    function workWindow(t) {
        const [h, m] = t.time.split(':').map(Number), end = h * 60 + m + Number(t.minutes || 0), endText = `${String(Math.floor(end / 60) % 24).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
        const res = t.resource ? w().resources.find(r => r.id === t.resource)?.name : '';
        const when = `${t.date === D.day() ? '' : D.relDay(t.date) + ' '}${t.time} till ${endText}`;
        return upperFirst(res ? `${res}, ${when}` : when);
    }
    function employeeView(person, preview = false) {
        const p = D.member(w(), person);
        if (!p)
            return '<div class="panel empty">Ingen medarbetare är vald.</div>';
        const list = D.workerList(w(), person), e = preview ? person : '', now = list.now;
        /* K2: a clash shows on the employee's card too, so nobody starts two things at once without knowing. */
        const clashOf = x => { const c = D.conflicts(w(), x.job, x.task); return c.length ? `${D.clashText(c)} Fråga ${D.owner(w()).name} vilket som går först.` : ''; };
        /* K31: a running job past its end time says so, quietly. */
        const lateNote = x => { if (x.task.status !== 'running' || x.task.date !== D.day()) return ''; const [h, m] = (x.task.time || '08:00').split(':').map(Number), end = h * 60 + m + (Number(x.task.minutes) || 0), d = new Date(), nowMin = d.getHours() * 60 + d.getMinutes(); return nowMin > end ? `<p class="worker-late">Skulle vara klart ${clock(end % 1440)}.</p>` : ''; };
        const clashNote = x => { const c = clashOf(x); return c ? `<p class="worker-clash">${ic('warning', 'sm')}<span>${esc(c)}</span></p>` : ''; };
        const car = j => preview ? vehicle(j, 'card') : `<button type="button" class="worker-car" data-act="open-job" data-id="${attr(j.id)}"><span class="sr-only">Öppna </span>${vehicle(j, 'card')}</button>`;
        const top = now ? `<section class="worker-now" aria-labelledby="worker-task-${attr(now.task.id)}">${now.task.status === 'running' ? '' : '<span class="worker-label">Nästa</span>'}${statusBadge(now.status)}${car(now.job)}<h2 class="worker-task" id="worker-task-${attr(now.task.id)}">${esc(now.task.name)}</h2><p class="worker-when">${esc(workWindow(now.task))}</p>${lateNote(now)}${clashNote(now)}${now.task.status === 'running' ? btn('Klar', 'task-done', { id: now.job.id, tid: now.task.id, extra: e, class: 'primary worker-main', icon: 'check' }) : btn(now.task.status === 'paused' ? 'Fortsätt jobbet' : 'Starta jobbet', 'task-start', { id: now.job.id, tid: now.task.id, extra: e, class: 'accent worker-main', icon: 'play' })}</section><div class="worker-actions">${btn('Ny skada? Stoppa och fota', 'report', { id: now.job.id, tid: now.task.id, extra: e, icon: 'photo' })}${btn('Anmäl ett problem', 'task-problem', { id: now.job.id, tid: now.task.id, extra: e, icon: 'flag' })}</div>` : `<section class="worker-now worker-empty"><h2 class="worker-task">Inget kan startas just nu</h2><p class="worker-when">${list.blocked.length ? 'Det du har väntar på något. Se nedan.' : 'Du har inga öppna moment.'}</p></section>`;
        /* K30: in Inte redo än the reason says why; only a stop keeps its badge. */
        const row = (x, reason, badge = true) => { const tag = preview ? 'div' : 'button', act = preview ? '' : ` type="button" data-act="open-job" data-id="${attr(x.job.id)}"`; return `<${tag} class="worker-row"${act}><span class="worker-row-top">${vehicle(x.job)}${badge ? statusBadge(x.status) : ''}</span><span class="worker-row-task">${esc(x.task.name)}</span><span class="worker-reason">${esc(reason)}</span></${tag}>`; };
        const next = list.next.length ? `<section class="worker-group">${groupTitle('Sedan', list.next.length)}<div class="panel worker-list">${list.next.map(x => row(x, [workWindow(x.task), clashOf(x)].filter(Boolean).join('. '))).join('')}</div></section>` : '';
        const blocked = list.blocked.length ? `<section class="worker-group">${groupTitle('Inte redo än', list.blocked.length)}<div class="panel worker-list">${list.blocked.map(x => row(x, [x.reason, clashOf(x)].filter(Boolean).join(' '), x.status.code === 'stopped')).join('')}</div></section>` : '';
        const head = preview ? `<h2 class="worker-title">Mina jobb</h2>` : `<div class="page-head"><div><h1>Mina jobb</h1></div></div>`;
        return `<div class="worker${preview ? ' worker-preview' : ''}">${head}${top}${next}${blocked}</div>`;
    }
    /* V3 Planering (bild 2 och 4): one row per person on a time axis; the colour is the status, a tap opens the job. */
    const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const WEEKDAYS = ['Sön', 'Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör'];
    const MONTHS = ['Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni', 'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December'];
    const PLAN_LEGEND = ['ready', 'running', 'waiting', 'stopped'];
    /* Weeks scroll sideways one at a time; a red arrow on Fre shows weekend work. Hours scroll too, 07 to 16 first. */
    let planWeekShown = '', planHour = null;
    const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDay(d); };
    const mondayOf = iso => { const d = new Date(iso + 'T12:00:00'); return addDays(iso, -((d.getDay() + 6) % 7)); };
    const arrow = (act, extra, label, cls) => `<button type="button" class="plan-more ${cls}" data-act="${act}" data-extra="${attr(extra)}" aria-label="${attr(label)}" title="${attr(label)}">${ic('arrow')}</button>`;
    /* K33: Swedish public holidays, and the eves most workshops close on, are marked like a red day in a calendar. */
    function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mon = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1; return `${y}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`; }
    const holidayCache = new Map();
    function holiday(iso) {
        const y = Number(iso.slice(0, 4));
        if (!holidayCache.has(y)) { const e = easter(y), mid = Array.from({ length: 7 }, (_, i) => `${y}-06-${19 + i}`).find(d => new Date(d + 'T12:00:00').getDay() === 5);
            holidayCache.set(y, { [`${y}-01-01`]: 'Nyårsdagen', [`${y}-01-06`]: 'Trettondedag jul', [addDays(e, -2)]: 'Långfredagen', [e]: 'Påskdagen', [addDays(e, 1)]: 'Annandag påsk', [`${y}-05-01`]: 'Första maj', [addDays(e, 39)]: 'Kristi himmelsfärdsdag', [`${y}-06-06`]: 'Nationaldagen', [mid]: 'Midsommarafton', [addDays(mid, 1)]: 'Midsommardagen', [`${y}-12-24`]: 'Julafton', [`${y}-12-25`]: 'Juldagen', [`${y}-12-26`]: 'Annandag jul', [`${y}-12-31`]: 'Nyårsafton' }); }
        return holidayCache.get(y)[iso] || '';
    }
    function planWeek() {
        const used = D.plannedDates(w()), here = mondayOf(planDate), now = mondayOf(D.day());
        const lo = [here, now, planWeekShown || here].sort()[0], hi = [here, now, planWeekShown || here].sort()[2];
        const first = addDays(lo, -8 * 7), last = addDays(hi, 16 * 7), weeks = [];
        for (let m = first; m <= last; m = addDays(m, 7)) weeks.push(m);
        const chip = iso => { const x = new Date(iso + 'T12:00:00'), red = holiday(iso); return `<button type="button" class="day-chip${iso === planDate ? ' on' : ''}${red ? ' red-day' : ''}" data-act="plan-date" data-extra="${iso}" aria-pressed="${iso === planDate}"${iso === D.day() ? ' aria-current="date"' : ''}${red ? ` title="${attr(red)}"` : ''}><span>${WEEKDAYS[x.getDay()]}</span> <strong>${x.getDate()}</strong><span class="sr-only"> ${esc(dayMonth(iso).replace(/^\d+\s*/, '') + (red ? ', ' + red : ''))}</span></button>`; };
        const week = m => {
            const days = Array.from({ length: 7 }, (_, i) => addDays(m, i)), weekend = days.slice(5), open = weekend.includes(planDate), busy = weekend.find(d => used.has(d));
            const shown = open ? days : days.slice(0, 5);
            /* The month stands above Monday, and above the 1st when a new month starts in the week. */
            const month = (iso, i) => { const x = new Date(iso + 'T12:00:00'); return i === 0 || x.getDate() === 1 ? MONTHS[x.getMonth()] : ''; };
            return `<div class="week" data-week="${m}">${shown.map((iso, i) => `<span class="day-cell"><span class="day-month" aria-hidden="true">${month(iso, i)}</span><span class="day-box">${chip(iso)}${i === 4 && !open && busy ? arrow('plan-date', busy, `Det finns planerat arbete i helgen. Visa ${longDate(busy)}`, 'plan-weekend') : ''}</span></span>`).join('')}</div>`;
        };
        return `<div class="day-chips"><button type="button" class="day-step" data-act="plan-week" data-extra="-1" aria-label="Förra veckan">${ic('back')}</button><div class="week-strip" aria-label="Välj dag. Svep i sidled för att byta vecka.">${weeks.map(week).join('')}</div><button type="button" class="day-step" data-act="plan-week" data-extra="1" aria-label="Nästa vecka">${ic('chev')}</button></div>`;
    }
    /* On a phone the top bar stays put, so the dates and hours stop just below it. */
    function planStickyTop() {
        const bar = document.querySelector('.mobile-top'), sticky = bar && bar.offsetParent !== null && getComputedStyle(bar).position === 'sticky';
        app.style.setProperty('--plan-top', sticky ? bar.offsetHeight + 'px' : '0px');
    }
    /* K6: a block too narrow for the whole model name shows its last word. */
    const narrowBlocks = () => app.querySelectorAll('.plan-block').forEach(b => { b.classList.remove('narrow'); const m = b.querySelector('.plan-model'), full = m?.querySelector('.model-full'); if (!full) return; const widest = Math.max(0, ...[...full.getClientRects()].map(r => r.width)); const cs = getComputedStyle(b), room = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (b.querySelector('.car-swatch')?.offsetWidth || 0); if (widest > Math.min(room, m.clientWidth) + 1 || m.scrollHeight > m.clientHeight + 1) b.classList.add('narrow'); });
    addEventListener('resize', () => { if (view === 'plan') { planStickyTop(); narrowBlocks(); } });
    let planLead = 'board', planReturn = false;
    /* A quick, soft scroll (about 0.4 s) that the browser's own smooth scroll cannot promise over many weeks. */
    function glide(el, left, ms = 420) {
        if (!el) return;
        const from = el.scrollLeft, to = Math.max(0, Math.min(left, el.scrollWidth - el.clientWidth));
        if (Math.abs(to - from) < 1) return;
        if (smooth() === 'auto') { el.scrollLeft = to; return; }
        const snap = el.style.scrollSnapType, t0 = performance.now(), ease = x => 1 - Math.pow(1 - x, 3);
        el.style.scrollSnapType = 'none';
        const step = now => { if (!el.isConnected) return; const x = Math.min(1, (now - t0) / ms); el.scrollLeft = from + (to - from) * ease(x); if (x < 1) requestAnimationFrame(step); else el.style.scrollSnapType = snap; };
        requestAnimationFrame(step);
    }
    for (const type of ['pointerdown', 'touchstart', 'wheel']) app.addEventListener(type, e => { planLead = e.target.closest?.('.plan-axis-scroll') ? 'axis' : 'board'; }, { passive: true, capture: true });
    const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    /* K4: a tap on an empty place in a person's row plans a task there, at the nearest half hour. */
    app.addEventListener('click', e => {
        if (view !== 'plan' || e.target.closest('.plan-block')) return;
        const track = e.target.closest('.plan-track');
        if (!track?.dataset.member) return;
        const r = track.getBoundingClientRect(), at = Math.max(0, Math.min(1410, Math.round((e.clientX - r.left) / r.width * 1440 / 30) * 30));
        planPick({ assignee: track.dataset.member, date: planDate, time: clock(at) });
    });
    /* K8: only the week on screen can be reached with Tab or a screen reader; the other weeks are inert until they are swiped in. */
    const markWeeks = strip => { const i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); [...strip.children].forEach((wk, n) => { wk.inert = n !== i; }); };
    function planAfterRender() {
        const strip = app.querySelector('.week-strip'), board = app.querySelector('.plan-scroll');
        if (strip) {
            const target = strip.querySelector(`[data-week="${planWeekShown || mondayOf(planDate)}"]`) || strip.querySelector(`[data-week="${mondayOf(planDate)}"]`);
            if (target) strip.scrollTo({ left: target.offsetLeft, behavior: 'instant' });
            markWeeks(strip);
            let wide = strip.clientWidth;
            strip.addEventListener('scroll', () => { if (strip.clientWidth !== wide) return; const i = Math.round(strip.scrollLeft / strip.clientWidth); planWeekShown = strip.children[i]?.dataset.week || planWeekShown; markWeeks(strip); }, { passive: true });
            /* When the phone is turned or the window changes size, the same week stays in view. */
            new ResizeObserver(() => { if (strip.clientWidth === wide || !strip.clientWidth) return; wide = strip.clientWidth; const week = strip.querySelector(`[data-week="${planWeekShown || mondayOf(planDate)}"]`); if (week) strip.scrollTo({ left: week.offsetLeft, behavior: 'instant' }); markWeeks(strip); }).observe(strip);
        }
        planStickyTop();
        narrowBlocks();
        if (board) {
            const hour = () => app.querySelector('.plan-axis').clientWidth / 24, axisBox = app.querySelector('.plan-axis-scroll');
            /* The hours sit in the sticky header, apart from the rows, so the two scrollers follow each other. */
            const follow = (from, to) => { if (to && Math.abs(to.scrollLeft - from.scrollLeft) > .5) to.scrollLeft = from.scrollLeft; };
            /* Only the row the finger or mouse is on leads, so a smooth scroll is never pulled back. */
            board.scrollTo({ left: (planHour ?? 7) * hour(), behavior: 'instant' });
            follow(board, axisBox);
            axisBox?.addEventListener('scroll', () => { if (!axisBox.isConnected) return; if (planLead === 'axis') follow(axisBox, board); }, { passive: true });
            const late = app.querySelector('.plan-late'), early = app.querySelector('.plan-early'), mark = () => {
                if (late) late.hidden = board.scrollLeft / hour() + 9 >= Number(late.dataset.extra) - .05;
                if (early) early.hidden = board.scrollLeft / hour() <= Number(early.dataset.extra) + .05;
            };
            let boardWide = board.clientWidth;
            /* The same hour stays at the left edge too. */
            new ResizeObserver(() => { if (board.clientWidth === boardWide || !board.clientWidth) return; boardWide = board.clientWidth; board.scrollTo({ left: (planHour ?? 7) * hour(), behavior: 'instant' }); follow(board, axisBox); mark(); }).observe(board);
            board.addEventListener('scroll', () => { if (!board.isConnected || board.clientWidth !== boardWide) return; if (planLead !== 'axis') follow(board, axisBox); planHour = board.scrollLeft / hour(); mark(); }, { passive: true });
            mark();
            if (planReturn) {
                planReturn = false;
                planLead = 'board';
                const today = strip?.querySelector(`[data-week="${mondayOf(D.day())}"]`);
                requestAnimationFrame(() => { if (today) glide(strip, today.offsetLeft); glide(board, 7 * hour()); });
            }
        }
    }
    /* K6: on a narrow block the model name is shortened to its last word (Golf, 308, XC60), never split in the middle of a word. */
    const shortModel = car => { const parts = String(car).trim().split(/\s+/); return parts.length > 1 ? parts.at(-1) : parts[0]; };
    function planBlock(b, plan) {
        const span = (plan.to - plan.from) * 60, left = (b.start - plan.from * 60) / span * 100, width = (b.end - b.start) / span * 100, j = b.job;
        const clash = D.clashText(b.clash), label = `${j.car} ${j.reg}, ${b.task.name}, ${clock(b.start)} till ${clock(b.end)}, ${b.status.label}${clash ? '. ' + clash : ''}`;
        return `<button type="button" class="plan-block status-${b.status.code}${clash ? ' clash' : ''}" data-act="plan-block" data-id="${attr(j.id)}" data-tid="${attr(b.task.id)}" style="--left:${left.toFixed(3)}%;--width:${width.toFixed(3)}%;--lane:${b.lane}" aria-label="${attr(label)}" title="${attr(label)}"><span class="plan-block-top">${carSwatch(j.carColor)}<strong class="plan-model"><span class="model-full">${esc(j.car)}</span><span class="model-short" aria-hidden="true">${esc(shortModel(j.car))}</span></strong></span><span class="plan-reg"><span>${esc(j.reg)}</span>${clash ? ic('warning', 'sm plan-icon plan-clash-icon') : ic(b.status.icon, 'sm plan-icon')}</span><span class="plan-task">${esc(b.task.name)}</span></button>`;
    }
    function planView() {
        const plan = D.planDay(w(), planDate), hours = Array.from({ length: plan.to - plan.from + 1 }, (_, i) => plan.from + i);
        const count = !plan.open ? 'Inga moment kvar att göra' : plan.blocked ? `${plan.blocked} av ${plan.open} moment kan inte starta` : `Alla ${plan.open} moment kan starta eller pågår`;
        const clashes = plan.clashes ? `. ${plan.clashes} ${plan.clashes === 1 ? 'krock' : 'krockar'} att lösa` : '';
        const red = holiday(planDate) ? `${holiday(planDate)}. ` : '';
        const summary = red + (planDate === D.day() ? count : `${upperFirst(longDate(planDate))}: ${count.charAt(0).toLowerCase() + count.slice(1)}`) + clashes;
        const head = `<div class="page-head plan-head"><div><h1>Planering</h1><p>${esc(summary)}</p></div>${btn('Planera moment', 'plan-pick', { class: 'primary head-plan', icon: 'plus' })}</div>`;
        const legend = where => `<ul class="plan-legend legend-${where}" aria-label="Färgerna betyder">${PLAN_LEGEND.map(code => `<li>${statusBadge({ code, ...D.DISPLAY_STATUS[code] })}</li>`).join('')}</ul>`;
        const late = (plan.late ? arrow('plan-late', Math.ceil(plan.lastEnd / 60), 'Det finns planerat arbete efter kl. 16. Visa senare tider', 'plan-late') : '')
            + (plan.early ? arrow('plan-early', Math.floor(plan.firstStart / 60), 'Det finns planerat arbete före kl. 07. Visa tidigare tider', 'plan-early') : '');
        const axis = `<div class="plan-axis">${hours.map((h, i) => `<span aria-hidden="true" style="--at:${(i / (hours.length - 1) * 100).toFixed(3)}%"${h % 2 ? ' class="odd"' : ''}>${String(h).padStart(2, '0')}</span>`).join('')}</div>`;
        const rows = plan.rows.map(r => `<section class="plan-row" aria-label="${attr(r.member.name)}"><div class="plan-who"><h2>${esc(r.member.name)}</h2><p class="plan-line tone-${r.line.tone}">${r.line.tone === 'clash' ? `<span class="plan-line-icon clash">${ic('warning', 'sm')}</span>` : ['stopped', 'waiting', 'draft'].includes(r.line.tone) ? `<span class="plan-line-icon status-${r.line.tone}">${ic(D.DISPLAY_STATUS[r.line.tone].icon, 'sm')}</span>` : ''}<span>${esc(r.line.text)}</span></p></div><div class="plan-track" data-member="${attr(r.member.id)}" style="--lanes:${r.lanes};--hours:${plan.to - plan.from}" title="Tryck på en tom plats för att planera ett moment där">${r.blocks.map(b => planBlock(b, plan)).join('')}</div></section>`).join('');
        /* Dates and hours stay at the top while the people scroll past underneath. */
        const top = `<div class="plan-wrap"><div class="panel plan-board plan-top"><div class="plan-axis-scroll" tabindex="0" role="group" aria-label="Tidslinje från 00 till 24. Svep eller använd piltangenterna för fler tider."><div class="plan-inner"><div class="plan-axis-row"><span class="plan-axis-gap"></span>${axis}</div></div></div></div>${late}</div>`;
        /* K22: on a phone the colours are explained in a fold just under the heading, not at the bottom. */
        const fold = `<details class="legend-fold" data-fold="plan-legend" ${foldOpen('plan-legend') ? 'open' : ''}><summary>Vad betyder färgerna?${ic('chev', 'fold-icon')}</summary>${legend('fold')}</details>`;
        return `${head}${fold}<div class="plan-sticky"><div class="plan-tools">${planWeek()}${legend('top')}</div>${top}</div><div class="plan-wrap"><div class="panel plan-board plan-body"><div class="plan-scroll"><div class="plan-inner">${rows}</div></div></div></div>`;
    }
    /* K4: a block on the board offers both: open the job, or plan the task again. */
    function planSheet(j, tid) {
        const t = j?.tasks.find(x => x.id === tid);
        if (!t) return;
        const clash = D.clashText(D.conflicts(w(), j, t));
        showModal(`${j.car} · ${j.reg}`, `<p><strong>${esc(t.name)}</strong></p><p class="muted">${esc(t.assignee ? name(t.assignee) : 'Ingen ansvarig')}, ${esc(workWindow(t).charAt(0).toLowerCase() + workWindow(t).slice(1))}</p>${clash ? `<div class="notice clash-note">${ic('warning', 'sm')}<span>${esc(clash)}</span></div>` : ''}`, null, '', { foot: `<div class="dialog-foot">${btn('Planera om', 'plan-again', { id: j.id, tid: t.id, icon: 'calendar' })}${btn('Öppna jobbet', 'plan-open', { id: j.id, class: 'primary' })}</div>` });
    }
    /* K3: one list to tap in, the chosen day first, then what has no time yet, then other days. Each row is the car first, then the task and who does it. */
    function planPick(pre = {}) {
        const all = w().jobs.filter(j => !D.closed(j)).flatMap(j => j.tasks.filter(t => !D.finished(t)).map(t => ({ j, t })));
        const when = t => t.date ? `${D.relDay(t.date)} ${t.time || ''}`.trim() : 'ingen tid';
        const rowOf = ({ j, t }) => `<button type="button" class="pick-row" data-act="plan-pick-row" data-id="${attr(j.id)}" data-tid="${attr(t.id)}"${pre.assignee ? ` data-extra="${attr(pre.assignee + '|' + pre.date + '|' + pre.time)}"` : ''}>${carSwatch(j.carColor)}<span class="pick-text"><strong>${esc(j.car)} · ${esc(j.reg)}</strong><span>${esc(t.name)} · ${esc(t.assignee ? name(t.assignee) : 'ingen ansvarig')}, ${esc(when(t))}</span></span>${ic('chev')}</button>`;
        const byTime = (a, b) => (a.t.date || '').localeCompare(b.t.date || '') || (a.t.time || '').localeCompare(b.t.time || '') || a.j.car.localeCompare(b.j.car, 'sv');
        const groups = [[upperFirst(longDate(planDate)), all.filter(x => x.t.date === planDate && x.t.assignee)], ['Inte planerat än', all.filter(x => !x.t.date || !x.t.assignee)], ['Andra dagar', all.filter(x => x.t.date && x.t.date !== planDate && x.t.assignee)]].filter(([, l]) => l.length);
        const lead = pre.assignee ? `Välj momentet som ${esc(name(pre.assignee))} ska göra ${esc(D.relDay(pre.date))} kl ${esc(pre.time)}.` : 'Välj momentet du vill planera.';
        showModal('Planera moment', all.length ? `<p class="small muted" style="margin-bottom:10px">${lead}</p>${groups.map(([title, l]) => `<section class="pick-group"><h3>${esc(title)} <span class="count">${l.length}</span></h3><div class="pick-list">${l.sort(byTime).map(rowOf).join('')}</div></section>`).join('')}` : '<p>Det finns inga öppna moment att planera.</p>', null, '', { cls: 'pick-form' });
    }
    /* K15: Inställningar is a short list. Each row opens its own page with the back arrow, the phone's back gesture and the browser's back button. */
    const SETTING_PAGES = { company: 'Företag', areas: 'Arbetsområden', people: 'Personal', templates: 'Momentmallar', resources: 'Resurser', prices: 'Prisgrund för nya jobb', import: 'Läs in jobb från Excel', backup: 'Säkerhetskopia och demodata' };
    /* The bar shows the page's name once the heading has scrolled out of sight. */
    const barTitle = () => { const bar = app.querySelector('.settings-bar'), h = bar && app.querySelector('.page-head h1'); if (h) bar.classList.toggle('scrolled', h.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom); };
    addEventListener('scroll', barTitle, { passive: true });
    function settingsView() { const cw = w(); if (SETTING_PAGES[settingKey]) return settingPage(cw, settingKey);
        const active = cw.modules.filter(x => x !== 'insurance').map(areaName), ins = cw.modules.includes('insurance'), shown = cw.resources.filter(r => cw.modules.includes(r.area) || r.area === 'core');
        const rows = [
            ['company', 'house', [cw.name, D.fullName(D.owner(cw))].filter(Boolean).join(', ')],
            ['areas', 'tool', [active.join(', ') || areaName('core'), ins ? 'försäkringar' : ''].filter(Boolean).join(' och ')],
            ['people', 'users', cw.members.length === 1 ? '1 person' : cw.members.length + ' personer'],
            ['templates', 'note', 'Färdiga namn på moment för varje arbetsområde.'],
            ['resources', 'box', shown.length ? shown.map(r => r.name).slice(0, 3).join(', ') + (shown.length > 3 ? ` och ${shown.length - 3} till` : '') : 'Inga resurser än.'],
            ['prices', 'invoice', `${cw.settings.percent} %, högst ${money(cw.settings.cap)}, betalning inom ${D.payDays(cw)} dagar`],
            ['import', 'upload', 'Har ni pågående jobb i Excel? Läs in dem här.'],
            ['backup', 'download', 'Spara en kopia eller börja om med demodata.']];
        return `<button type="button" class="back" data-act="back" data-extra="more">${ic('back')} Mer</button><div class="page-head"><div><h1>Inställningar</h1><p>Det du ändrar här gäller hela arbetsplatsen.</p></div></div><div class="panel today-list settings-list">${rows.map(([k, i, sub]) => `<button type="button" class="side-row" data-act="setting-open" data-extra="${k}">${ic(i)}<span class="line-main"><strong class="todo">${SETTING_PAGES[k]}</strong><span class="why">${esc(sub)}</span></span>${ic('chev')}</button>`).join('')}</div>`; }
    function settingPage(cw, k) {
        /* The arrow and the page's name stay at the top while scrolling, like the bar on the job card. */
        const head = (extra = '', lead = '') => `<div class="job-bar settings-bar"><div class="job-bar-start"><span class="job-brand">${brand(true)}</span><button type="button" class="back" data-act="setting-back">${ic('back')} Inställningar</button></div><span class="bar-title" aria-hidden="true">${SETTING_PAGES[k]}</span><div class="job-bar-end"><span class="job-bell">${bell()}</span></div></div><div class="page-head"><div><h1>${SETTING_PAGES[k]}</h1>${lead ? `<p>${lead}</p>` : ''}</div>${extra}</div>`;
        const row = (main, sub, action = '') => `<div class="setting-row"><span><strong>${esc(main)}</strong>${sub ? `<br><span class="small muted">${esc(sub)}</span>` : ''}</span>${action}</div>`;
        let body = '';
        if (k === 'company') body = head(btn('Ändra', 'profile', { icon: 'edit' })) + `<section class="panel panel-pad setting-page">${detailList([['Företag', cw.name], ['Ägare', D.fullName(D.owner(cw))], ['Kontakt', cw.contact || 'Inte ifyllt']])}<p class="muted small">Arbetsplatserna hålls isär i demon. Det finns ingen riktig inloggning eller behörighet än.</p></section>`;
        if (k === 'areas') body = head('', 'Välj vad ni arbetar med. Allt hamnar på samma jobb och på Idag.') + `<section class="panel panel-pad setting-page">${row(areaName('core'), 'Finns alltid med: ' + (cw.templates.core || D.MODULES.core.templates).join(', '))}${Object.entries(D.MODULES).filter(([id]) => id !== 'core').map(([id, m]) => `<label class="setting-row"><span><strong>${esc(m.name)}</strong><br><span class="small muted">${id === 'insurance' ? 'Besked och betalning från försäkringsbolag' : esc((cw.templates[id] || m.templates).join(', '))}</span></span><input type="checkbox" class="switch" data-change="module" data-extra="${id}" ${cw.modules.includes(id) ? 'checked' : ''} aria-label="Aktivera ${attr(m.name)}"></label>`).join('')}</section>`;
        if (k === 'people') body = head(btn('Lägg till', 'new-member', { icon: 'plus' })) + `<section class="panel panel-pad setting-page">${cw.members.map(m => row(D.fullName(m), m.id === D.owner(cw).id ? 'Ägare · arbetsledare' : m.role === 'admin' ? 'Arbetsledare' : m.noApp ? 'Medarbetare · utan app' : 'Medarbetare', m.role !== 'admin' || D.isOwner(cw, actor()) || m.id === actor().id ? btn('Ändra', 'edit-member', { id: m.id, class: 'smallbtn', icon: 'edit' }) : '')).join('')}</section>`;
        /* K20: templates are a list per area, with add and remove. */
        if (k === 'templates') body = head('', 'Namnen du väljer bland när du lägger till ett moment.') + ['core', ...cw.modules.filter(x => x !== 'insurance')].map(id => { const list = cw.templates[id] || D.MODULES[id].templates; return `<section class="panel panel-pad setting-page tpl-group"><h2>${esc(areaName(id))}</h2><ul class="tpl-list">${list.map((n, i) => `<li><span>${esc(n)}</span>${list.length > 1 ? `<button type="button" class="iconbtn" data-act="tpl-remove" data-id="${id}" data-extra="${i}" aria-label="Ta bort ${attr(n)}">${ic('trash')}</button>` : ''}</li>`).join('')}</ul>${btn('Lägg till mall', 'tpl-add', { id, class: 'smallbtn', icon: 'plus' })}</section>`; }).join('');
        if (k === 'resources') { const shown = cw.resources.filter(r => cw.modules.includes(r.area) || r.area === 'core'); body = head(btn('Lägg till', 'new-resource', { icon: 'plus' }), 'Det som bara kan användas av ett moment åt gången, till exempel en lackbox eller en lyft.') + `<section class="panel panel-pad setting-page">${shown.length ? shown.map(r => row(r.name, areaName(r.area), btn('Ändra', 'edit-resource', { id: r.id, class: 'smallbtn', icon: 'edit' }))).join('') : '<p class="muted">Inga resurser än.</p>'}</section>`; }
        /* K17: the same words as in the window, and what each number does. */
        if (k === 'prices') body = head(btn('Ändra', 'defaults', { icon: 'edit' }), 'Gäller jobb som läggs upp efter ändringen. Jobb som redan finns ändras inte.') + `<section class="panel panel-pad setting-page">${detailList([['Får bli dyrare med', cw.settings.percent + ' %'], ['Dock högst', money(cw.settings.cap)], ['Avtal', cw.settings.terms], ['Betalning inom', D.payDays(cw) + ' dagar']])}<p class="small muted">Vid ungefärligt pris får jobbet bli så här mycket dyrare innan kunden måste säga ja igen. Kontrollera siffrorna mot era avtal innan appen används på riktigt.</p></section>`;
        if (k === 'import') body = head('', 'Har ni pågående jobb i Excel eller en CSV-fil? Läs in dem, så blir varje rad ett jobb som utkast. Du ser allt innan något sparas.') + `<section class="panel panel-pad setting-page">${btn('Läs in jobb', 'jobs-import', { class: 'primary', icon: 'upload' })}</section>`;
        if (k === 'backup') body = head('', 'Gäller bara den här arbetsplatsen, med bilderna som sparats i den här webbläsaren. Ingen synk och ingen garanti att data finns kvar.') + `<section class="panel panel-pad setting-page"><h2>Kopia av arbetsplatsen</h2><p class="small muted">Spara en fil med allt, eller läs in en fil du sparat tidigare.</p><div class="btn-row">${btn('Exportera', 'export', { icon: 'download' })}${btn('Importera', 'import', { icon: 'upload' })}</div></section><section class="panel panel-pad setting-page"><h2>Återställ demodata</h2><p class="small muted">Tar bort dina ändringar i den här arbetsplatsen och lägger tillbaka demodata.</p>${btn('Återställ demodata', 'reset', { icon: 'refresh', class: 'danger' })}</section>`;
        return body; }
    /* The assistant: questions in your own words, typed or spoken. Answers come from the workspace in the app. */
    /* A list answer: the lead in bold, then one row per thing. A row with a car opens the car. Five rows show at first, the rest behind Visa alla. */
    const CHAT_ROWS = 5;
    function chatAnswer(x, i) {
        if (!x.items) return esc(x.text) + chatButtons(x.buttons);
        const shown = x.all ? x.items : x.items.slice(0, CHAT_ROWS), col = x.items.some(it => it.col);
        const kw = col ? Math.max(...x.items.map(it => it.key.length)) + 1 : 0;
        const nb = t => esc(t).replace(/\b([A-ZÅÄÖ]{3}) (\d{2}[A-Z0-9])\b/g, '$1&nbsp;$2'); /* ett regnummer bryts aldrig */
        const rows = shown.map(it => { const inner = `<span class="ci-key">${nb(it.key)}</span><span class="ci-body"><span class="ci-main">${nb(it.main)}</span>${it.sub ? `<span class="ci-sub">${nb(it.sub)}</span>` : ''}</span>`;
            return `<li>${it.jobId ? `<button type="button" class="chat-item" data-act="open-job" data-id="${attr(it.jobId)}">${inner}</button>` : `<div class="chat-item">${inner}</div>`}</li>`; }).join('');
        const more = x.items.length > shown.length ? btn(`Visa alla ${x.items.length}`, 'chat-more', { extra: String(i), class: 'smallbtn chat-more' }) : '';
        return `<p class="chat-lead">${esc(x.lead)}</p>${x.note ? `<p class="chat-note">${esc(x.note)}</p>` : ''}<ul class="chat-items${col ? ' col' : ''}"${col ? ` style="--kw:${kw}ch"` : ''}>${rows}</ul>${more}${chatButtons(x.buttons)}`;
    }
    const chatButtons = list => list?.length ? `<div class="chat-actions">${list.map(b => btn(b.label, b.act, { id: b.id, tid: b.tid, extra: b.extra, class: 'smallbtn' })).join('')}</div>` : '';
    /* G15: the greeting names what needs the lead, money included. */
    const greeting = m => { const parts = [`${m.active} aktiva jobb`, m.today ? `${m.today} ${m.today === 1 ? 'bil som lämnas' : 'bilar som lämnas'} ut idag` : '', m.invoice ? `${m.invoice} ${m.invoice === 1 ? 'jobb' : 'jobb'} att fakturera` : '', m.unpaid ? `${m.unpaid} ${m.unpaid === 1 ? 'faktura' : 'fakturor'} som inte är betald${m.unpaid === 1 ? '' : 'a'}` : ''].filter(Boolean); return `Hej ${esc(name(leadId()))}! Du har ${listText(parts)}.`; };
    function assistantView() { const m = D.metrics(w()); return `<button type="button" class="back" data-act="back" data-extra="more">${ic('back')} Mer</button><div class="page-head"><div><h1>Din assistent</h1><p>${onIOS() ? 'Fråga med egna ord. Skriv, eller tryck på mikrofonen på tangentbordet och säg frågan.' : 'Fråga med egna ord, skriv eller prata. Tryck på mikrofonen för att prata.'}</p>${holdHint.done ? '' : `<p class="hold-tip">${ic('spark', 'sm')} <span>Tips: håll in ${smallScreen() ? 'loggan eller menyraden' : 'loggan'}, så kan du fråga direkt var du än är i appen.</span></p>`}</div></div><div class="panel chat-surface"><div class="assistant-badge">${ic('spark')} <span><strong>Demoassistent</strong> · svarar från appens data</span>${onIOS() ? '' : btn(speakOn() ? 'Läser upp: på' : 'Läser upp: av', 'speak-toggle', { class: 'smallbtn speak-toggle' })}</div><div class="chat-log" aria-live="polite"><div class="chat-message">${greeting(m)} Vad behöver du hjälp med?</div>${chat.map((x, i) => `<div class="chat-message ${x.role === 'user' ? 'user' : x.items ? 'has-list' : ''}">${x.role === 'user' ? `<span class="chat-voice">${x.voice ? ic('mic', 'sm') + ' ' : ''}Du</span>` : ''}${x.role === 'user' ? esc(x.text) : chatAnswer(x, i)}</div>`).join('')}${chatSuggestion ? `<div class="chat-message"><strong>Förslag: ${esc(chatSuggestion.text)}</strong><p class="small muted" style="margin:6px 0">Kontrollera och bekräfta innan något sparas.</p>${btn('Granska påminnelse', 'assistant-confirm', { class: 'primary smallbtn', icon: 'check' })} ${btn('Avstå', 'assistant-cancel', { class: 'smallbtn' })}</div>` : ''}</div><div class="chat-chips">${A.suggestions(w(), leadId()).map(q => btn(q, 'ask', { extra: q, class: 'smallbtn' })).join('')}</div><form id="chat-form" class="chat-form"><input name="question" placeholder="Skriv en fråga eller påminnelse…" required aria-label="Fråga assistenten" autocomplete="off">${onIOS() ? '' : `<button class="btn mic-btn" type="button" data-act="listen" aria-label="Prata med assistenten">${ic('mic')}</button>`}<button class="btn primary" type="submit" aria-label="Skicka">${ic('arrow')}</button></form></div><div class="notice info" style="max-width:790px">${ic('lock', 'sm')} Assistenten skickar ingen data från appen och fattar inga beslut. Ändringar öppnas i vanliga dialoger och sparas först när du bekräftar. ${onIOS() ? 'Det du säger blir text i iPhones diktering, som kan skicka ljudet till Apple.' : 'Talet blir text i webbläsarens egen taligenkänning, som kan skicka ljudet till Apple eller Google.'}</div>`; }
    function ask(q, voice = false) { q = String(q || '').trim(); if (!q)
        return; chat.push({ role: 'user', text: q, voice }); chatSuggestion = null; const r = A.answer(w(), q, { me: leadId() }); chatSuggestion = r.suggestion || null; chat.push({ role: 'assistant', text: r.text, lead: r.lead, note: r.note, items: r.items, buttons: r.buttons || [] }); if (view !== 'assistant') {
        view = 'assistant';
        jobId = '';
    } render(); requestAnimationFrame(() => app.querySelector('.chat-log')?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); if (voice && speakOn())
        speak((r.items ? [r.lead, r.note, ...r.items.slice(0, 3).map(it => `${it.key} ${it.main}`)] : r.text.split('\n').slice(0, 6)).filter(Boolean).map(x => x.replace(/[•]/g, '').trim().replace(/[.:]$/, '')).filter(Boolean).join('. ').replace(/(\d{2}(?::\d{2})?)–(\d{2}(?::\d{2})?)/g, '$1 till $2') + '.'); if (r.run)
        setTimeout(() => runAssistant(r.run), voice ? 700 : 0); }
    /* Speech. The browser turns speech into text, and answers to spoken questions are read aloud. Nothing from the app is sent anywhere. */
    let recog = null, heard = '';
    /* One recognition object for the whole visit. On iPhone a new object for the second question starts without any error and then hears nothing,
       so the same object is started again for each question. A new run waits until the last one has ended. micTrail keeps the last events,
       so that a failure can show what happened. */
    let sharedSR = null, micId = 0, micTrail = [], micHandlers = null, micEvents = false, micFinishing = false;
    const trail = () => micTrail.join(' › ');
    function micInstance() {
        if (sharedSR) return sharedSR;
        const r = new SR(); sharedSR = r; micEvents = 'onaudiostart' in r;
        r.lang = 'sv-SE'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
        const note = n => { micTrail.push(n); if (micTrail.length > 10) micTrail.shift(); };
        for (const ev of ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend', 'nomatch']) r['on' + ev] = () => note(ev);
        r.onresult = e => { note('result'); micHandlers?.onresult?.(e); };
        r.onerror = e => { note('fel:' + e.error); micHandlers?.onerror?.(e); };
        r.onend = e => { micFinishing = false; note('end'); micHandlers?.onend?.(e); };
        return r;
    }
    function micRun(h) {
        const r = micInstance(), my = ++micId; micTrail = []; micHandlers = h; recog = r;
        const go = () => { try { r.start(); return true; } catch { return false; } };
        if (!go()) {
            /* The last run is still shutting down: stop it, and start again when it has ended. */
            micHandlers = null;
            /* One that has given its answer is ending by itself: wait for it. Cut off only one that is still listening. */
            if (!micFinishing) try { r.abort(); } catch { /* already stopped */ }
            let again = () => { again = null; if (my !== micId) return; micHandlers = h; micTrail = []; if (!go()) { recog = null; h.onerror?.({ error: 'start-failed' }); } };
            r.addEventListener?.('end', () => again?.(), { once: true }); setTimeout(() => { if (!again) return; try { r.abort(); } catch { /* already stopped */ } setTimeout(() => again?.(), 300); }, micFinishing ? 2500 : 800);
        }
        /* The microphone never opened: give up after a few seconds, so the window does not say Jag lyssnar for ever. */
        if (micEvents) setTimeout(() => { if (my === micId && !micTrail.includes('audiostart') && !micTrail.includes('result')) h.onstuck?.(); }, 4500);
        /* The microphone is on but nothing comes back: stop after 8 seconds and say so, with what the phone reported. */
        setTimeout(() => { if (my === micId && !micTrail.includes('result')) h.ondeaf?.(); }, 8000);
    }
    /* After an answer: let the recognition end by itself instead of cutting it off. Cutting it off right after an answer may leave iPhone giving sound but no text the next time. */
    function micDone() {
        micId++; micHandlers = null; recog = null; micFinishing = true;
        const r = sharedSR; setTimeout(() => { if (micFinishing && sharedSR === r) try { r.stop(); } catch { /* already stopped */ } }, 1500);
    }
    /* Cut off a recognition that is still going. One that has already given its answer is left to end by itself. */
    function micStop() { const live = recog; micId++; micHandlers = null; recog = null; if (live) try { sharedSR?.abort(); } catch { /* already stopped */ } }
    const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    /* Answers are read aloud only if the lead has switched it on (per phone, off from the start). Reading aloud also takes over the audio of the phone, which can leave the microphone deaf afterwards. */
    const SPEAK_KEY = 'tartek-las-upp';
    const speakOn = () => { if (onIOS()) return false; /* not on iPhone, where the keyboard's microphone is used */ try { return localStorage.getItem(SPEAK_KEY) === 'on'; } catch { return false; } };
    const setSpeak = on => { try { localStorage.setItem(SPEAK_KEY, on ? 'on' : 'off'); } catch { /* stays off */ } };
    function speak(text) { const synth = globalThis.speechSynthesis; if (!synth || !globalThis.SpeechSynthesisUtterance) return; synth.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/•/g, '').replace(/·/g, ',')); u.lang = 'sv-SE'; const v = synth.getVoices().find(x => /^sv/i.test(x.lang)); if (v) u.voice = v; synth.speak(u); }
    /* iPhone visar bara tangentbordet när fältet markeras direkt i en fingerhändelse. Testet på iPhone visade att det fungerar när fältet markeras i touchend, men inte i tidtagare, pointerup eller click. Därför öppnas frågerutan först när fingret släpps. */
    let armedAsk = false;
    const onIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    /* Prova tal: the iPhone home-screen app tries the app's own speech once. 'ok' means long-press talks directly from then on; 'no' hides the button for good. */
    /* iPhone: the keyboard's own microphone. Safari's speech recognition on iPhone opened the microphone but gave no text after the first question, in Safari as well as in the home-screen app. */
    const needsKeyboard = () => !SR || onIOS();
    /* Keeps --vv-top/--vv-h in step with the visible area, which shrinks and shifts on iPhone when the keyboard opens. */
    if (globalThis.visualViewport) {
        const vv = visualViewport, root = document.documentElement;
        const sync = () => { root.style.setProperty('--vv-top', vv.offsetTop + 'px'); root.style.setProperty('--vv-h', vv.height + 'px'); };
        vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync); sync();
    }
    function openAsk(focus = true, note = '') {
        const send = 'Skicka med pilen på tangentbordet.', tip = !SR || onIOS() ? `${focus ? '' : 'Släpp, så kommer tangentbordet. '}Tryck på mikrofonen på tangentbordet och säg din fråga. ${send}` : `Tryck på mikrofonen på tangentbordet och säg din fråga, eller skriv den. ${send}`;
        showModal('Fråga assistenten', `<p class="muted">${esc(note ? note + ' ' : '')}${esc(tip)}</p><div class="field full"><label for="ask-q">Din fråga</label><input id="ask-q" name="q" type="text" autocomplete="off" enterkeyhint="send" placeholder="Till exempel: Vad gör Samir imorgon?"></div>`, fd => { const text = String(fd.get('q') || '').trim(); if (!text) throw new Error('Säg eller skriv din fråga först.'); setTimeout(() => ask(text, true)); }, 'Fråga', { cls: 'ask-form' });
        if (focus)
            document.querySelector('#modal input[name=q]')?.focus();
    }
    function listen(fromHold = false) {
        if (speakOn()) globalThis.speechSynthesis?.cancel();
        /* Held: the question window opens at once while the finger is still down. The keyboard (with its microphone) comes when the finger lets go, which is the only moment iPhone allows it. */
        if (needsKeyboard()) { if (fromHold) { armedAsk = true; openAsk(false); } else openAsk(); return; }
        heard = '';
        showModal('Jag lyssnar', `<div class="listen"><button type="button" class="listen-pulse" data-act="listen-again" aria-label="Lyssna igen">${ic('mic')}</button><p class="listen-text" aria-live="polite">Säg din fråga, till exempel ”Vad gör Samir imorgon?”</p></div>`, () => { const text = heard.trim(); micStop(); if (!text) { setTimeout(listen); return; } setTimeout(() => ask(text, true)); }, 'Klar', { cls: 'listen-form' });
        const out = () => document.querySelector('.listen-text');
        const fail = msg => { if (out()) out().textContent = msg; const ok = document.querySelector('#dialog-form button[type=submit]'); if (ok) ok.textContent = 'Försök igen'; };
        micRun({
            onresult: e => { heard = [...e.results].map(x => x[0].transcript).join(' '); if (out()) out().textContent = heard; if ([...e.results].every(x => x.isFinal) && heard.trim()) { const text = heard.trim(); micDone(); closeModal(); ask(text, true); } },
            ondeaf: () => { micStop(); fail('Mikrofonen är på, men inget tal kom fram. Tryck på mikrofonen och försök igen.'); },
            onerror: e => { recog = null; const msg = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Appen fick inte använda mikrofonen. Tillåt mikrofonen för den här sidan (på iPhone: Inställningar, Safari, Mikrofon) eller använd mikrofonen på tangentbordet.' : e.error === 'no-speech' ? 'Jag hörde inget. Försök igen.' : e.error === 'aborted' ? '' : 'Taligenkänningen fungerade inte. Försök igen eller skriv frågan.'; if (msg) fail(msg); },
            onend: () => { if (!recog) return; recog = null; if (!heard.trim() && out() && !/Försök|Tillåt/.test(out().textContent)) fail('Jag hörde inget. Tryck på mikrofonen och försök igen.'); },
            onstuck: () => { micStop(); closeModal(); openAsk(true, 'Mikrofonen svarade inte.'); }
        });
    }
    /* Hold the logo, or anywhere on the menu row at the bottom of the phone, to talk. A short tap does what it always does.
       While the menu row is held it turns peach until the finger lets go. */
    const HOLD = '.brand-btn, .bottom-nav';
    /* A short tick when the hold is long enough. Android vibrates. iPhone has no vibration for web pages; from iOS 18 Safari gives a haptic tick when a switch is toggled, so a hidden one is toggled. Where neither exists, nothing happens. */
    function tick() {
        if (typeof navigator.vibrate === 'function' && navigator.vibrate(15)) return;
        try {
            const label = document.createElement('label'), box = document.createElement('input');
            box.type = 'checkbox'; box.setAttribute('switch', ''); box.tabIndex = -1;
            label.setAttribute('aria-hidden', 'true'); label.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
            label.append(box); document.body.append(label); label.click(); label.remove();
        } catch { /* no haptics here */ }
    }
    let pressTimer = 0, longPressed = false, noSelectUntil = 0;
    /* The first hold that opens the assistant: the hints go away and the window says it worked. The page is not redrawn while the finger is still down. */
    function holdLearned() { holdHint.done = true; saveHint(); seeTip(); document.querySelectorAll('.logo-tip, .hold-tip').forEach(el => el.remove()); document.querySelector('#dialog-form')?.insertAdjacentHTML('afterbegin', `<p class="hold-done">${ic('check', 'sm')} <span>Snyggt! Håll in ${smallScreen() ? 'loggan eller menyraden' : 'loggan'} när du vill fråga något, var du än är i appen.</span></p>`); }
    /* The listening window opens while the finger is still down. The dimmed backdrop leaves the held row clear, so the peach shows until release. */
    const holdRow = on => { const row = document.querySelector('.bottom-nav'); if (!row || (!on && !row.classList.contains('holding'))) return; row.classList.toggle('holding', on); modal.style.setProperty('--hold-h', on ? row.offsetHeight + 'px' : '0px'); modal.classList.toggle('row-held', on); };
    app.addEventListener('pointerdown', e => { const b = e.target.closest(HOLD); if (!b || (b.matches('.bottom-nav') && role !== 'admin')) return; longPressed = false; noSelectUntil = Date.now() + 1500; clearTimeout(pressTimer); pressTimer = setTimeout(() => { longPressed = true; noSelectUntil = Date.now() + 3000; if (b.matches('.bottom-nav')) holdRow(true); tick(); listen(true); if (!holdHint.done) holdLearned(); }, 450); });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'])
        app.addEventListener(type, () => clearTimeout(pressTimer));
    for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel'])
        document.addEventListener(type, () => holdRow(false), true);
    app.addEventListener('contextmenu', e => { if (e.target.closest(HOLD)) e.preventDefault(); });
    /* On a touch screen the menu row handles its own taps. iPhone then never starts selecting the label under the finger during a long press.
       A short tap on a button still switches view; a long press opens the listening window instead. */
    let rowTouch = null;
    app.addEventListener('touchstart', e => { const row = e.target.closest('.bottom-nav'); if (!row || e.touches.length !== 1) { rowTouch = null; return; } e.preventDefault(); const t = e.touches[0]; rowTouch = { btn: e.target.closest('button'), x: t.clientX, y: t.clientY }; }, { passive: false });
    app.addEventListener('touchmove', e => { if (rowTouch && Math.hypot(e.touches[0].clientX - rowTouch.x, e.touches[0].clientY - rowTouch.y) > 12) { rowTouch.moved = true; clearTimeout(pressTimer); } }, { passive: true });
    app.addEventListener('touchend', e => { const r = rowTouch; rowTouch = null; if (!r) return; const held = longPressed; longPressed = false; if (held || r.moved || !r.btn) return; const t = e.changedTouches[0], under = document.elementFromPoint(t.clientX, t.clientY)?.closest('button'); if (under === r.btn) r.btn.click(); });
    app.addEventListener('touchcancel', () => { rowTouch = null; });
    /* Fingret ligger kvar på skärmen när lyssningsrutan öppnas. Utan detta markerar iPhone texten under fingret och visar Kopiera och Slå upp. */
    document.addEventListener('selectstart', e => { const el = e.target?.nodeType === 1 ? e.target : e.target?.parentElement; if (Date.now() < noSelectUntil || el?.closest?.(HOLD)) e.preventDefault(); }, true);
    modal.addEventListener('click', e => { if (e.target.closest('[data-act=listen-again]')) { e.preventDefault(); e.stopPropagation(); listen(); } }, true);
    /* Fingret släpps: öppna frågerutan och markera fältet i samma fingerhändelse. */
    const release = e => { if (!armedAsk) return; armedAsk = false; e?.cancelable && e.preventDefault(); /* utan detta flyttar efterföljande musfingerhändelser markeringen till rutan */ const field = modal.open && document.querySelector('#modal input[name=q]'); if (field) { field.focus(); const tip = document.querySelector('#modal p.muted'); if (tip) tip.textContent = tip.textContent.replace('Släpp, så kommer tangentbordet. ', ''); return; } openAsk(); };
    document.addEventListener('touchend', release, { capture: true, passive: false });
    document.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') release(e); }, true);
    for (const type of ['touchcancel', 'pointercancel']) document.addEventListener(type, () => { armedAsk = false; }, true);
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => { if (Date.now() < noSelectUntil) setTimeout(() => getSelection()?.removeAllRanges(), 0); }, true);
    document.addEventListener('click', e => { if (longPressed && e.target.closest(HOLD)) { longPressed = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.brand-btn, [data-act=listen]')) globalThis.speechSynthesis?.cancel(); }, true);
    /* A change the assistant suggests opens the usual dialog, filled in where it could tell what you meant. */
    function runAssistant(x) { try {
        if (x.act === 'new-job') return newJob();
        const j = getJob(x.id), pre = { assignee: x.assignee || '', date: x.date || '' };
        if (x.act === 'paid') paidDialog(j);
        else if (x.act === 'add-task') addTask(j, '', pre);
        else if (x.act === 'assign') assign(j, getTask(j, x.tid), pre);
    } catch (e) { toast(e.message, true); } }
    const options = (rows, value) => rows.map(([v, n]) => `<option value="${attr(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(n)}</option>`).join('');
    const field = (label, control, full = false, help = '') => {
        const tail = `${control}${help ? `<span class="help">${esc(help)}</span>` : ''}`;
        /* A row of choices is a group, not one control, so it gets a group with the label as its name. */
        return control.startsWith('<div class="chip-row choice')
            ? `<div class="field ${full ? 'full' : ''}" role="radiogroup" aria-label="${attr(label)}"${control.includes(' required') ? ' aria-required="true"' : ''}><span aria-hidden="true">${esc(label)}</span>${tail}</div>`
            : `<label class="field ${full ? 'full' : ''}">${esc(label)}${tail}</label>`;
    };
    const input = (key, value = '', type = 'text', extra = '') => `<input name="${attr(key)}" type="${type}" value="${attr(value)}" ${extra}>`;
    const textArea = (key, value = '', extra = '') => `<textarea name="${attr(key)}" ${extra}>${esc(value)}</textarea>`;
    /* One rule for every choice in the app: few and short choices are shown as buttons, the same chips as "Hur fick du svaret?",
       so one tap is enough. Many or long choices stay a list. A "Välj ..." row is only a prompt and is not a button.
       data-list keeps a list where the choices change with another field, so the field does not change shape under the finger. */
    const CHOICE = { count: 7, total: 60, each: 16 };
    /* Names that become choices (people and resources) are kept short enough to be buttons. */
    const NAME_HELP = `Högst ${CHOICE.each} tecken, så att namnet får plats på knapparna.`;
    const shortName = (key, value = '') => input(key, value, 'text', `required maxlength="${CHOICE.each}"`);
    /* The owner's name: first and last name on one line. Only the first name is shown in the app. */
    const OWNER_HELP = 'Skriv för- och efternamn. I appen visas bara förnamnet.';
    const ownerName = (key, value = '') => input(key, value, 'text', `required maxlength="${D.FULL_NAME_MAX}" autocomplete="name"`);
    const nameFits = v => D.ensure(v.length <= CHOICE.each, `Namnet får vara högst ${CHOICE.each} tecken. Korta det, till exempel med en initial.`);
    const prompt = ([v, n]) => v === '' && /^Välj/.test(n);
    const asChips = rows => { const real = rows.filter(r => !prompt(r)), len = real.map(([, n]) => String(n).length); return real.length > 1 && real.length <= CHOICE.count && len.reduce((a, b) => a + b, 0) <= CHOICE.total && Math.max(...len) <= CHOICE.each; };
    const chips = (key, rows, value, extra) => {
        const real = rows.filter(r => !prompt(r)), req = /\brequired\b/.test(extra) ? ' required' : '';
        /* Like a list, an unknown value falls back to the first choice, unless there is a prompt. */
        const on = real.some(([v]) => String(v) === String(value)) ? String(value) : rows.some(prompt) ? null : String(real[0][0]);
        return `<div class="chip-row choice" data-choice="${attr(key)}">${real.map(([v, n]) => `<label class="chip-choice"><input type="radio" name="${attr(key)}" value="${attr(v)}"${String(v) === on ? ' checked' : ''}${req}><span>${esc(n)}</span></label>`).join('')}</div>`;
    };
    const select = (key, rows, value, extra = '') => asChips(rows) && !/data-list/.test(extra) ? chips(key, rows, value, extra) : `<select name="${key}" ${extra}>${options(rows, value)}</select>`;
    /* With nothing chosen, the form still sends the field empty, just as a list with "Välj ..." does. */
    document.addEventListener('formdata', e => { for (const g of e.target.querySelectorAll('[data-choice]')) if (!e.formData.has(g.dataset.choice)) e.formData.set(g.dataset.choice, ''); }, true);
    /* Swap the choices of one field, for example when the area changes. */
    const refill = (form, key, rows) => {
        const old = form.querySelector(`[data-choice="${key}"]`) || form.querySelector(`select[name="${key}"]`);
        if (!old) return;
        const req = old.matches('select[required]') || !!old.querySelector('input[required]'), html = select(key, rows, '', [req ? 'required' : '', old.hasAttribute('data-list') ? 'data-list' : ''].join(' ').trim());
        const group = old.closest('[role="radiogroup"]'), label = group ? group.getAttribute('aria-label') : old.closest('label.field')?.firstChild?.textContent || '';
        const holder = group || old.closest('label.field');
        if (holder) holder.outerHTML = field(label, html, holder.classList.contains('full'));
        else old.outerHTML = html;
    };
    const fields = arr => `<div class="form-grid">${arr.join('')}</div>`;
    const members = () => w().members.map(m => [m.id, m.name]);
    const areas = () => ['core', ...w().modules.filter(x => x !== 'insurance')].map(id => [id, areaName(id)]);
    const files = () => '<input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/gif" capture="environment">';
    const check = (key, value, label, checked = false) => `<label class="checkbox-line"><input type="checkbox" name="${attr(key)}" value="${attr(value)}" ${checked ? 'checked' : ''}>${esc(label)}</label>`;
    const formValue = (fd, k) => String(fd.get(k) || '').trim();
    let modalLocked = false;
    function showModal(title, body, handler, submit = 'Spara', opts = {}) {
        modalHandler = handler;
        modalLocked = !!opts.locked;
        modal.classList.toggle('msg-dialog', !!opts.message);
        modal.classList.toggle('alarm-dialog', !!opts.alarm);
        if (!opts.cls)
            answerContext = null;
        document.querySelector('#modal-content').innerHTML = `<div class="dialog-head"><h2 id="modal-title">${opts.head || esc(title)}</h2>${opts.locked ? '' : `<button type="button" class="iconbtn" data-act="close-modal" aria-label="Stäng">${ic('close')}</button>`}</div><form id="dialog-form" class="dialog-body ${opts.cls || ''}">${body}<div class="form-error" role="alert"></div>${opts.foot || `<div class="dialog-foot">${btn('Avbryt', 'close-modal', { class: 'ghost' })}${handler ? `<button type="submit" class="btn ${opts.danger ? 'danger-solid' : 'primary'}">${esc(submit)}</button>` : ''}</div>`}</form>`;
        if (!modal.open) {
            modalOpener = focusMark();
            modal.showModal();
            pushModalEntry();
        }
    }
    function closeModal() { if (modal.open)
        modal.close(); modalHandler = null; }
    function formCommit(fn, msg = 'Sparat') { commit(fn); render(); savedToast(msg); }
    function localActor(a, extra) { if (!extra)
        return a; D.ensure(a.role === 'admin' && split && w().members.some(m => m.id === extra && m.role === 'employee'), 'Ogiltig demoroll.'); return { role: 'employee', id: extra }; }
    function requireJobAccess(cw, a, j) { D.ensure(!D.closed(j), 'Jobbet är avslutat.'); D.ensure(D.admin(cw, a) || (a.role === 'employee' && D.member(cw, a.id)?.role === 'employee' && j.tasks.some(t => t.assignee === a.id)), 'Jobbet är inte tilldelat dig.'); }
    async function photoMutation(fd, fn, msg = 'Sparat') { const f = fd.get('photo'), wid = w().id; let p = null; if (f && f.size) {
        p = { id: D.uid(), name: f.name };
        await S.put(wid, p.id, f);
    } try {
        D.ensure(w().id === wid, 'Arbetsplatsen har ändrats.');
        formCommit((cw, a, cs) => fn(cw, a, cs, p), msg);
    }
    catch (e) {
        if (p)
            await S.remove(wid, p.id).catch(() => { });
        throw e;
    } }
    function newJob() { showModal('Registrera nytt jobb', `<p class="muted small" style="margin-bottom:13px">Börja med registreringsnummer och en kort beskrivning. Resten kan fyllas i senare.</p>${fields([field('Registreringsnummer', input('reg', '', 'text', 'required maxlength="24" autofocus')), field('Bilmodell (valfritt)', input('car')), colorPicker(), field('Vad ska göras?', textArea('description', '', 'required maxlength="1000"'), true), field('Lämnas ut', input('due', D.day(3), 'date', 'required')), field('Kund (valfritt)', input('customer')), field('Kundens mobilnummer (valfritt)', input('contact', '', 'tel', 'inputmode="tel" autocomplete="off"')), field('Foto (valfritt)', files(), true)])}${check('sendLink', 'yes', 'Skicka statuslänk till kunden', true)}`, async (fd) => { let id; await photoMutation(fd, (cw, a, cs, p) => { const j = D.createJob(cw, a, Object.fromEntries(fd)); id = j.id; if (p)
        j.photos.push(p); }, 'Jobbet är registrerat som utkast.'); openJob(id); if (fd.get('sendLink') === 'yes')
        setTimeout(() => smsDialog(id)); }, 'Skapa jobb'); }
    function editJob(j) { showModal('Redigera jobbet', fields([field('Registreringsnummer', input('reg', j.reg, 'text', 'required')), field('Bilmodell', input('car', j.car, 'text', 'required')), colorPicker(j.carColor), field('Kund', input('customer', j.customer)), field('Kontakt', input('contact', j.contact)), field('Beskrivning', textArea('description', j.description, 'required'), true), field('Ansvarig', select('ownerId', members(), j.ownerId)), field('Lämnas ut', input('due', j.due, 'date', 'required'))]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id); D.ensure(!D.closed(x), 'Jobbet är avslutat.'); D.ensure(formValue(fd, 'reg') && formValue(fd, 'description'), 'Ange regnummer och beskrivning.'); const old = x.due, before = { reg: x.reg, car: x.car, description: x.description }; for (const k of ['reg', 'car', 'customer', 'contact', 'description', 'ownerId', 'due'])
        x[k] = formValue(fd, k); x.reg = x.reg.toUpperCase(); x.carColor = D.carColor(fd.get('carColor')); D.ensure(D.member(cw, x.ownerId), 'Ogiltig ansvarig.'); D.note(cw, x, a, 'Jobbet uppdaterat' + (old !== x.due ? ' · utlämning ' + old + ' → ' + x.due : '')); const changes = [before.reg !== x.reg || before.car !== x.car ? `Bilen är nu ${x.car} ${x.reg}` : '', before.description !== x.description ? `Ny beskrivning: ${x.description}` : '', old !== x.due ? `Lämnas ut ${D.relDay(x.due)} i stället för ${D.relDay(old)}` : ''].filter(Boolean); if (changes.length)
        D.jobChanged(cw, a, x, changes.join('. ') + '.'); })); }
    function addTask(j, sid, pre = {}) { const supp = j.supplements.find(s => s.id === sid), area = areas().find(([id]) => id !== 'core')?.[0] || 'core'; showModal(supp ? 'Bedöm tilläggsskada' : 'Lägg till arbetsmoment', `<p class="small muted" style="margin-bottom:12px">${supp ? 'Tillägget får egna klartecken och startas inte automatiskt.' : 'Nytt arbete kräver egna dokumenterade klartecken.'}</p>${fields([field('Arbetsområde', select('area', areas(), area)), field('Använd momentmall', select('template', [['', 'Välj mall (valfritt)'], ...(w().templates[area] || D.MODULES[area].templates).map(x => [x, x])], '', 'data-list')), field('Omfattning / arbetsmoment', input('name', supp ? 'Tillägg: ' + supp.text : '', 'text', 'required maxlength="180"'), true), field('Typ', select('kind', [['repair', 'Reparation / service'], ['prep', 'Separat beställd bedömning']], 'repair')), field('Betalare', select('payer', [['private', 'Kund'], ...(j.case && w().modules.includes('insurance') ? [['insurance', 'Försäkringsbolag']] : [])], j.case ? 'insurance' : 'private')), field('Ansvarig', select('assignee', members(), pre.assignee || j.tasks.at(-1)?.assignee || j.ownerId)), field('Resurs', select('resource', [['', 'Ingen resurs'], ...w().resources.filter(r => r.area === area).map(r => [r.id, r.name])], '')), field('Dag', input('date', pre.date || D.day(), 'date', 'required')), field('Starttid', input('time', '08:00', 'time', 'required')), field('Beräknade minuter', input('minutes', 60, 'number', 'min="1" max="720" required')), field('Inväntar moment', select('dependency', [['', 'Inget'], ...j.tasks.map(t => [t.id, t.name])], ''))])}<div class="notice info">${ic('lock', 'sm')} Förberedande bedömning ska vara ett verkligt separat uppdrag med egen beställnings- och prisgrund.</div>`, fd => formCommit((cw, a) => { const data = Object.fromEntries(fd); data.deps = data.dependency ? [data.dependency] : []; if (sid)
        D.convertSupplement(cw, a, j.id, sid, data);
    else
        D.addTask(cw, a, j.id, data); }, 'Moment skapat – inväntar klartecken.')); }
    /* V3 Registrera svar (bild 2): one question about what is missing, nothing preselected, the outcome shown before saving. */
    let answerContext = null;
    function quickAnswer(j, tid = '', type = '') {
        const list = D.concerns(w(), j).filter(x => x.answer);
        const item = list.find(x => x.tid === tid && (!type || x.type === type)) || list.find(x => tid && x.answer.parts.some(p => p.tid === tid)) || (!tid ? list[0] : null);
        if (!item)
            return decision(j, tid);
        const a = item.answer, today = D.day(), insurer = item.answerer ? item.answerer === 'insurance' : D.waitInfo(w(), j, getTask(j, item.tid))?.answerer === 'insurance';
        answerContext = { jobId: j.id, answer: a };
        const choice = (value, label) => `<label class="answer-choice"><input type="radio" name="decision" value="${value}" required><span>${esc(label)}</span></label>`;
        const channel = c => `<label class="chip-choice"><input type="radio" name="channel" value="${c}" required><span>${c}</span></label>`;
        const body = `<fieldset class="answer-question"><legend><span class="answer-title">${esc(a.question)}</span></legend><div class="answer-choices">${choice('yes', 'Ja')}${choice('pending', 'Inte än')}${choice('no', `Nej, ${a.by} avböjer`)}</div></fieldset>
            <fieldset class="answer-how"><legend>Hur fick du svaret?</legend><div class="chip-row">${['Telefon', 'Mejl', 'Sms', 'På plats'].map(channel).join('')}</div></fieldset>
            ${a.payment ? `<div class="answer-terms" hidden>${field('Vem betalar och vilka villkor gäller?', textArea('terms', '', 'maxlength="500"'), true, 'Måste fyllas i när svaret är ja.')}${insurer && j.case ? field('Beviljat belopp i kronor (valfritt)', input('granted', '', 'number', 'min="0" inputmode="numeric"'), true) : ''}</div>` : ''}
            <div class="answer-extra"><div class="answer-line"><span>Svaret kom <strong class="answer-date-text">idag</strong></span><button type="button" class="linkbtn" data-reveal="answer-date" aria-label="Ändra datum för svaret">Ändra</button></div><div class="answer-date" hidden>${field('Datum för svaret', input('date', today, 'date', `required max="${today}"`))}</div>
            <div class="answer-line"><span>Anteckning (valfritt)</span><button type="button" class="linkbtn" data-reveal="answer-note" aria-label="Lägg till anteckning">Lägg till</button></div><div class="answer-note" hidden>${field('Anteckning', textArea('note', '', 'maxlength="500"'), true)}</div></div>
            <div class="answer-preview" aria-live="polite"></div>`;
        const foot = `<div class="answer-foot"><button type="submit" class="btn primary">Spara svar</button>${btn('Registrera ett annat besked', 'decision', { id: j.id, tid: item.tid, class: 'linkbtn' })}</div>`;
        showModal('', body, fd => formCommit((cw, actorNow) => D.applyAnswer(cw, actorNow, j.id, a, { decision: formValue(fd, 'decision'), channel: formValue(fd, 'channel'), date: formValue(fd, 'date'), note: formValue(fd, 'note'), terms: formValue(fd, 'terms'), granted: formValue(fd, 'granted') }), 'Svaret är sparat.'), 'Spara svar', { head: vehicle(j), cls: 'quick-answer', foot });
    }
    const PREVIEW_ICON = { ready: 'check', waiting: 'clock', stopped: 'stop', neutral: 'clock' };
    function updateAnswer(form) {
        if (!answerContext || !form.classList.contains('quick-answer'))
            return;
        const data = { decision: form.elements.decision.value, terms: form.elements.terms?.value || '', granted: form.elements.granted?.value || '' };
        const terms = form.querySelector('.answer-terms');
        if (terms)
            terms.hidden = data.decision !== 'yes';
        const date = form.elements.date.value;
        form.querySelector('.answer-date-text').textContent = date === D.day() ? 'idag' : date ? D.relDay(date) : 'okänt datum';
        let out = null;
        try {
            out = D.answerOutcome(w(), answerContext.jobId, answerContext.answer, data);
        }
        catch {
            out = null;
        }
        form.querySelector('.answer-preview').innerHTML = out ? `<div class="preview preview-${out.tone}">${ic(PREVIEW_ICON[out.tone])}<span>${esc(out.text)}</span></div>` : '';
    }
    function decision(j, tid = '') { const ts = activeTasks(j); if (!ts.length)
        throw Error('Det finns inga öppna moment.'); const selected = ts.find(t => t.id === tid); showModal('Registrera ett annat besked', `<p class="why" style="margin-bottom:12px">${esc(j.car)}, ${esc(j.reg)}. Registrera bara svar som faktiskt har kommit. Välj flera delar bara om samma svar gäller dem.</p><div class="field" style="margin-bottom:12px">Vilka moment gäller svaret?<div class="checkbox-list">${ts.map(t => check('tasks', t.id, `${t.name}, ${t.payer === 'insurance' ? 'försäkringen betalar' : 'kunden betalar'}`, tid ? t.id === tid : ts.length === 1)).join('')}</div></div><div class="field" style="margin-bottom:12px">Vad gäller svaret?<div class="checkbox-list">${['action', 'payment', 'order'].filter(k => !selected || D.necessary(selected).includes(k)).map(k => check('keys', k, ({ action: 'Får göras, arbetet är godkänt', payment: 'Betalning och pris', order: 'Beställning' })[k])).join('')}</div></div>${fields([field('Svar', select('decision', [['', 'Välj svar'], ['yes', 'Ja'], ['pending', 'Inte än, eller ja med villkor'], ['no', 'Nej'], ['withdrawn', 'Tog tillbaka ett tidigare ja']], '', 'required')), field('Datum för svaret', input('date', D.day(), 'date', `required max="${D.day()}"`)), field('Vem svarade?', input('source', '', 'text', 'required')), field('Hur kom svaret?', input('ref', '', 'text', 'required'), false, 'Till exempel telefon, mejl eller kalkyl.'), field('Vem betalar och vilka villkor gäller?', textArea('terms', ''), true, 'Måste fyllas i när betalning eller pris bekräftas.'), ...(j.case ? [field('Totalt beviljat belopp i kronor (valfritt)', input('granted', '', 'number', 'min="0"'), false, 'Lämna tomt om beloppet inte har ändrats.')] : []), field('Nästa uppföljning', input('followup', D.day(1), 'date', 'required'))])}<p class="why" style="margin-top:12px">Svaret gäller momentet som det ser ut nu. Ändras omfattningen behövs ett nytt svar.</p>`, fd => formCommit((cw, a) => { D.ensure(fd.get('decision'), 'Välj ett svar.'); D.recordDecision(cw, a, j.id, fd.getAll('tasks'), { ...Object.fromEntries(fd), keys: fd.getAll('keys') }); }, 'Svaret är sparat.'), 'Spara svar'); }
    /* K5: the car first, the length as choices, and when it is done. K2: a clash is shown before saving, and the button then says Spara ändå. */
    const DURATIONS = [[30, '30 min'], [60, '1 h'], [90, '1,5 h'], [120, '2 h'], [180, '3 h'], [240, '4 h'], [480, '8 h']];
    const durationText = m => DURATIONS.find(([v]) => v === m)?.[1] || (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
    function assign(j, t, pre = {}) {
        const mins = Number(t.minutes) || 60, opts = DURATIONS.some(([v]) => v === mins) ? DURATIONS : [...DURATIONS, [mins, durationText(mins)]].sort((a, b) => a[0] - b[0]);
        showModal('Planera moment', `<p class="small muted" style="margin-bottom:13px">${esc(j.car)} · ${esc(j.reg)} · ${esc(t.name)}</p>${fields([field('Ansvarig', select('assignee', members(), pre.assignee || t.assignee)), field('Dag', input('date', pre.date || t.date, 'date', 'required')), field('Starttid', input('time', pre.time || t.time, 'time', 'required')), field('Hur länge?', select('minutes', opts.map(([v, l]) => [String(v), l]), String(mins)), true), field('Resurs', select('resource', [['', 'Ingen resurs'], ...w().resources.filter(r => r.area === t.area).map(r => [r.id, r.name])], t.resource), true)])}<p class="plan-ends small muted"></p><div class="notice clash-note" role="status" hidden>${ic('warning', 'sm')}<span></span></div>`, fd => formCommit((cw, a) => D.assign(cw, a, j.id, t.id, Object.fromEntries(fd)), 'Planeringen uppdaterad.'));
        const form = document.querySelector('#dialog-form');
        const check = () => { const fd = new FormData(form), cand = { id: t.id, date: fd.get('date'), time: fd.get('time') || '08:00', minutes: Number(fd.get('minutes')) || 0, assignee: fd.get('assignee'), resource: fd.get('resource') || '' };
            const [h, m] = cand.time.split(':').map(Number), end = h * 60 + m + cand.minutes;
            form.querySelector('.plan-ends').textContent = Number.isFinite(end) ? `Klart kl ${clock(end % 1440)}.` : '';
            const list = D.conflicts(w(), j, cand), note = form.querySelector('.clash-note'), ok = form.querySelector('button[type=submit]');
            note.hidden = !list.length; note.querySelector('span').textContent = list.length ? `${D.clashText(list)} Välj en annan tid, person eller resurs, eller spara ändå.` : '';
            if (ok) ok.textContent = list.length ? 'Spara ändå' : 'Spara'; };
        form.addEventListener('input', check); form.addEventListener('change', check); check();
    }
    function caseDialog(j) { const c = j.case || { company: '', handler: '', contact: '', number: '', date: D.day(), lastContact: D.day(), followup: D.day(1), status: 'Ej inskickat', requested: 0, granted: 0, deductible: 0, calc: '', notes: '' }; showModal('Försäkringsärende', fields([field('Försäkringsbolag', input('company', c.company, 'text', 'required')), field('Skadenummer / CAB-referens', input('number', c.number, 'text', 'required')), field('Handläggare', input('handler', c.handler)), field('Kontaktväg', input('contact', c.contact)), field('Skadedatum', input('date', c.date, 'date', 'required')), field('Kalkylreferens och version', input('calc', c.calc)), field('Begärt belopp (kr)', input('requested', c.requested, 'number', 'min="0" required')), field('Beviljat belopp (kr)', input('granted', c.granted, 'number', 'min="0" required')), field('Självrisk (kr)', input('deductible', c.deductible, 'number', 'min="0" required')), field('Kommunikationsstatus (inte klartecken)', select('status', [...new Set([c.status, 'Ej inskickat', 'Inskickat – inväntar besked', 'Komplettering begärd'])].map(s => [s, s]), c.status)), field('Senast kontakt', input('lastContact', c.lastContact, 'date', 'required')), field('Nästa uppföljning', input('followup', c.followup, 'date', 'required')), field('Villkor / anteckning', textArea('notes', c.notes), true)]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id); D.ensure(!D.closed(x) && cw.modules.includes('insurance'), 'Ärendet kan inte ändras.'); const next = Object.fromEntries(fd); for (const k of ['requested', 'granted', 'deductible'])
        next[k] = Number(next[k]); D.ensure(next.company.trim() && next.number.trim(), 'Ange försäkringsbolag och skadenummer.'); if (x.case && ['company', 'number', 'calc', 'deductible'].some(k => String(next[k]) !== String(x.case[k]))) {
        for (const t of x.tasks.filter(t => t.payer === 'insurance' && !D.finished(t))) {
            t.version++;
            if (t.status === 'running') {
                t.status = 'paused';
                t.problem = 'Ärendeunderlag ändrat – bedöm säker återstart.';
            }
        }
        D.note(cw, x, a, 'Ärendeunderlag ändrat. Tidigare besked för öppna försäkringsmoment behöver omprövas.');
    } x.case = next; D.note(cw, x, a, 'Försäkringsärendet uppdaterat. Registrera klartecken separat.'); })); }
    function followup(j, kind) { const ins = kind === 'insurance' && j.case; showModal('Flytta uppföljning', fields([field('Nästa uppföljning', input('date', ins ? j.case.followup : j.followup, 'date', 'required')), field('Orsak', textArea('reason', '', 'required'), true)]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id); D.ensure(!D.closed(x) && formValue(fd, 'reason'), 'Ange orsak.'); const target = ins ? x.case : x, old = target.followup; target.followup = formValue(fd, 'date'); D.note(cw, x, a, 'Uppföljning ' + old + ' → ' + target.followup + ' · ' + formValue(fd, 'reason')); }, 'Uppföljningen är flyttad. Startspärren är oförändrad.')); }
    function contact(j, kind) { const ins = kind === 'insurance', label = ins ? 'Försäkringskontakt' : kind === 'customer' ? 'Kundkontakt' : 'Anteckning'; showModal(label, fields([field('Datum', input('date', D.day(), 'date', `required max="${D.day()}"`)), field('Kanal', select('channel', [['Telefon', 'Telefon'], ['Mejl', 'Mejl'], ['På plats', 'På plats'], ['Anteckning', 'Anteckning']], kind === 'note' ? 'Anteckning' : 'Telefon')), field('Vad kom ni fram till?', textArea('text', '', 'required'), true), field('Nästa uppföljning', input('followup', D.day(1), 'date', 'required'))]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id); D.ensure(!D.closed(x) && formValue(fd, 'text'), 'Ange anteckning.'); D.note(cw, x, a, `${label} · ${formValue(fd, 'date')} · ${formValue(fd, 'channel')}: ${formValue(fd, 'text')}`); if (ins && x.case) {
        x.case.lastContact = formValue(fd, 'date');
        x.case.followup = formValue(fd, 'followup');
    }
    else
        x.followup = formValue(fd, 'followup'); }, 'Kontakt loggad. Klartecken ändras inte.')); }
    function reportDialog(j, tid, extra) { const a = localActor(actor(), extra); requireJobAccess(w(), a, j); const eligible = j.tasks.filter(t => !D.finished(t) && (D.admin(w(), a) || t.assignee === a.id)), worker = role === 'employee' || !!extra, mine = eligible.find(t => t.id === tid);
        /* K13: plain words for the employee, the car first, and two big choices for the task in hand. */
        const intro = worker ? `${esc(j.car)}, ${esc(j.reg)}. ${esc(D.owner(w()).name)} får det du skriver och bilden direkt.` : `${esc(j.car)} · ${esc(j.reg)}. Det blir ett tillägg som kunden eller försäkringen måste säga ja till.`;
        const pause = worker && mine ? `<fieldset class="big-choices"><legend>Vad gör du nu?</legend><label class="big-choice"><input type="radio" name="pauseId" value="${attr(mine.id)}" checked><span>Pausa ${esc(mine.name.charAt(0).toLowerCase() + mine.name.slice(1))}</span></label><label class="big-choice"><input type="radio" name="pauseId" value=""><span>Fortsätt jobba</span></label></fieldset>` : field('Pausa berört moment?', select('pauseId', [['', 'Nej, inget moment behöver pausas'], ...eligible.map(t => [t.id, t.name])], tid || ''), true);
        showModal('Ny skada? Stoppa och fota', `<p class="small muted" style="margin-bottom:12px">${intro}</p>${fields([field('Vad har du upptäckt?', textArea('text', '', 'required maxlength="1000"'), true), field('Foto på skadan (valfritt)', files(), true)])}${pause}`, fd => photoMutation(fd, (cw, base, cs, p) => { const a = localActor(base, extra); const x = D.scopedJob(cw, j.id); D.report(cw, a, j.id, { text: formValue(fd, 'text'), pauseId: formValue(fd, 'pauseId'), photoId: p?.id }); if (p)
        x.photos.push(p); }, worker ? `Skickat till ${D.owner(w()).name}.${formValue(fd, 'pauseId') ? ' Jobbet är pausat.' : ''}` : 'Tillägget är registrerat. Det väntar på ja från kunden eller försäkringen.'), worker ? 'Skicka' : 'Rapportera', worker ? { cls: 'worker-form' } : {}); }
    const SHOW_ROWS = [['', 'Nej'], ['before', 'Före'], ['after', 'Efter']];
    function photoShowDialog(j, pid) {
        const p = j.photos.find(x => x.id === pid);
        D.ensure(p, 'Fotot finns inte på jobbet.');
        showModal('Visa för kunden', `<p class="small muted" style="margin-bottom:12px">${esc(j.reg)} · ${esc(p.name)}</p>${fields([field('Visa på kundens sida', chips('show', SHOW_ROWS, p.show || ''), true)])}<p class="why">Före- och efterbilder syns på kundens statussida. Välj bilder som visar bilen, inte personer eller andra bilar.</p>`, fd => formCommit((cw, a) => D.showPhoto(cw, a, j.id, pid, formValue(fd, 'show')), formValue(fd, 'show') ? 'Kunden ser fotot.' : 'Kunden ser inte fotot.'));
    }
    function photoDialog(j, extra) { showModal('Lägg till foto', `<p class="small muted" style="margin-bottom:12px">${esc(j.reg)} · Endast fiktiva demobilder. Max 6 MB.</p>${fields([field('Välj foto', files().replace(' capture="environment"', ' required capture="environment"'), true), ...(role === 'admin' && !extra ? [field('Visa för kunden', chips('show', SHOW_ROWS, ''), true)] : [])])}`, fd => photoMutation(fd, (cw, a, cs, p) => { const x = D.scopedJob(cw, j.id), aa = localActor(a, extra); requireJobAccess(cw, aa, x); D.ensure(p, 'Välj en bild.'); x.photos.push(p); D.note(cw, x, aa, 'Foto tillagt: ' + p.name); if (formValue(fd, 'show')) D.showPhoto(cw, aa, x.id, p.id, formValue(fd, 'show')); }, 'Foto sparat lokalt.')); }
    function priceDialog(j) { const p = j.price; showModal('Prisgrund och fakturaunderlag', `${fields([field('Prisform', select('form', [['approx', 'Ungefärligt'], ['fixed', 'Fast'], ['ceiling', 'Pristak'], ['running', 'Löpande']], p.form)), field('Avtalad prisuppgift (kr)', input('base', p.base, 'number', 'required min="0"')), field('Övermarginal (%)', input('percent', p.percent, 'number', 'required min="0" max="100"')), field('Max övermarginal (kr)', input('cap', p.cap, 'number', 'required min="0"')), field('Prognos (kr)', input('forecast', p.forecast, 'number', 'required min="0"')), field('Arbete (kr)', input('labor', j.labor, 'number', 'required min="0"')), field('Material (kr)', input('material', j.material, 'number', 'required min="0"')), field('Avtalsreferens / villkor', input('terms', p.terms, 'text', 'required')), field('Orsak vid ändrad avtalad prisgrund', textArea('reason'), true)])}<div class="notice info">${ic('warning', 'sm')} Ändrad överenskommen prisgrund kräver nya besked för öppna moment. Prognos och fakturaunderlag i sig ändrar inte klartecken.</div>`, fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id); D.ensure(!D.closed(x), 'Jobbet är avslutat.'); const next = { form: formValue(fd, 'form'), terms: formValue(fd, 'terms') }; for (const k of ['base', 'forecast', 'percent', 'cap'])
        next[k] = Number(fd.get(k)); const changed = ['form', 'base', 'percent', 'cap', 'terms'].some(k => next[k] !== x.price[k]); if (changed) {
        D.ensure(formValue(fd, 'reason'), 'Ange orsak till ändrad prisgrund.');
        for (const t of x.tasks.filter(t => !D.finished(t))) {
            t.version++;
            if (t.status === 'running') {
                t.status = 'paused';
                t.problem = 'Prisgrund ändrad – bedöm säker återstart.';
            }
        }
        D.note(cw, x, a, 'Avtalad prisgrund ändrad: ' + formValue(fd, 'reason') + '. Nya besked krävs för öppna moment.');
    } x.price = next; x.labor = Number(fd.get('labor')); x.material = Number(fd.get('material')); D.note(cw, x, a, 'Prisprognos och fakturaunderlag uppdaterade.'); })); }
    /* Reminders. A time is optional: with one, the reminder pops up over the screen once the time has passed and the app is open. */
    /* The time uses the phone's own time picker, which is easier to hit right in the workshop than small wheels in the page. Empty means no time. */
    const timePick = (value = '', allowNone = true, label = allowNone ? 'Klockslag (valfritt)' : 'Klockslag') => field(label, input('time', value, 'time', allowNone ? '' : 'required'));
    modal.addEventListener('click', e => {
        const preset = e.target.closest('[data-preset]');
        if (!preset) return;
        e.preventDefault();
        const p = JSON.parse(preset.dataset.preset), form = preset.closest('form');
        form.querySelector('[name=text]').value = p.text;
        form.querySelector('[name=date]').value = p.date;
        form.querySelector('[name=time]').value = p.time;
        form.querySelectorAll('[data-preset]').forEach(b => b.setAttribute('aria-pressed', String(b === preset)));
        syncDay(form);
        syncTimeNote(form);
    });
    /* G9: the day as Idag, Imorgon or Välj dag, the same kind of buttons as Vem. The calendar only when it is needed. */
    const dayPick = (value = D.day()) => {
        const pick = value === D.day() ? 'today' : value === D.day(1) ? 'tomorrow' : 'other';
        return `<div class="field full day-field" role="radiogroup" aria-label="Dag"><span aria-hidden="true">Dag</span><div class="chip-row choice" data-choice="dayPick">${[['today', 'Idag'], ['tomorrow', 'Imorgon'], ['other', 'Välj dag']].map(([v, n]) => `<label class="chip-choice"><input type="radio" name="dayPick" value="${v}"${v === pick ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div><input type="date" name="date" value="${attr(value)}" required aria-label="Välj dag"${pick === 'other' ? '' : ' hidden'}></div>`;
    };
    function syncDay(form) {
        const date = form.querySelector('.day-field [name=date]');
        if (!date)
            return;
        const pick = date.value === D.day() ? 'today' : date.value === D.day(1) ? 'tomorrow' : 'other';
        form.querySelector(`[name=dayPick][value=${pick}]`).checked = true;
        date.hidden = pick !== 'other';
    }
    /* G10: the note about the alarm only when a time is chosen, with that time in it. */
    function syncTimeNote(form) {
        const note = form.querySelector('.time-note'), time = form.querySelector('[name=time]')?.value;
        if (!note)
            return;
        note.hidden = !time;
        if (time)
            note.textContent = `Kl ${time} kommer påminnelsen upp över skärmen, om appen är öppen. Appen kan inte larma när den är stängd.`;
    }
    modal.addEventListener('change', e => {
        const form = e.target.closest('.reminder-new');
        if (!form)
            return;
        if (e.target.name === 'dayPick') {
            const date = form.querySelector('.day-field [name=date]');
            if (e.target.value !== 'other')
                date.value = e.target.value === 'today' ? D.day() : D.day(1);
            date.hidden = e.target.value !== 'other';
            if (e.target.value === 'other') {
                date.focus();
                try { date.showPicker?.(); } catch { /* some browsers only open it on a direct tap */ }
            }
        }
        if (e.target.name === 'time')
            syncTimeNote(form);
    });
    modal.addEventListener('input', e => { if (e.target.name === 'time' && e.target.closest('.reminder-new')) syncTimeNote(e.target.closest('form')); });
    /* Ready-made reminders for the chosen car, or general ones without a car. */
    const presetRow = jid => `<div class="chip-row preset-row">${D.reminderPresets(w(), w().jobs.find(j => j.id === jid)).map(p => `<button type="button" class="pick-chip" aria-pressed="false" data-preset="${attr(JSON.stringify(p))}">${esc(p.label)}</button>`).join('')}</div>`;
    modal.addEventListener('change', e => { if (e.target.name === 'jobId' && e.target.closest('.reminder-new')) { const row = modal.querySelector('.preset-row'); if (row) row.outerHTML = presetRow(e.target.value); } });
    const remindJobs = keep => w().jobs.filter(j => j.id === keep || (j.stage !== 'closed' && !j.paid));
    /* G7: a list, not 13 buttons. From a car the car is shown on its own line, with Ändra to pick another. */
    function reminderCar(jid = '') {
        const pick = select('jobId', [['', 'Ingen bil'], ...remindJobs(jid).map(j => [j.id, j.reg + ' · ' + j.car])], jid, 'data-list');
        const j = jid && w().jobs.find(x => x.id === jid);
        if (!j)
            return field('Gäller bil (valfritt)', pick, true);
        return `<div class="field full car-field"><span id="car-label">Gäller bil</span><div class="car-fixed"><strong>${esc(j.reg)} · ${esc(j.car)}</strong><button type="button" class="text-link" data-act="reminder-car">Ändra</button></div><div class="car-pick" hidden>${pick.replace('<select ', '<select aria-labelledby="car-label" ')}</div></div>`;
    }
    function reminderDialog(text = '', fromAssistant = false, pre = {}) {
        reminderCtx = { fromAssistant };
        const fixedCar = pre.jobId && w().jobs.some(j => j.id === pre.jobId);
        showModal('Ny påminnelse', fields([fixedCar ? reminderCar(pre.jobId) : '', `<div class="field full" role="group" aria-label="Snabbval"><span class="preset-head"><span aria-hidden="true">Snabbval</span><button type="button" class="text-link" data-act="presets-edit">Ändra snabbval</button></span>${presetRow(pre.jobId || '')}</div>`, field('Vad vill du bli påmind om?', textArea('text', text, 'required maxlength="300"'), true), dayPick(pre.date || D.day()), timePick(pre.time || ''), `<p class="why full time-note"${pre.time ? '' : ' hidden'}>${pre.time ? `Kl ${esc(pre.time)} kommer påminnelsen upp över skärmen, om appen är öppen. Appen kan inte larma när den är stängd.` : ''}</p>`, field('Vem', select('assignee', members(), leadId())), fixedCar ? '' : reminderCar()]), fd => {
            formCommit((cw, a) => D.saveReminder(cw, a, Object.fromEntries(fd)), 'Påminnelsen är sparad.');
            if (fromAssistant) {
                chatSuggestion = null;
                chat.push({ role: 'assistant', text: 'Påminnelsen är sparad. Du hittar den under Mer → Påminnelser.' });
                render();
            }
        }, 'Spara påminnelse', { cls: 'reminder-new' });
    }
    /* Snabbval: the workshop chooses which ready-made reminders it wants. From Ny påminnelse, Klar goes back there with what was filled in. */
    let reminderCtx = { fromAssistant: false }, presetsBack = null;
    function presetsDialog(back = presetsBack) {
        presetsBack = back;
        const list = D.presetList(w()), row = p => `<div class="preset-item"><span class="line-main"><strong>${esc(p.label)}</strong><span class="why">${esc(p.when)}${p.own ? ' · Eget' : ''}</span></span>${p.hidden ? btn('Visa igen', 'preset-restore', { id: p.key, class: 'smallbtn' }) : btn('Ta bort', 'preset-remove', { id: p.key, class: 'smallbtn' })}</div>`;
        const group = (title, items) => items.length ? `<section class="preset-group"><h3>${title}</h3>${items.map(row).join('')}</section>` : '';
        const shown = scope => list.filter(p => !p.hidden && p.scope === scope), hidden = list.filter(p => p.hidden);
        const body = `<p class="why">Snabbvalen fyller i texten, dagen och klockslaget åt dig i Ny påminnelse. Ta bort de ni inte behöver och lägg till egna.</p>${group('När en bil är vald', shown('car'))}${group('Utan bil', shown('general'))}${shown('car').length + shown('general').length ? '' : '<p class="why">Inga snabbval kvar.</p>'}${group('Borttagna standardval', hidden)}`;
        const foot = `<div class="dialog-foot">${btn('Klar', 'presets-done', { class: 'ghost' })}${btn('Nytt snabbval', 'preset-new', { class: 'primary', icon: 'plus' })}</div>`;
        showModal('Snabbval', body, null, '', { cls: 'presets-form', foot });
    }
    function presetsDone() {
        const back = presetsBack;
        presetsBack = null;
        if (back)
            back();
        else
            closeModal();
    }
    function presetForm(scope = 'car') {
        const days = Object.entries(D.PRESET_DAYS).map(([k, v]) => [k, v]);
        showModal('Nytt snabbval', fields([field('Vad ska det heta?', input('label', '', 'text', `required maxlength="${D.PRESET_LABEL_MAX}" placeholder="Till exempel Tvätta bilen"`), true), field('Gäller', select('scope', [['car', 'En bil'], ['general', 'Ingen bil']], scope), true), field('Dag', select('days', days, '1'), true), timePick('')]), fd => {
            formCommit((cw, a) => D.savePreset(cw, a, { label: formValue(fd, 'label'), scope: formValue(fd, 'scope'), days: Number(formValue(fd, 'days')), time: formValue(fd, 'time') }), 'Snabbvalet är sparat.');
            setTimeout(() => presetsDialog());
        }, 'Spara snabbval', { cls: 'preset-new-form', foot: `<div class="dialog-foot">${btn('Avbryt', 'presets-list', { class: 'ghost' })}<button type="submit" class="btn primary">Spara snabbval</button></div>` });
    }
    function presetChange(fn, msg) {
        commit(fn);
        render();
        toast(msg);
        presetsDialog();
    }
    const reminderWhen = r => `${D.dayText(r.date)}${r.time ? ' kl ' + r.time : ''}`;
    function reminderAction(id) {
        const r = w().reminders.find(x => x.id === id);
        if (!r)
            throw Error('Påminnelsen saknas.');
        const j = r.jobId && w().jobs.find(x => x.id === r.jobId);
        const head = `<p class="why" style="margin-bottom:12px">${esc(reminderWhen(r))} · ${esc(name(r.assignee))}${j ? ' · ' + esc(j.reg) : ''}</p>`;
        const choices = r.done ? [['open', 'Gör ej klar'], ['delete', 'Ta bort']] : [['done', 'Klar'], ['move', 'Flytta'], ['delete', 'Ta bort']];
        showModal(r.text, `${head}${fields([field('Vad vill du göra?', select('action', choices, choices[0][0]), true), `<div class="full move-fields form-grid">${field('Ny dag', input('date', D.day(1), 'date'))}${timePick(r.time || '')}</div>`])}`, fd => {
            const act = formValue(fd, 'action');
            formCommit((cw, a) => act === 'delete' ? D.deleteReminder(cw, a, id) : act === 'move' ? D.moveReminder(cw, a, id, formValue(fd, 'date'), formValue(fd, 'time')) : D.setReminderDone(cw, a, id, act === 'done'), act === 'delete' ? 'Påminnelsen är borttagen.' : act === 'move' ? 'Påminnelsen är flyttad.' : act === 'done' ? 'Klar.' : 'Påminnelsen är öppen igen.');
        }, 'Spara', { cls: 'reminder-form' });
    }
    function reminderRow(r) {
        const j = r.jobId && w().jobs.find(x => x.id === r.jobId);
        return `<button type="button" class="side-row reminder-row${r.done ? ' done' : ''}" data-act="reminder-action" data-id="${attr(r.id)}">${ic(r.done ? 'check' : r.time ? 'clock' : 'bell')}<span class="line-main"><strong class="todo">${esc(r.text)}</strong><span class="why">${esc([reminderWhen(r), name(r.assignee), j ? j.reg + ' · ' + j.car : ''].filter(Boolean).join(' · '))}</span></span>${ic('chev')}</button>`;
    }
    function remindersView() {
        const g = D.reminderGroups(w()), group = (title, list, cls = '') => list.length ? `<section class="today-group"><h2${cls ? ` class="${cls}"` : ''}>${title} <span class="count">${list.length}</span></h2><div class="panel today-list">${list.map(reminderRow).join('')}</div></section>` : '';
        const open = g.late.length + g.today.length + g.later.length;
        const empty = open ? '' : `<div class="panel panel-pad empty-state"><p>Inga påminnelser just nu.</p><p class="why">Lägg till sådant som är lätt att glömma, till exempel att kolla om en faktura är betald.</p></div>`;
        return `<button type="button" class="back" data-act="back" data-extra="more">${ic('back')} Mer</button><div class="page-head"><div><h1>Påminnelser</h1><p>Med klockslag kommer de upp över skärmen när appen är öppen. Appen kan inte larma när den är stängd.</p></div>${btn('Ny påminnelse', 'new-reminder', { class: 'primary', icon: 'plus' })}</div>${empty}${group('Försenade', g.late, 'late')}${group('Idag', g.today)}${group('Kommande', g.later)}${g.done.length ? foldCard('reminders-done', 'Klara', g.done.length, 'De senaste du har bockat av.', `<div class="today-list">${g.done.map(reminderRow).join('')}</div>`) : ''}<div class="reminders-foot">${btn('Ändra snabbval', 'presets', { class: 'ghost', icon: 'settings' })}</div>`;
    }
    /* The alarm: reminders whose time has passed, gathered in one window over the screen. No sound, the phone does not allow it without a tap. */
    const alarmQuiet = new Map();
    function alarmCheck() {
        if (role !== 'admin' || modal.open || recog || showComponents || onCustomerPage() || document.hidden)
            return false;
        const now = Date.now(), list = D.dueAlarms(w(), leadId()).filter(r => !(alarmQuiet.get(r.id) > now));
        if (!list.length)
            return false;
        alarmDialog(list.map(r => r.id));
        return true;
    }
    function alarmDialog(ids) {
        const list = ids.map(id => w().reminders.find(r => r.id === id)).filter(Boolean);
        const item = r => { const j = r.jobId && w().jobs.find(x => x.id === r.jobId); return `<li><strong>${esc(r.text)}</strong><span class="why">${esc([reminderWhen(r), j ? j.reg + ' · ' + j.car : ''].filter(Boolean).join(' · '))}</span>${list.length > 1 ? btn('Klar', 'alarm-done', { id: r.id, class: 'small-btn' }) : ''}</li>`; };
        const all = ids.join(',');
        const foot = `<div class="dialog-foot alarm-foot"><div class="alarm-snooze"><span class="why">Påminn igen</span>${btn('Om 1 timme', 'alarm-snooze', { id: all, extra: 'hour' })}${btn('Imorgon kl 7', 'alarm-snooze', { id: all, extra: 'morning' })}${btn('Välj dag', 'alarm-snooze', { id: all, extra: 'pick' })}</div>${btn(list.length > 1 ? 'Klar med alla' : 'Klar', 'alarm-done', { id: all, class: 'primary', icon: 'check' })}</div>`;
        showModal(list.length > 1 ? `${list.length} påminnelser` : 'Påminnelse', `<ul class="alarm-list">${list.map(item).join('')}</ul>`, null, '', { foot, alarm: true, locked: true });
        tick();
    }
    function alarmAct(act, idText, extra) {
        const ids = idText.split(',').filter(Boolean);
        if (act === 'alarm-done') {
            const shown = (modal.querySelector('.alarm-foot [data-act=alarm-done]')?.dataset.id || '').split(',');
            formCommit((cw, a) => ids.forEach(id => D.setReminderDone(cw, a, id)), ids.length > 1 ? 'Klara.' : 'Klar.');
            const left = shown.filter(id => id && !ids.includes(id) && w().reminders.some(r => r.id === id && !r.done));
            if (left.length)
                alarmDialog(left);
            else
                closeModal();
            return;
        }
        if (extra === 'pick') {
            const r = w().reminders.find(x => x.id === ids[0]);
            showModal('Påminn igen', fields([field('Dag', input('date', D.day(1), 'date', `required min="${D.day()}"`)), timePick(r?.time || '07:00', false)]), fd => { formCommit((cw, a) => ids.forEach(id => D.moveReminder(cw, a, id, formValue(fd, 'date'), formValue(fd, 'time'))), 'Du blir påmind igen ' + D.dayText(formValue(fd, 'date')).toLowerCase() + ' kl ' + formValue(fd, 'time') + '.'); closeModal(); }, 'Spara', { locked: true });
                return;
        }
        const [date, time] = extra === 'hour' ? D.stamp(60).split('T') : [D.day(1), '07:00'];
        formCommit((cw, a) => ids.forEach(id => D.moveReminder(cw, a, id, date, time)), extra === 'hour' ? 'Du blir påmind igen kl ' + time + '.' : 'Du blir påmind igen imorgon kl 7.');
        closeModal();
    }
    /* Closed without a choice, for example with the back gesture: ask again in a quarter of an hour. */
    modal.addEventListener('close', () => { if (modal.open || !modal.classList.contains('alarm-dialog')) return; modal.classList.remove('alarm-dialog'); const now = Date.now(); for (const r of D.dueAlarms(w(), leadId())) alarmQuiet.set(r.id, now + 15 * 60000); });
    setInterval(() => alarmCheck(), 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(alarmCheck, 400); });
    function settingsDialog(act, id, extra) { const cw = w(); if (act === 'tpl-add') {
        showModal('Ny mall · ' + areaName(id), field('Namn på momentet', input('name', '', 'text', 'required maxlength="60"'), true), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); D.ensure(id === 'core' || cw.modules.includes(id), 'Arbetsområdet är inte på.'); const n = formValue(fd, 'name'), list = cw.templates[id] || [...D.MODULES[id].templates]; D.ensure(n, 'Skriv ett namn.'); D.ensure(!list.some(x => x.toLowerCase() === n.toLowerCase()), 'Den mallen finns redan.'); cw.templates[id] = [...list, n]; }, 'Mallen är tillagd.'), 'Lägg till');
        return;
    } if (act === 'tpl-remove') {
        const list = cw.templates[id] || D.MODULES[id].templates, i = Number(extra), n = list[i];
        if (n === undefined || list.length < 2) return;
        mutate((cw, a) => { D.requireAdmin(cw, a); cw.templates[id] = list.filter((_, x) => x !== i); }, `${n} är borttagen.`);
        render();
        return;
    } if (act === 'new-workspace') {
        showModal('Skapa arbetsplats', fields([field('Företagsnamn', input('name', '', 'text', 'required')), field('Ägarens namn', ownerName('person'), false, OWNER_HELP), field('Arbetsområden', `<div class="checkbox-list full-list">${Object.entries(D.MODULES).filter(([id]) => id !== 'core').map(([id, m]) => check('modules', id, m.name)).join('')}</div>`, true)]), fd => { let wid; formCommit((cw, a, cs) => { D.requireAdmin(cw, a); D.ensure(formValue(fd, 'name') && formValue(fd, 'person'), 'Ange namn.'); const next = D.createWorkspace(formValue(fd, 'name'), formValue(fd, 'person'), fd.getAll('modules')); wid = next.id; cs.workspaces.push(next); }); changeWorkspace(wid); }, 'Skapa arbetsplats');
        return;
    } if (act === 'profile') {
        showModal('Företag', fields([field('Företagsnamn', input('name', cw.name, 'text', 'required')), field('Ägare', ownerName('person', D.fullName(D.owner(cw))), false, OWNER_HELP), field('Kontakt', input('contact', cw.contact), true, 'Till exempel ort och telefonnummer.')]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); D.ensure(formValue(fd, 'name') && formValue(fd, 'person'), 'Ange namn.'); cw.name = formValue(fd, 'name'); D.setFullName(D.owner(cw), formValue(fd, 'person')); cw.contact = formValue(fd, 'contact'); }));
        return;
    } if (act === 'new-member' || act === 'edit-member') {
        const m = cw.members.find(x => x.id === id), boss = D.isOwner(cw, actor()), isOwnerRow = m && m.id === D.owner(cw).id, roleNow = m?.role || 'employee';
        /* Only the owner picks the role. The owner always stays a lead. */
        const roleField = boss && !isOwnerRow ? field('Roll', select('role', [['employee', 'Medarbetare'], ['admin', 'Arbetsledare']], roleNow)) : '';
        const appBox = `<div class="app-choice"${roleNow === 'admin' ? ' hidden' : ''}>${check('app', 'yes', 'Har appen och får order', !m?.noApp)}<p class="small muted">Utan appen planerar du som vanligt, men personen får inga order och du väntar inte på något svar.</p></div>`;
        const title = m ? (m.role === 'admin' ? 'Ändra arbetsledare' : 'Ändra medarbetare') : boss ? 'Lägg till person' : 'Lägg till medarbetare';
        showModal(title, fields([isOwnerRow ? field('Namn', ownerName('name', D.fullName(m)), true, OWNER_HELP) : field('Namn', shortName('name', m?.name || ''), true, NAME_HELP), roleField].filter(Boolean)) + (isOwnerRow || (m?.role === 'admin' && !boss) ? '' : appBox), fd => formCommit((cw, a) => { if (!isOwnerRow) nameFits(formValue(fd, 'name')); D.saveMember(cw, a, { id: m?.id || '', name: formValue(fd, 'name'), role: roleField ? fd.get('role') : roleNow, app: fd.get('app') === 'yes' }); }));
        return;
    } if (act === 'edit-resource') {
        const r = cw.resources.find(x => x.id === id);
        if (!r) return;
        const foot = `<div class="dialog-foot">${btn('Ta bort', 'remove-resource', { id: r.id, class: 'danger' })}<span class="foot-gap"></span>${btn('Avbryt', 'close-modal', { class: 'ghost' })}<button type="submit" class="btn primary">Spara</button></div>`;
        showModal('Ändra resurs', fields([field('Resursnamn', shortName('name', r.name), false, NAME_HELP), field('Arbetsområde', select('area', areas(), r.area))]), fd => formCommit((cw, a) => { nameFits(formValue(fd, 'name')); D.saveResource(cw, a, { id: r.id, name: formValue(fd, 'name'), area: formValue(fd, 'area') }); }, 'Resursen är ändrad.'), 'Spara', { foot });
        return;
    } if (act === 'remove-resource') {
        const r = cw.resources.find(x => x.id === id), used = D.resourceUse(cw, id).length;
        if (!r) return;
        if (used) {
            showModal('Resursen används', `<p>${esc(r.name)} är planerad på ${used === 1 ? 'ett öppet moment' : used + ' öppna moment'}. Flytta momenten till en annan resurs först. Sedan kan du ta bort den.</p>`, null, '', { foot: `<div class="dialog-foot">${btn('Stäng', 'close-modal', { class: 'primary' })}</div>` });
            return;
        }
        showModal('Ta bort resurs', `<p>Vill du ta bort <strong>${esc(r.name)}</strong>? Avslutade moment behåller sin historik.</p>`, () => formCommit((cw, a) => D.removeResource(cw, a, r.id), 'Resursen är borttagen.'), 'Ta bort');
        return;
    } if (act === 'new-resource') {
        showModal('Lägg till resurs', fields([field('Resursnamn', shortName('name'), false, NAME_HELP), field('Arbetsområde', select('area', areas(), 'core'))]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); D.ensure(formValue(fd, 'name') && (fd.get('area') === 'core' || cw.modules.includes(fd.get('area'))), 'Ange giltig resurs.'); nameFits(formValue(fd, 'name')); D.saveResource(cw, a, { name: formValue(fd, 'name'), area: formValue(fd, 'area') }); }));
        return;
    } if (act === 'templates') {
        showModal('Momentmallar · ' + areaName(id), fields([field('En mall per rad', textArea('templates', (cw.templates[id] || D.MODULES[id].templates).join('\n'), 'required'), true)]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); D.ensure(id === 'core' || cw.modules.includes(id), 'Området är inte aktivt.'); cw.templates[id] = formValue(fd, 'templates').split('\n').map(s => s.trim()).filter(Boolean); }));
        return;
    } if (act === 'defaults') {
        showModal('Prisgrund för nya jobb', `<p class="small muted" style="margin-bottom:12px">Gäller jobb som läggs upp efter ändringen.</p>${fields([field('Får bli dyrare med (%)', input('percent', cw.settings.percent, 'number', 'required min="0" max="100"'), false, 'Vid ungefärligt pris. 15 % av 10 000 kr är 1 500 kr.'), field('Dock högst (kr)', input('cap', cw.settings.cap, 'number', 'required min="0"'), false, 'Taket, hur hög procenten än blir.'), field('Avtal', input('terms', cw.settings.terms, 'text', 'required'), true, 'Vilket avtal eller vilka villkor som gäller.'), field('Betalning inom (dagar)', input('payDays', D.payDays(cw), 'number', `required min="1" max="${D.PAY_DAYS_MAX}" step="1"`), true, 'Appen frågar om betalningen dagen efter att fakturan har förfallit.')])}`, fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const payDays = Number(fd.get('payDays')); D.ensure(Number.isInteger(payDays) && payDays >= 1 && payDays <= D.PAY_DAYS_MAX, `Ange 1–${D.PAY_DAYS_MAX} dagar.`); cw.settings = { percent: Number(fd.get('percent')), cap: Number(fd.get('cap')), terms: formValue(fd, 'terms'), payDays }; }));
    } }
    async function copyText(text) { try {
        await navigator.clipboard.writeText(text);
        toast('Text kopierad.');
    }
    catch {
        showModal('Kopiera text', field('Markera och kopiera', textArea('copy', text, 'readonly'), true), null);
    } }
    async function exportData() { D.requireAdmin(w(), actor()); const bundle = await S.exportWorkspace(w()); const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'TarTek-' + w().id + '-' + D.day() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); toast('Säkerhetskopia exporterad.'); }
    function importData() { showModal('Importera säkerhetskopia', `<p class="small muted" style="margin-bottom:12px">Ersätter bara den valda arbetsplatsen. Filen måste tillhöra samma arbetsplats. Exportera nuvarande data först.</p>${field('Säkerhetskopia (.json)', '<input type="file" name="backup" accept="application/json,.json" required>', true)}${check('confirm', 'yes', 'Jag vill ersätta data i den här arbetsplatsen.')}`, async (fd) => { D.requireAdmin(w(), actor()); D.ensure(fd.get('confirm') === 'yes', 'Bekräfta ersättning av data.'); const f = fd.get('backup'); D.ensure(f && f.size && f.size <= 100 * 1024 * 1024, 'Välj en JSON-fil på högst 100 MB.'); let bundle; try {
        bundle = JSON.parse(await f.text());
    }
    catch {
        throw Error('Filen är inte en giltig JSON-säkerhetskopia.');
    } const wid = w().id, restored = await S.importWorkspace(bundle, w()); formCommit((cw, a, cs) => { D.ensure(cw.id === wid, 'Arbetsplatsen har ändrats.'); cs.workspaces = cs.workspaces.map(x => x.id === wid ? restored : x); }, 'Arbetsplatsens säkerhetskopia importerad.'); chat = []; chatSuggestion = null; }, 'Ersätt arbetsplatsens data'); }
    /* Import jobs from Excel or CSV. Step 1 reads the file, step 2 shows what will be added and skipped, and lets the lead fix the columns. */
    const IMPORT_TEMPLATE = 'Regnr;Bilmodell;Färg;Kund;Mobil;Vad ska göras;Lämnas ut\r\nABC 123;Volvo V60;Grå;Anna Exempel;0701234567;Byt stötfångare fram;2026-12-28\r\n';
    let importCtx = null;
    function importDialog() {
        const tpl = 'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + IMPORT_TEMPLATE);
        showModal('Läs in jobb från Excel', `<p class="muted" style="margin-bottom:12px">Välj en Excel-fil (.xlsx) eller en CSV-fil. Första raden ska ha rubriker, till exempel Regnr, Bilmodell, Kund, Mobil, Vad ska göras och Lämnas ut. Varje rad blir ett jobb som utkast.</p>${field('Fil', '<input type="file" name="file" accept=".xlsx,.csv,.txt,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required>', true)}<p class="why">Använd bara fiktiva uppgifter i demon. <a href="${attr(tpl)}" download="tartek-mall.csv">Ladda ner en mall</a></p>`, async fd => {
            const f = fd.get('file');
            D.ensure(f && f.size, 'Välj en fil.');
            D.ensure(f.size < 5000000, 'Filen är för stor. Högst 5 MB.');
            const rows = await S.readTable(f);
            D.ensure(rows.length >= 2, 'Filen har inga rader under rubrikerna.');
            importCtx = { rows, name: f.name, map: D.guessColumns(rows[0]) };
            /* Step 2 opens once this dialog has closed, so the close does not clear the new dialog's handler. */
            modal.addEventListener('close', () => setTimeout(importPreview), { once: true });
        }, 'Läs in filen');
    }
    function importBody() {
        const { rows, map } = importCtx, plan = D.importPlan(w(), rows, map), n = plan.add.length;
        const shown = plan.add.slice(0, 6).map(x => `<li><strong>${esc(x.reg)}</strong> <span class="why">${esc([x.car, x.customer, x.due ? 'lämnas ut ' + shortDate(x.due) : ''].filter(Boolean).join(' · '))}</span></li>`).join('');
        const noDesc = plan.add.filter(x => !x.description).length, badDate = plan.add.filter(x => x.dueUnread).length, noDate = map.due < 0;
        const notes = [noDesc ? `${noDesc === 1 ? 'En rad saknar' : noDesc + ' rader saknar'} beskrivning. Fyll i den på jobbet.` : '', badDate ? `${badDate === 1 ? 'Ett datum' : badDate + ' datum'} kunde inte läsas. De jobben lämnas ut om tre dagar tills du ändrar.` : '', noDate && n ? 'Ingen kolumn för utlämning. Jobben lämnas ut om tre dagar tills du ändrar.' : ''].filter(Boolean);
        const skipped = plan.skip.length ? `<details class="import-skip"><summary>${plan.skip.length === 1 ? 'En rad hoppas över' : plan.skip.length + ' rader hoppas över'}</summary><ul>${plan.skip.slice(0, 30).map(x => `<li>Rad ${x.line}${x.reg ? ' · ' + esc(x.reg) : ''}: ${esc(x.reason)}</li>`).join('')}</ul>${plan.skip.length > 30 ? `<p class="why">Och ${plan.skip.length - 30} till.</p>` : ''}</details>` : '';
        const head = n ? `<p class="import-sum"><strong>${n === 1 ? 'Ett jobb' : n + ' jobb'}</strong> läggs in som utkast.</p><ul class="import-list">${shown}</ul>${n > 6 ? `<p class="why">Och ${n - 6} till.</p>` : ''}` : `<p class="import-sum"><strong>Inga jobb</strong> kan läggas in.${map.reg < 0 ? ' Välj vilken kolumn som har registreringsnumret.' : ''}</p>`;
        return { html: `${head}${notes.map(t => `<p class="notice info">${ic('warning', 'sm')}<span>${esc(t)}</span></p>`).join('')}${skipped}`, n };
    }
    function importPreview() {
        const { rows, name, map } = importCtx, headers = rows[0], body = importBody();
        const cols = [['-1', 'Ingen kolumn'], ...headers.map((h, i) => [String(i), h || `Kolumn ${i + 1}`])];
        const mapping = `<details class="import-map"${map.reg < 0 ? ' open' : ''}><summary>Kolumner i filen</summary><p class="why">Appen har gissat vilken kolumn som är vad. Ändra om något blev fel.</p><div class="form-grid">${D.IMPORT_FIELDS.map(([k, label]) => field(label, `<select name="map-${k}" data-map="${k}">${options(cols, String(map[k]))}</select>`)).join('')}</div></details>`;
        showModal('Läs in jobb från Excel', `<p class="small muted" style="margin-bottom:10px">${esc(name)} · ${rows.length - 1} ${rows.length === 2 ? 'rad' : 'rader'}</p><div id="import-preview">${body.html}</div>${mapping}`, () => {
            const plan = D.importPlan(w(), importCtx.rows, importCtx.map);
            D.ensure(plan.add.length, 'Det finns inga jobb att lägga in.');
            formCommit((cw, a) => D.importJobs(cw, a, D.importPlan(cw, importCtx.rows, importCtx.map), importCtx.name), `${plan.add.length === 1 ? 'Ett jobb' : plan.add.length + ' jobb'} inlagda som utkast.`);
            importCtx = null;
            view = 'jobs'; jobId = ''; query = ''; filter = 'all';
            render();
        }, body.n ? `Lägg in ${body.n} jobb` : 'Lägg in');
    }
    function importRemap(sel) {
        if (!importCtx) return;
        importCtx.map[sel.dataset.map] = Number(sel.value);
        const body = importBody();
        document.getElementById('import-preview').innerHTML = body.html;
        const submit = document.querySelector('#modal button[type=submit]');
        if (submit) submit.textContent = body.n ? `Lägg in ${body.n} jobb` : 'Lägg in';
    }
    function resetData() { showModal('Återställ demodata', `<p>Vill du återställa <strong>${esc(w().name)}</strong> till demodata? Dina ändringar i den här arbetsplatsen försvinner. Andra arbetsplatser påverkas inte.</p>${check('confirm', 'yes', 'Jag har exporterat det jag vill behålla.')}`, fd => { D.ensure(fd.get('confirm') === 'yes', 'Bekräfta återställning.'); formCommit((cw, a, cs) => { D.requireAdmin(cw, a); const original = TarTekSeed().workspaces.find(x => x.id === cw.id); if (original)
        cs.workspaces = cs.workspaces.map(x => x.id === cw.id ? original : x);
    else {
        cw.jobs = [];
        cw.reminders = [];
        cw.log = [];
    } }, 'Demodata är återställd.'); chat = []; chatSuggestion = null; }, 'Återställ', { danger: true }); }
    /* A next step opens its dialog where Tarek is. From Idag he stays on Idag, so the next car comes up in Börja här once it is saved. Only a step without a dialog opens the job card. */
    function nextAction(id, type, tid) { const j = getJob(id), dialog = ['message', 'answer', 'stopped', 'insurance', 'approval', 'supplement', 'invoice', 'payment', 'price', 'qc', 'deliver', 'draft', 'part'].includes(type) || (type === 'problem' && tid);
    if (!dialog && (view !== 'job' || jobId !== id))
        openJob(id); if (type === 'message')
        customerReply(j);
    else if (['answer', 'stopped'].includes(type))
        quickAnswer(j, tid, type);
    else if (['insurance', 'approval'].includes(type))
        decision(j, tid);
    else if (type === 'supplement') {
        const s = j.supplements.find(x => x.status === 'new');
        if (s)
            addTask(j, s.id);
    }
    else if (type === 'invoice')
        invoice(j);
    else if (type === 'payment')
        paidDialog(j);
    else if (type === 'price')
        priceDialog(j);
    else if (type === 'qc')
        qcDialog(j);
    else if (type === 'deliver')
        deliver(j);
    else if (type === 'problem' && tid)
        problemClear(j, getTask(j, tid));
    else if (type === 'draft')
        addTask(j);
    else if (type === 'part') {
        const part = j.parts.find(p => p.status !== 'received');
        if (part)
            supplierCall(j, part.id);
    }
    else if (tid) {
        document.getElementById('task-' + tid)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } }
    function invoice(j) { showModal('Fakturan är skickad', `<p style="margin-bottom:12px">${esc(j.reg)} · ${esc(j.car)}. Skriv fakturans nummer från ekonomisystemet. Appen skickar ingen faktura, och betalningen registrerar du när den har kommit.</p>${field('Fakturanummer', input('ref', '', 'text', 'required'), true)}`, fd => formCommit((cw, a) => D.setStage(cw, a, j.id, 'invoiced', { ref: formValue(fd, 'ref') }), 'Fakturan är registrerad som skickad.'), 'Spara'); }
    function qcDialog(j) { showModal('Kvalitetskontroll', `<p style="margin-bottom:10px">${esc(j.reg)} · Bekräfta att arbetet är kontrollerat och att bilen kan lämnas ut enligt verkstadens rutiner.</p>${check('ok', 'yes', 'Kvalitetskontroll genomförd.')}${field('Kontrollanteckning', textArea('note'), true)}`, fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id); D.ensure(!D.closed(x) && x.tasks.length && x.tasks.every(t => t.status === 'done') && !x.supplements.some(s => s.status === 'new') && fd.get('ok') === 'yes', 'Slutför momenten och bekräfta kontrollen.'); x.qc = true; D.note(cw, x, a, 'Kvalitetskontroll klar. ' + formValue(fd, 'note')); }, 'Kvalitetskontroll klar.'), 'Bekräfta kontroll'); }
    function deliver(j) { showModal('Lämna ut bilen', `<p>Bekräfta att <strong>${esc(j.reg)} · ${esc(j.car)}</strong> har lämnats ut.</p>${check('ok', 'yes', 'Bilen är utlämnad.')}${field('Betalning', select('paid', [['', 'Faktureras'], ['cash', 'Kontant'], ['card', 'Kort eller Swish']], ''), true)}`, fd => { const paid = formValue(fd, 'paid'); formCommit((cw, a) => { D.ensure(fd.get('ok') === 'yes', 'Bekräfta utlämningen.'); D.setStage(cw, a, j.id, 'delivered', { paid }); }, paid ? 'Bilen är utlämnad och betald.' : 'Bilen är utlämnad. Den ligger nu under Fakturera.'); }, 'Lämna ut'); }
    /* Payment: only a note of what has happened. The app takes no payments. */
    function paidDialog(j) {
        const ways = j.stage === 'invoiced' ? [['invoice', 'Fakturan betald'], ['cash', 'Kontant'], ['card', 'Kort eller Swish']] : [['cash', 'Kontant'], ['card', 'Kort eller Swish']];
        showModal('Markera betald', `<p style="margin-bottom:12px">${esc(j.reg)} · ${esc(j.car)}. ${j.stage === 'invoiced' ? `Fakturerad ${esc(dayMonth(j.invoice?.date || D.day()))}.` : 'Kunden betalade vid utlämningen, så ingen faktura behövs.'}</p>${field('Hur betalade kunden?', select('how', ways, ways[0][0]), true)}`, fd => formCommit((cw, a) => D.setPaid(cw, a, j.id, formValue(fd, 'how')), 'Betalningen är registrerad.'), 'Markera betald');
    }
    function problemClear(j, t) { showModal('Problem löst', `<p style="margin-bottom:12px">${esc(t.name)} · ${esc(t.problem)}</p>${check('ok', 'yes', 'Jag har bedömt att detta hinder är löst.')}`, fd => formCommit((cw, a) => { D.ensure(fd.get('ok') === 'yes', 'Bekräfta att problemet är löst.'); D.clearProblem(cw, a, j.id, t.id); }, 'Problem markerat som löst. Övriga startvillkor gäller fortfarande.')); }
    function supplierCall(j, id) {
        const p = j.parts.find(x => x.id === id);
        showModal('Ring leverantören', `<p>${esc(p?.name)} · ${esc(j.car)} ${esc(j.reg)}</p>${fields([field('Vad sa leverantören?', select('result', [['later', 'Kommer senare'], ['received', 'Har kommit']], 'later'), true), `<div class="full later-fields">${field('Följ upp igen', input('date', D.day(1), 'date', `min="${D.day()}"`))}</div>`])}`, fd => {
            if (formValue(fd, 'result') === 'received')
                formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id), q = x.parts.find(q => q.id === id); D.ensure(q && q.status !== 'received' && !D.closed(x), 'Delen är redan registrerad.'); q.status = 'received'; D.note(cw, x, a, 'Reservdel mottagen: ' + q.name); }, 'Reservdel mottagen.');
            else
                formCommit((cw, a) => D.partLater(cw, a, j.id, id, formValue(fd, 'date')), 'Sparat. Delen följs upp ' + D.relDay(formValue(fd, 'date')) + '.');
        }, 'Spara', { cls: 'supplier-form' });
    }
    function partReceived(j, id) { const p = j.parts.find(x => x.id === id); showModal('Registrera mottagen del', `<p>${esc(p?.name)} · ${esc(j.car)} ${esc(j.reg)}</p><p class="small muted">Spara när delen är mottagen och kontrollerad.</p>`, () => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, j.id), p = x.parts.find(p => p.id === id); D.ensure(p && p.status !== 'received' && !D.closed(x), 'Delen är redan registrerad.'); p.status = 'received'; D.note(cw, x, a, 'Reservdel mottagen: ' + p.name); }, 'Reservdel mottagen.'), 'Delen har kommit'); }
    /* Customer contact: a status link by text message, the customer's own page, and the conversation saved on the job.
       The prototype has no server. Texts go out from the lead's phone, and the customer's page shows what is saved in the browser it is opened in. */
    const KUND = '#kund/', TITLE = document.title;
    let customerPreview = '', custThanks = false, custSigned = '', custWid = '';
    const custToken = () => location.hash.startsWith(KUND) ? decodeURIComponent(location.hash.slice(KUND.length)).trim() : '';
    const onCustomerPage = () => !!(customerPreview || custToken());
    const statusLink = token => location.href.split('#')[0] + KUND + encodeURIComponent(token);
    const custWord = j => { const c = D.addressee(j.customer); return c === 'Kunden' ? 'kunden' : c; };
    const textHTML = t => esc(t).replace(/\n/g, '<br>');
    function msgTime(iso) {
        const d = D.localDay(iso), t = new Date(iso).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
        return `${d === D.day() ? 'idag' : d === D.day(-1) ? 'igår' : shortDate(d)} ${t}`;
    }
    /* mine: whose messages sit on the right, the reader's own. */
    function thread(msgs, mine, who, extra = () => '') {
        return `<div class="chat-thread">${msgs.map(m => `<div class="bubble ${m.from === mine ? 'mine' : 'theirs'}"><p>${textHTML(m.text)}</p><span class="bubble-meta">${esc(who(m))} · ${esc(msgTime(m.at))}${extra(m)}</span></div>`).join('')}</div>`;
    }
    function workshopThread(j) {
        const msgs = D.messages(j), lastOwn = msgs.filter(m => m.from === 'workshop').at(-1), open = D.linkOpen(j);
        return thread(msgs, 'workshop', m => m.from === 'customer' ? (j.customer || 'Kunden') : name(m.by), m => m.from === 'customer'
            ? (m.kind === 'decision' ? ' · på statussidan' : m.handled ? ' · besvarat per telefon' : '')
            : m.notified ? ' · sms skickat' : open && m === lastOwn ? ` · <button type="button" class="linkbtn bubble-sms" data-act="msg-sms" data-id="${attr(j.id)}" data-extra="${attr(m.id)}">Skicka som sms</button>` : '');
    }
    function contactPart(j) {
        const msgs = D.messages(j), open = D.linkOpen(j), waiting = D.unanswered(j), sent = j.share?.sent, cust = custWord(j);
        const sentText = sent ? `Statuslänk skickad ${D.relDay(D.localDay(sent))}` : '';
        const lastMsg = msgs.at(-1), decided = lastMsg?.kind === 'decision' ? `${D.addressee(j.customer)} ${lastMsg.decision === 'yes' ? 'godkände arbetet' : 'sa nej till arbetet'} ${D.relDay(D.localDay(lastMsg.at))}` : '';
        const summary = waiting && !decided ? `Ny fråga från ${D.addressee(j.customer)}` : decided ? decided : msgs.length ? `${msgs.length} ${msgs.length === 1 ? 'meddelande' : 'meddelanden'}, senast ${D.relDay(D.localDay(msgs.at(-1).at))}` : sentText || (open ? 'Statuslänken är inte skickad' : 'Inga meddelanden');
        const intro = !open ? '' : !sent ? `<p class="why">Skicka en länk till ${esc(cust)}. Där syns hur det går med bilen, och ${esc(cust)} kan skriva till er och godkänna arbete i stället för att ringa.</p>` : msgs.length ? '' : `<p class="why">${esc(sentText)}. Inga meddelanden än.</p>`;
        const first = !sent ? btn('Skicka statuslänk', 'cust-link', { id: j.id, class: 'primary', icon: 'chat' }) : waiting ? btn('Svara', 'cust-reply', { id: j.id, class: 'primary', icon: 'chat' }) : btn('Skriv till ' + cust, 'cust-reply', { id: j.id, icon: 'chat' });
        return { summary: waiting || decided || msgs.length || sent ? summary : '', body: `${intro}${msgs.length ? workshopThread(j) : ''}${open ? rowActions(first, btn('Visa kundens sida', 'cust-preview', { id: j.id, icon: 'eye' })) : ''}` };
    }
    /* An unanswered question sits at the top of the job, above what holds up the work. */
    function customerAsk(j) {
        if (!D.unanswered(j))
            return '';
        const m = D.messages(j).at(-1);
        return `<section class="cust-ask" aria-labelledby="cust-ask-title"><span class="cust-ask-icon" aria-hidden="true">${ic('chat')}</span><div class="cust-ask-text"><h2 id="cust-ask-title">${esc(D.addressee(j.customer))} har skrivit</h2><p>”${esc(D.preview(m.text, 160))}”</p><span class="why">${esc(upperFirst(msgTime(m.at)))}</span></div>${btn('Svara', 'cust-reply', { id: j.id, class: 'primary', icon: 'chat' })}</section>`;
    }
    function customerReply(j) {
        const waiting = D.unanswered(j), last = D.messages(j).at(-1);
        const body = `${waiting ? `<blockquote class="reply-quote cust-quote">”${textHTML(last.text)}”</blockquote>` : ''}${field(waiting ? 'Ditt svar' : 'Meddelande', textArea('text', '', `required maxlength="${D.MESSAGE_MAX}" rows="4" autofocus`), true, 'Syns på kundens statussida. I nästa steg kan du skicka det som sms.')}`;
        const foot = `<div class="dialog-foot three-foot">${btn('Avbryt', 'close-modal', { class: 'ghost' })}${waiting ? btn('Jag har ringt i stället', 'cust-phoned', { id: j.id, icon: 'phone' }) : ''}<button type="submit" class="btn primary">${waiting ? 'Spara svar' : 'Spara'}</button></div>`;
        showModal(waiting ? `Svara ${D.addressee(j.customer)}` : `Skriv till ${custWord(j)}`, body, fd => { let mid; formCommit((cw, a) => { mid = D.workshopWrite(cw, a, j.id, fd.get('text')).id; }, 'Sparat på kundens statussida.'); setTimeout(() => smsDialog(j.id, mid)); }, 'Spara', { foot });
    }
    function smsText(j, mid) {
        const link = statusLink(j.share.token), sign = `/${name(leadId())}, ${w().name}`, cust = D.addressee(j.customer);
        if (mid)
            return `${D.messages(j).find(m => m.id === mid).text}\n\nSe status och svara här: ${link}\n${sign}`;
        const car = j.car === 'Modell ej angiven' ? 'bil' : j.car;
        return `${cust === 'Kunden' ? 'Hej!' : `Hej ${cust}!`} Här kan du följa reparationen av din ${car} (${j.reg}) och skriva till oss om du undrar något: ${link}\n${sign}`;
    }
    const smsHref = (phone, text) => `sms:${D.phoneIn(phone)}?&body=${encodeURIComponent(text)}`;
    /* mid: a reply to tell the customer about. Without it the text carries the status link. */
    function smsDialog(jid, mid = '') {
        try {
            commit((cw, a) => D.shareToken(cw, a, jid));
        }
        catch (e) {
            toast(e.message, true);
            return;
        }
        const j = getJob(jid), text = smsText(j, mid), phone = D.phoneIn(j.contact), cust = custWord(j);
        const lead = mid ? `Svaret syns nu på kundens statussida. Skicka det också som sms, så ser ${cust} det direkt.` : 'Sms:et skickas från din egen telefon. Kontrollera texten och tryck Skicka i sms-appen.';
        const body = `<p class="sms-lead">${esc(lead)}</p>${fields([field('Till', input('phone', phone, 'tel', 'inputmode="tel" autocomplete="off" placeholder="Mobilnummer"'), true), field('Meddelande', textArea('text', text, 'rows="6" maxlength="1600"'), true)])}`;
        const foot = `<div class="dialog-foot sms-foot three-foot">${btn(mid ? 'Inte nu' : 'Avbryt', 'close-modal', { class: 'ghost' })}${btn('Kopiera', 'sms-copy', { id: jid, extra: mid, icon: 'copy' })}<a class="btn primary" data-sms="${attr(mid)}" data-id="${attr(jid)}" href="${attr(smsHref(phone, text))}">${ic('chat')}Öppna sms</a></div>`;
        showModal(mid ? `Meddela ${cust}` : 'Skicka statuslänk', body, null, '', { foot });
    }
    function smsDone(jid, mid, phone, how) {
        try {
            commit((cw, a) => mid ? D.markNotified(cw, a, jid, mid, phone) : D.markShared(cw, a, jid, how, phone));
        }
        catch (e) {
            toast(e.message, true);
            return;
        }
        closeModal();
        render();
        toast(how === 'copy' ? 'Texten är kopierad. Klistra in den i ett sms till kunden.' : 'Sms-appen öppnas. Tryck Skicka där.');
    }
    function customerView() {
        const token = customerPreview || custToken(), found = D.findShared(state.workspaces, token);
        const banner = customerPreview ? `<div class="cust-preview">${ic('eye')}<span>Du ser kundens sida. Det du skriver här sparas som om kunden skrev det.</span>${btn('Tillbaka till jobbet', 'cust-preview-exit', { class: 'primary' })}</div>` : '';
        const foot = `<footer class="cust-foot"><span class="cust-demo">Prototyp: meddelanden sparas bara i den här webbläsaren, och inga sms skickas automatiskt.</span><span class="cust-by">via tartek.</span></footer>`;
        if (!found) {
            document.title = 'Status för din bil';
            return `<div class="cust-page">${banner}<main class="cust-main"><section class="cust-card cust-gone"><h1>Vi hittar inte ärendet</h1><p>Kontrollera att du har öppnat hela länken från sms:et. Har du frågor kan du kontakta verkstaden direkt.</p></section></main>${foot}</div>`;
        }
        const { w: cw, j } = found, st = D.customerStatus(cw, j), hello = D.addressee(j.customer);
        custWid = cw.id;
        document.title = `Status för din bil · ${cw.name}`;
        const head = `<header class="cust-head"><span class="cust-mark" aria-hidden="true">${esc(cw.name.trim().charAt(0).toUpperCase())}</span><span class="cust-shop"><strong>${esc(cw.name)}</strong>${cw.contact ? `<span>${esc(cw.contact)}</span>` : ''}</span></header>`;
        if (st.closed)
            return `<div class="cust-page">${banner}${head}<main class="cust-main"><section class="cust-card cust-gone"><h1>${esc(st.title)}</h1><p>${esc(st.detail)}</p><p class="why">Den här länken gäller inte längre.</p></section></main>${foot}</div>`;
        const due = st.due ? `<p class="cust-due">${ic('calendar')}<span>${st.late ? 'Vi hör av oss med en ny tid för när bilen är klar.' : `Beräknas klar <strong>${esc(longDate(st.due))}</strong>`}</span></p>` : '';
        const steps = `<ol class="cust-steps" aria-label="Var bilen är">${st.steps.map(x => `<li class="step-${x.state}"${x.state === 'now' ? ' aria-current="step"' : ''}><span class="step-dot" aria-hidden="true">${x.state === 'done' ? ic('check') : ''}</span><span>${esc(x.label)}${x.state === 'done' ? '<span class="sr-only">, klart</span>' : ''}</span></li>`).join('')}</ol>`;
        const msgs = D.messages(j), last = msgs.at(-1);
        const chat = msgs.length ? thread(msgs, 'customer', m => m.from === 'customer' ? 'Du' : `${D.member(cw, m.by)?.name || 'Verkstaden'}, ${cw.name}`, m => m === last && m.from === 'customer' && m.kind !== 'decision' ? (m.handled ? ' · besvarat per telefon' : ' · skickat till verkstaden') : '') : '';
        const thanks = custThanks ? `<p class="cust-thanks" role="status">${ic('check')}<span>Tack! Verkstaden har fått ditt meddelande och svarar så snart de kan.</span></p>` : '';
        return `<div class="cust-page">${banner}${head}<main class="cust-main"><p class="cust-hello">${hello === 'Kunden' ? 'Hej!' : `Hej ${esc(hello)}!`}</p><div class="cust-car">${vehicle(j, 'card')}</div>`
            + `<section class="cust-card cust-status" aria-labelledby="cust-status-title"><span class="cust-label">Status just nu</span><h1 id="cust-status-title">${esc(st.title)}</h1><p class="cust-detail">${esc(st.detail)}</p>${due}${steps}</section>`
            + custApproval(cw, j, token) + custPhotos(j)
            + `<section class="cust-card cust-chat" aria-labelledby="cust-chat-title"><h2 id="cust-chat-title">Fråga verkstaden</h2><p class="why">Skriv här i stället för att ringa. Vi svarar här på sidan och meddelar dig med sms.</p>${chat}${thanks}<form id="cust-form" class="cust-form" data-token="${attr(token)}"><label for="cust-text" class="sr-only">Ditt meddelande till verkstaden</label><textarea id="cust-text" name="text" rows="3" maxlength="${D.MESSAGE_MAX}" required placeholder="Skriv ditt meddelande …"></textarea><div class="form-error" role="alert"></div><button type="submit" class="btn primary">${ic('send')}Skicka</button></form></section></main>${foot}</div>`;
    }
    /* The customer says yes, and signs with their name, to work that waits on them. One card, one decision for all of it. */
    function custApproval(cw, j, token) {
        const asks = D.customerAsks(cw, j);
        if (custSigned && !asks.length)
            return `<section class="cust-card cust-approve" aria-labelledby="cust-approve-title"><p class="cust-thanks" role="status">${ic('check')}<span id="cust-approve-title">${custSigned === 'yes' ? 'Tack! Ditt godkännande är sparat och verkstaden kan fortsätta.' : 'Vi har fått ditt svar. Verkstaden kontaktar dig.'}</span></p></section>`;
        if (!asks.length)
            return '';
        const price = asks.some(x => x.keys.includes('payment')) ? D.customerPrice(j) : '', ins = asks.every(x => x.insurance);
        const priceLine = price ? `<p class="cust-price"><span>${asks.length < j.tasks.length ? 'Pris för hela jobbet, inte bara arbetet ovan' : 'Pris för hela jobbet'}</span><strong>${esc(price.replace(/\.$/, '').replace(/(\d)\s(?=\d|kr)/g, '$1\u00a0'))}</strong></p>` : ins ? '<p class="why">Försäkringen har godkänt arbetet. Vi behöver ditt ja innan vi börjar.</p>' : asks.some(x => x.keys.includes('payment')) ? '<p class="why">Verkstaden berättar vad det kostar. Fråga oss här nedan om du vill veta mer.</p>' : '';
        const list = `<ul class="cust-work">${asks.map(x => `<li>${ic('tool', 'sm')}<span>${esc(x.name)}${x.extra ? '<span class="why"> · upptäckt under arbetet</span>' : ''}</span></li>`).join('')}</ul>`;
        const tids = asks.map(x => x.id).join(',');
        return `<section class="cust-card cust-approve" aria-labelledby="cust-approve-title"><span class="cust-label">Ditt besked</span><h2 id="cust-approve-title">Vill du att vi gör ${asks.length === 1 ? 'det här' : 'det här arbetet'}?</h2>${list}${priceLine}`
            + `<form id="cust-approve" class="cust-form" data-token="${attr(token)}" data-tids="${attr(tids)}"><label class="field"><span>Ditt namn, som signatur</span><input name="name" autocomplete="name" maxlength="80" value="" placeholder="Skriv ditt för- och efternamn"></label>${check('agree', 'yes', price ? 'Jag godkänner arbetet och priset.' : 'Jag godkänner arbetet.')}<div class="form-error" role="alert"></div><div class="cust-approve-foot"><button type="submit" class="btn primary">${ic('check')}Godkänn och signera</button>${btn('Nej tack', 'cust-no', { class: 'linkbtn' })}</div></form></section>`;
    }
    /* Before and after photos the workshop has chosen to show. */
    function custPhotos(j) {
        const ph = D.customerPhotos(j);
        if (!ph.before.length && !ph.after.length)
            return '';
        const group = (label, list) => list.length ? `<h3 class="info-sub">${label}</h3><div class="photo-grid cust-photos">${list.map(p => `<figure class="photo"><img data-photo="${attr(p.id)}" alt="${attr(label + ': ' + p.name)}"></figure>`).join('')}</div>` : '';
        return `<section class="cust-card" aria-labelledby="cust-photo-title"><h2 id="cust-photo-title">Bilder på bilen</h2>${group('Före', ph.before)}${group('Efter', ph.after)}</section>`;
    }
    function customerDecision(form, decision) {
        const token = form.dataset.token, error = form.querySelector('.form-error'), fd = new FormData(form);
        try {
            const clone = structuredClone(state), found = D.findShared(clone.workspaces, token);
            D.ensure(found, 'Länken gäller inte längre.');
            D.customerDecide(found.w, token, { decision, tids: form.dataset.tids.split(','), name: fd.get('name'), agree: fd.get('agree') === 'yes' });
            S.save(clone);
            state = clone;
        }
        catch (e) {
            error.textContent = e.message;
            error.classList.add('show');
            return false;
        }
        custSigned = decision;
        render();
        document.querySelector('.cust-approve')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return true;
    }
    function customerSend(form) {
        const token = form.dataset.token, error = form.querySelector('.form-error');
        try {
            const clone = structuredClone(state), found = D.findShared(clone.workspaces, token);
            D.ensure(found, 'Länken gäller inte längre.');
            D.customerWrite(found.w, token, new FormData(form).get('text'));
            S.save(clone);
            state = clone;
        }
        catch (e) {
            error.textContent = e.message;
            error.classList.add('show');
            return;
        }
        custThanks = true;
        render();
        document.querySelector('.cust-thanks')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    /* Notes about the customer and the car: what the workshop wants to remember next time. Only leads see them, never the customer. */
    const dateYear = d => { const x = new Date(d + 'T12:00:00'); return x.getFullYear() === new Date(D.day() + 'T12:00:00').getFullYear() ? shortDate(d) : x.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', ''); };
    const noteAbout = n => n.kind === 'car' ? `Om bilen ${n.label}` : `Om kunden ${n.label}`;
    const JOB_END = { delivered: 'Utlämnad', invoiced: 'Fakturerad', closed: 'Avslutad utan reparation' };
    /* The notes marked to show at the top: a short reminder when the job opens. */
    /* The box gathers what the workshop has written itself, and suggestions from earlier jobs that Tarek can keep or turn down. */
    function notesTop(j) {
        const list = D.notesFor(w(), j).filter(n => n.important), hints = D.noteHints(w(), j);
        if (!list.length && !hints.length)
            return '';
        const shown = list.slice(0, 3), more = list.length - shown.length, who = D.addressee(j.customer);
        const own = shown.length ? `<ul>${shown.map(n => `<li><strong>${esc(n.kind === 'car' ? 'Bilen' : who)}:</strong> ${esc(D.preview(n.text, 200))}</li>`).join('')}</ul>${more ? `<button type="button" class="linkbtn" data-act="notes-open" data-id="${attr(j.id)}">${more === 1 ? 'En anteckning till' : more + ' anteckningar till'}</button>` : ''}` : '';
        const ideas = hints.length ? `<div class="note-hints"><h3>Förslag från tidigare jobb</h3><ul>${hints.map(h => `<li><p><strong>${esc(who)}:</strong> ${esc(h.text)}</p><div class="hint-actions">${btn('Spara', 'hint-keep', { id: j.id, extra: h.id, class: 'small-btn' })}${btn('Visa inte igen', 'hint-drop', { id: j.id, extra: h.id, class: 'linkbtn' })}</div></li>`).join('')}</ul></div>` : '';
        return `<section class="job-notes" aria-labelledby="job-notes-title"><span class="job-notes-icon" aria-hidden="true">${ic('flag')}</span><div class="job-notes-text"><h2 id="job-notes-title">Att tänka på</h2>${own}${ideas}</div></section>`;
    }
    function notesPart(j) {
        const notes = D.notesFor(w(), j), visits = D.earlierVisits(w(), j), same = x => D.regKey(x.reg) === D.regKey(j.reg);
        const summary = [notes.length ? `${notes.length} ${notes.length === 1 ? 'anteckning' : 'anteckningar'}` : 'Inga anteckningar', visits.length ? `${visits.length} tidigare besök` : ''].filter(Boolean).join(', ');
        const list = notes.length ? `<div class="note-list">${notes.map(n => `<div class="note-row"><div class="note-main"><p>${n.important ? `<span class="note-flag">${ic('flag', 'sm')}<span class="sr-only">Visas överst: </span></span>` : ''}${textHTML(n.text)}</p><span class="why">${esc(noteAbout(n))} · ${esc(name(n.by))}, ${esc(dateYear(D.localDay(n.at)))}${n.edited ? ' · ändrad' : ''}</span></div>${btn('Ändra', 'note-edit', { id: j.id, extra: n.id, class: 'linkbtn' })}</div>`).join('')}</div>` : '<p class="why">Skriv sådant som är bra att veta nästa gång kunden eller bilen kommer in. Kunden ser det aldrig.</p>';
        const past = visits.length ? `<h3 class="info-sub">Tidigare besök</h3><div class="visit-list">${visits.slice(0, 5).map(x => `<button type="button" class="visit-row" data-act="open-job" data-id="${attr(x.id)}"><span class="visit-text"><strong>${esc(D.preview(x.description, 70))}</strong><span class="why">${esc([dateYear(x.created), same(x) ? '' : `${x.car} ${x.reg}`, JOB_END[x.stage] || 'Pågående jobb'].filter(Boolean).join(' · '))}</span></span>${ic('chev')}</button>`).join('')}</div>${visits.length > 5 ? `<p class="why">Och ${visits.length - 5} till. Sök på registreringsnumret under Jobb.</p>` : ''}` : '';
        return { summary: notes.length ? summary : '', body: `${list}${rowActions(btn('Ny anteckning', 'note-new', { id: j.id, icon: 'plus' }))}${past}` };
    }
    /* F11: everything about the customer in one row, first on the job card: who, how to reach them, the conversation and the notes. */
    function customerRow(j, key) {
        const open = !D.closed(j), talk = D.linkOpen(j) || D.messages(j).length ? contactPart(j) : null, notes = notesPart(j);
        const summary = [j.customer || 'Kund ej angiven', talk?.summary, notes.summary].filter(Boolean).join('. ');
        const who = `${detailList([['Kund', j.customer || 'Ej angiven'], ['Kontakt', j.contact]])}${open ? rowActions(btn('Ring ' + D.addressee(j.customer), 'contact', { id: j.id, extra: 'customer', icon: 'phone' })) : ''}`;
        return infoRow(key, 'Kund', summary, `${who}${talk ? `<h3 class="info-sub">Kundkontakt</h3>${talk.body}` : ''}<h3 class="info-sub">Om kunden och bilen</h3>${notes.body}`);
    }
    function noteDialog(j, noteId = '') {
        const n = noteId ? D.notesFor(w(), j).find(x => x.id === noteId) : null;
        D.ensure(!noteId || n, 'Anteckningen finns inte.');
        const hasCustomer = !!D.nameKey(j.customer);
        const kind = n ? `<p class="note-about">${esc(noteAbout(n))}</p>`
            : hasCustomer ? field('Gäller', chips('kind', [['customer', 'Kunden'], ['car', 'Bilen']], 'customer', 'required'), true, `Kunden är ${j.customer.trim()} och bilen ${j.reg}. Anteckningen syns på alla jobb för den du väljer.`)
                : `<input type="hidden" name="kind" value="car"><p class="note-about">Om bilen ${esc(j.reg)}</p><p class="why note-hint">Skriv in kundens namn på jobbet för att kunna skriva om kunden.</p>`;
        const body = `${kind}${field('Anteckning', textArea('text', n?.text || '', `required maxlength="${D.NOTE_MAX}" rows="4" autofocus`), true, 'Bara verkstadens arbetsledare ser den, aldrig kunden. Skriv sakligt, kunden har rätt att få se det som sparas.')}${check('important', 'yes', 'Visa överst på jobbet', n ? n.important : true)}`;
        const foot = n ? `<div class="dialog-foot three-foot">${btn('Ta bort', 'note-remove', { id: j.id, extra: n.id, class: 'danger', icon: 'trash' })}<span class="foot-gap"></span>${btn('Avbryt', 'close-modal', { class: 'ghost' })}<button type="submit" class="btn primary">Spara</button></div>` : '';
        showModal(n ? 'Ändra anteckning' : 'Ny anteckning', body, fd => formCommit((cw, a) => D.saveNote(cw, a, j.id, { id: noteId, kind: fd.get('kind'), text: fd.get('text'), important: fd.get('important') === 'yes' }), n ? 'Anteckningen är ändrad.' : 'Anteckningen är sparad.'), 'Spara', n ? { foot } : {});
    }
    function noteRemove(j, noteId) {
        const n = D.notesFor(w(), j).find(x => x.id === noteId);
        D.ensure(n, 'Anteckningen finns inte.');
        showModal('Ta bort anteckningen?', `<blockquote class="reply-quote note-quote">${textHTML(n.text)}</blockquote><p>Den försvinner från alla jobb ${n.kind === 'car' ? `för bilen ${esc(n.label)}` : `för kunden ${esc(n.label)}`}. Det går inte att ångra.</p>`, () => formCommit((cw, a) => D.removeNote(cw, a, noteId), 'Anteckningen är borttagen.'), 'Ta bort');
    }
    async function dispatch(el) {
        const { act, id = '', tid = '', extra = '' } = el.dataset;
        try {
            if (act === 'notices') {
                noticesDialog();
                return;
            }
            if (act === 'notices-read') {
                commit((cw, a) => D.readAll(cw, a));
                render();
                noticesDialog();
                return;
            }
            if (act === 'notice-open') {
                const n = D.inbox(w()).find(x => x.id === id);
                if (!n)
                    return;
                commit((cw, a) => D.readNotice(cw, a, id));
                render();
                const fresh = D.inbox(w()).find(x => x.id === id);
                if (role === 'employee' && D.orderOpen(w(), fresh))
                    orderDialog(fresh);
                else if (role === 'admin' && D.replyOpen(w(), fresh))
                    replyDialog(fresh);
                else if (fresh.jobId && w().jobs.some(j => j.id === fresh.jobId)) {
                    const fromCustomer = ['customer', 'decision'].includes(fresh.kind), key = fresh.jobId + ':customer';
                    if (fromCustomer && !D.customerWaits(w(), fresh)) folds[key] = true;
                    closeModal();
                    openJob(fresh.jobId);
                    /* Straight to what the customer wrote: the question at the top while it waits, otherwise the conversation. */
                    if (fromCustomer) requestAnimationFrame(() => (app.querySelector('.cust-ask') || app.querySelector(`[data-fold="${CSS.escape(key)}"]`))?.scrollIntoView({ block: 'center' }));
                }
                else
                    noticesDialog();
                return;
            }
            if (act === 'order-write' || act === 'order-back') {
                const f = modal.querySelector('#dialog-form'), writing = act === 'order-write', box = f.querySelector('.order-write'), area = f.querySelector('textarea[name=message]'), lead = f.querySelector('.order-from')?.textContent.replace('Order från ', '') || 'arbetsledaren';
                box.hidden = !writing;
                area.required = writing;
                f.elements.mode.value = writing ? 'message' : 'ok';
                f.querySelector('.order-ok').textContent = writing ? 'Skicka meddelande' : 'OK, uppfattat';
                const b = f.querySelector('.order-write-btn');
                b.dataset.act = writing ? 'order-back' : 'order-write';
                b.textContent = writing ? 'Tillbaka' : `Skicka meddelande till ${lead}`;
                if (writing)
                    area.focus();
                return;
            }
            if (act === 'reply-keep') {
                const n = D.inbox(w()).find(x => x.id === id);
                commit((cw, a) => D.handleReply(cw, a, id));
                closeModal();
                render();
                toast(`Planeringen ligger kvar hos ${name(n?.from)}.`);
                return;
            }
            if (act === 'reply-move' || act === 'reply-job') {
                const n = D.inbox(w()).find(x => x.id === id), j = getJob(n.jobId), t = j.tasks.find(x => x.id === n.taskId);
                commit((cw, a) => D.readNotice(cw, a, id));
                closeModal();
                if (act === 'reply-move' && t)
                    setTimeout(() => assign(j, t));
                else
                    openJob(j.id);
                return;
            }
            if (act === 'close-modal') {
                closeModal();
                return;
            }
            if (act === 'back') {
                backTo(extra);
                return;
            }
            if (act === 'nav') {
                if (extra === 'more' && view !== 'more')
                    beforeMore = { view, jobId };
                /* Planering in the menu always starts on today, even after scrolling to other weeks. */
                if (extra === 'plan') {
                    /* The board opens where you left it and then glides back to today, so you see where you came from. */
                    const fromWeek = planWeekShown || mondayOf(planDate), fromHour = planHour;
                    planDate = D.day();
                    planReturn = fromWeek !== mondayOf(planDate) || (fromHour !== null && Math.abs(fromHour - 7) > .05);
                    planWeekShown = planReturn ? fromWeek : '';
                    planHour = planReturn ? fromHour : null;
                }
                setView(extra);
                return;
            }
            if (act === 'setting-open') {
                if (SETTING_PAGES[extra]) { settingKey = extra; render(); window.scrollTo(0, 0); }
                return;
            }
            if (act === 'setting-back') {
                const s = history.state;
                if (s?.sub && s.from?.view === 'settings' && !s.from.sub && !modal.open) history.back();
                else { settingKey = ''; render(); window.scrollTo(0, 0); }
                return;
            }
            if (act === 'tpl-remove' || act === 'tpl-add') {
                settingsDialog(act, id, extra);
                return;
            }
            if (act === 'split') {
                split = !split;
                if (view === 'more') {
                    view = beforeMore && beforeMore.view !== 'settings' ? beforeMore.view : 'overview';
                    jobId = beforeMore?.jobId || '';
                    if (view === 'job' && !w().jobs.some(j => j.id === jobId))
                        view = 'overview';
                }
                render();
                return;
            }
            if (act === 'move-due') {
                dueDialog(getJob(id));
                return;
            }
            if (act === 'plan-again') {
                const j = getJob(id), t = j?.tasks.find(x => x.id === tid);
                closeModal();
                if (t) setTimeout(() => assign(j, t));
                return;
            }
            if (act === 'plan-open') {
                closeModal();
                openJob(id);
                return;
            }
            if (act === 'plan-block') {
                planSheet(getJob(id), tid);
                return;
            }
            if (act === 'plan-pick-row') {
                const j = getJob(id), t = j?.tasks.find(x => x.id === tid), [assignee, date, time] = extra ? extra.split('|') : [];
                closeModal();
                if (t) setTimeout(() => assign(j, t, assignee ? { assignee, date, time } : {}));
                return;
            }
            if (act === 'open-job') {
                openJob(id);
                return;
            }
            if (act === 'new-job') {
                newJob();
                return;
            }
            if (act === 'next-action') {
                nextAction(id, extra, tid);
                return;
            }
            if (act === 'new-reminder') {
                reminderDialog();
                return;
            }
            if (act === 'reminder-car') {
                const f = el.closest('.car-field');
                f.querySelector('.car-fixed').hidden = true;
                f.querySelector('.car-pick').hidden = false;
                f.querySelector('select').focus();
                return;
            }
            if (act === 'presets') {
                presetsDialog(null);
                return;
            }
            if (act === 'presets-edit') {
                const f = el.closest('form'), keep = { text: f.querySelector('[name=text]').value, pre: { jobId: f.querySelector('[name=jobId]').value, date: f.querySelector('[name=date]').value, time: f.querySelector('[name=time]').value } }, from = reminderCtx.fromAssistant;
                presetsDialog(() => reminderDialog(keep.text, from, keep.pre));
                return;
            }
            if (act === 'presets-list') {
                presetsDialog();
                return;
            }
            if (act === 'presets-done') {
                presetsDone();
                return;
            }
            if (act === 'preset-new') {
                presetForm();
                return;
            }
            if (act === 'preset-remove') {
                presetChange((cw, a) => D.removePreset(cw, a, id), id.startsWith('c:') ? 'Snabbvalet är borttaget.' : 'Snabbvalet är borttaget. Du kan visa det igen längre ner.');
                return;
            }
            if (act === 'preset-restore') {
                presetChange((cw, a) => D.restorePreset(cw, a, id), 'Snabbvalet visas igen.');
                return;
            }
            if (act === 'reminder-action') {
                reminderAction(id);
                return;
            }
            if (act === 'remind-job') {
                reminderDialog('', false, { jobId: id });
                return;
            }
            if (act === 'alarm-done' || act === 'alarm-snooze') {
                alarmAct(act, id, extra);
                return;
            }
            if (act === 'plan-date') {
                planDate = extra;
                planHour = null;
                planWeekShown = mondayOf(extra);
                render();
                return;
            }
            if (act === 'plan-week') {
                const strip = app.querySelector('.week-strip');
                strip?.scrollBy({ left: Number(extra) * strip.clientWidth, behavior: smooth() });
                return;
            }
            if (act === 'plan-early') {
                const board = app.querySelector('.plan-scroll'), hour = app.querySelector('.plan-axis').clientWidth / 24;
                board.scrollTo({ left: Math.max(0, Number(extra)) * hour, behavior: smooth() });
                return;
            }
            if (act === 'plan-late') {
                const board = app.querySelector('.plan-scroll'), hour = app.querySelector('.plan-axis').clientWidth / 24;
                board.scrollTo({ left: Math.min(15, Math.max(7, Number(extra) - 9)) * hour, behavior: smooth() });
                return;
            }
            if (act === 'plan-pick') {
                planPick();
                return;
            }
            if (act === 'plan-today') {
                planDate = D.day();
                render();
                return;
            }
            if (act === 'plan-day') {
                const d = new Date(planDate + 'T12:00:00');
                d.setDate(d.getDate() + Number(extra));
                planDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                render();
                return;
            }
            if (act === 'speak-toggle') {
                setSpeak(!speakOn());
                if (!speakOn()) globalThis.speechSynthesis?.cancel();
                render();
                return;
            }
            if (act === 'chat-more') {
                if (chat[Number(extra)]) chat[Number(extra)].all = true;
                render();
                return;
            }
            if (act === 'tip-close') {
                seeTip();
                render();
                return;
            }
            if (act === 'assistant-open') {
                setView('assistant');
                if (matchMedia('(pointer: fine)').matches) setTimeout(() => app.querySelector('#chat-form input')?.focus({ preventScroll: true }));
                return;
            }
            if (act === 'listen') {
                listen();
                return;
            }
            if (act === 'assistant-plan') {
                planDate = extra || D.day();
                planHour = null;
                planWeekShown = '';
                setView('plan');
                return;
            }
            if (act === 'ask') {
                ask(extra);
                return;
            }
            if (act === 'assistant-confirm') {
                if (chatSuggestion)
                    reminderDialog(chatSuggestion.text, true, chatSuggestion);
                return;
            }
            if (act === 'assistant-cancel') {
                chatSuggestion = null;
                render();
                return;
            }
            if (['new-workspace', 'profile', 'new-member', 'edit-member', 'new-resource', 'edit-resource', 'remove-resource', 'templates', 'defaults'].includes(act)) {
                settingsDialog(act, id);
                return;
            }
            if (act === 'export') {
                await exportData();
                return;
            }
            if (act === 'jobs-import') {
                importDialog();
                return;
            }
            if (act === 'import') {
                importData();
                return;
            }
            if (act === 'reset') {
                resetData();
                return;
            }
            if (act === 'job-filter') {
                filter = QUICK[extra] ? extra : 'all';
                render();
                return;
            }
            if (act === 'person-picker') {
                personPicker = !personPicker;
                if (!personPicker)
                    assigneeFilter = 'all';
                render();
                return;
            }
            if (act === 'person-filter') {
                assigneeFilter = extra === 'all' || w().members.some(m => m.id === extra) ? extra : 'all';
                render();
                return;
            }
            if (act === 'cust-no') {
                const form = document.getElementById('cust-approve');
                showModal('Nej tack till arbetet?', '<p>Verkstaden gör inte arbetet och kontaktar dig om vad som händer nu. Du kan också skriva varför i rutan Fråga verkstaden.</p>', () => { closeModal(); customerDecision(form, 'no'); }, 'Ja, säg nej');
                return;
            }
            if (act === 'cust-preview-exit') {
                customerPreview = '';
                custThanks = false; custSigned = '';
                render();
                window.scrollTo(0, 0);
                return;
            }
            const j = getJob(id), t = tid ? getTask(j, tid) : null;
            switch (act) {
                case 'cust-reply':
                    customerReply(j);
                    break;
                case 'hint-keep':
                case 'hint-drop':
                    mutate((cw, a) => D.answerHint(cw, a, id, extra, act === 'hint-keep'), act === 'hint-keep' ? 'Sparad som anteckning.' : 'Förslaget visas inte igen.');
                    break;
                case 'note-new':
                    noteDialog(j);
                    break;
                case 'note-edit':
                    noteDialog(j, extra);
                    break;
                case 'note-remove':
                    noteRemove(j, extra);
                    break;
                case 'notes-open': {
                    const key = j.id + ':notes';
                    folds[key] = true;
                    render();
                    document.querySelector(`[data-fold="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                    break;
                }
                case 'cust-link':
                    smsDialog(j.id);
                    break;
                case 'msg-sms':
                    smsDialog(j.id, extra);
                    break;
                case 'photo-show':
                    photoShowDialog(j, extra);
                    break;
                case 'cust-phoned':
                    closeModal();
                    mutate((cw, a) => D.answeredElsewhere(cw, a, j.id), 'Frågan är markerad som besvarad.');
                    break;
                case 'cust-preview':
                    customerPreview = commit((cw, a) => D.shareToken(cw, a, j.id));
                    custThanks = false; custSigned = '';
                    closeModal();
                    render();
                    window.scrollTo(0, 0);
                    break;
                case 'sms-copy': {
                    const f = el.closest('form');
                    try {
                        await navigator.clipboard.writeText(f.elements.text.value);
                    }
                    catch {
                        f.elements.text.select();
                        toast('Markera texten och kopiera den.', true);
                        break;
                    }
                    smsDone(j.id, extra, f.elements.phone.value, 'copy');
                    break;
                }
                case 'edit-job':
                    editJob(j);
                    break;
                case 'add-task':
                    addTask(j, extra);
                    break;
                case 'decision':
                    decision(j, tid);
                    break;
                case 'answer':
                    quickAnswer(j, tid, extra);
                    break;
                case 'assign':
                    assign(j, t);
                    break;
                case 'case':
                    caseDialog(j);
                    break;
                case 'contact':
                    contact(j, extra);
                    break;
                case 'followup':
                    followup(j, extra);
                    break;
                case 'copy-followup':
                    await copyText(`Hej,\nVi följer upp skadeärende ${j.case.number} för ${j.reg}. Kan ni återkomma med besked om aktuell åtgärd, betalningsgrund och eventuell komplettering?\nMed vänlig hälsning\n${D.owner(w()).name}, ${w().name}`);
                    break;
                case 'task-start':
                    mutate((cw, a) => D.transition(cw, localActor(a, extra), id, tid, 'running'), 'Momentet startat.');
                    break;
                case 'task-done':
                    mutate((cw, a) => D.transition(cw, localActor(a, extra), id, tid, 'done'), `Bra! ${t.name} är klar.`);
                    break;
                case 'task-problem':
                    { /* K12: the window says that the job is paused and who is told. K10: big buttons for the employee. */
                    const worker = role === 'employee' || !!extra, lead = D.owner(w()).name;
                    showModal('Anmäl ett problem', `<p class="small muted" style="margin-bottom:12px">${esc(j.car)} · ${esc(j.reg)} · ${esc(t.name)}</p>${field('Vad hindrar arbetet?', textArea('reason', '', 'required'), true)}<p class="muted" style="margin-top:10px">${worker ? `Jobbet pausas och ${esc(lead)} får veta.` : 'Momentet pausas tills problemet är löst.'}</p>`, fd => formCommit((cw, a) => D.transition(cw, localActor(a, extra), id, tid, 'paused', formValue(fd, 'reason')), worker ? `Skickat till ${lead}. Jobbet är pausat.` : 'Problemet är sparat. Momentet är pausat.'), 'Skicka', worker ? { cls: 'worker-form' } : {}); }
                    break;
                case 'clear-problem':
                    problemClear(j, t);
                    break;
                case 'revise':
                    showModal('Ändra omfattning', `${fields([field('Ny omfattning', input('name', t.name, 'text', 'required'), true), field('Orsak', textArea('reason', '', 'required'), true)])}<div class="notice">${ic('lock', 'sm')} Tidigare klartecken gäller inte den nya omfattningen.</div>`, fd => formCommit((cw, a) => D.revise(cw, a, id, tid, formValue(fd, 'name'), formValue(fd, 'reason')), 'Omfattningen ändrad. Nya besked krävs.'));
                    break;
                case 'report':
                    reportDialog(j, tid, extra);
                    break;
                case 'photo':
                    photoDialog(j, extra);
                    break;
                case 'delete-photo':
                    showModal('Ta bort foto', '<p>Vill du ta bort fotot från jobbet?</p>', async () => { formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, id); D.ensure(!x.supplements.some(s => s.photoId === extra), 'Bilden hör till en tilläggsrapport.'); x.photos = x.photos.filter(p => p.id !== extra); D.note(cw, x, a, 'Foto borttaget.'); }, 'Foto borttaget.'); await S.remove(w().id, extra).catch(() => { }); }, 'Ta bort foto');
                    break;
                case 'price':
                    priceDialog(j);
                    break;
                case 'part':
                    showModal('Registrera reservdel', fields([field('Reservdel', input('name', '', 'text', 'required')), field('Berört moment', select('taskId', activeTasks(j).map(t => [t.id, t.name]), '')), field('Status', select('status', [['waiting', 'Väntar'], ['ordered', 'Beställd'], ['received', 'Mottagen']], 'ordered'))]), fd => formCommit((cw, a) => { D.requireAdmin(cw, a); const x = D.scopedJob(cw, id), p = Object.fromEntries(fd), t = D.scopedTask(x, p.taskId); D.ensure(!D.closed(x) && !D.finished(t) && p.name.trim(), 'Välj öppet moment och reservdel.'); x.parts.push({ id: D.uid(), ...p }); if (t.status === 'running' && p.status !== 'received') {
                        t.status = 'paused';
                        t.problem = 'Reservdel saknas – bedöm återstart.';
                    } D.note(cw, x, a, 'Reservdel registrerad: ' + p.name); }));
                    break;
                case 'part-received':
                    partReceived(j, extra);
                    break;
                case 'qc':
                    qcDialog(j);
                    break;
                case 'deliver':
                    deliver(j);
                    break;
                case 'invoice':
                    invoice(j);
                    break;
                case 'unpaid':
                    showModal('Ångra betalning', `<p>${esc(j.reg)} · ${esc(j.car)}: ${esc(D.paidText(j))}. Ska jobbet räknas som obetalt igen?</p>`, () => formCommit((cw, a) => D.unsetPaid(cw, a, j.id), 'Betalningen är ångrad.'), 'Ångra betalning');
                    break;
                case 'paid':
                    paidDialog(j);
                    break;
                case 'close-job':
                    showModal('Avsluta utan reparation', `<p style="margin-bottom:12px">Öppna reparationsmoment avbryts. Redan utfört arbete och historik bevaras. Hantera eventuella återstående ekonomiska eller säkerhetsmässiga frågor utanför demon.</p>${field('Orsak till avslut', textArea('reason', '', 'required'), true)}`, fd => formCommit((cw, a) => D.setStage(cw, a, id, 'closed', { reason: formValue(fd, 'reason') }), 'Jobbet är avslutat utan reparation.'), 'Avsluta utan reparation');
                    break;
                default: throw Error('Åtgärden är inte tillgänglig.');
            }
        }
        catch (e) {
            toast(e.message, true);
        }
    }
    function renderComponents() {
        const demo = state.workspaces[0];
        const job = id => D.scopedJob(demo, id);
        const statuses = [
            ['bmw', 'Alla klartecken finns. Delar, person och plats är lediga.'],
            ['kia', 'Någon arbetar på bilen nu.'],
            ['audi', 'Ett svar, en del eller en person saknas. Skriv alltid vilket.'],
            ['ford', 'Ett svar har blivit nej, eller någon har anmält ett problem.'],
            ['toyota', 'Inget arbete kvar.'],
            ['hyundai', 'Arbetsordern är inte färdig.'],
        ];
        const approvals = [['bmw', 'b-body'], ['bmw', 'b-paint'], ['vw', 'vw-extra']];
        const colors = [
            ['Marin', '--nav', '#13303D'], ['Persika', '--orange', '#FFB066'], ['Text', '--ink', '#14262F'],
            ['Förklaring', '--muted', '#3D4E58'], ['Bakgrund', '--paper', '#EDEAE3'], ['Linje', '--line', '#D5DEDE'],
        ];
        document.title = 'Komponenter – TarTek';
        document.body.classList.add('components-page');
        app.innerHTML = `<main class="components-sheet">
            <header class="components-header"><h1>Komponenter</h1><a href="?">Öppna demon ${ic('arrow', 'sm')}</a></header>
            <section aria-labelledby="sample-status">
                <h2 id="sample-status">Status. Samma ord i alla vyer</h2>
                <dl class="component-rows component-status">
                    ${statuses.map(([id, description]) => `<div><dt>${statusBadge(D.displayStatus(demo, job(id)))}</dt><dd>${esc(description)}</dd></div>`).join('')}
                </dl>
            </section>
            <section aria-labelledby="sample-approvals">
                <h2 id="sample-approvals">Tre klartecken per moment</h2>
                <div class="component-approvals">${approvals.map(([id, task]) => approvalsMini(D.scopedTask(job(id), task), true)).join('')}</div>
            </section>
            <section aria-labelledby="sample-vehicle">
                <h2 id="sample-vehicle">Bilen. Färg, modell, regnummer</h2>
                <div class="component-examples">${vehicle(job('toyota'))}${vehicle(job('bmw'))}</div>
                <div class="component-vehicle">${vehicle(job('vw'), 'card')}</div>
            </section>
            <section aria-labelledby="sample-color">
                <h2 id="sample-color">Bilens färg. Väljs i Nytt jobb</h2>
                ${colorPicker('', 'sample-color')}
            </section>
            <section aria-labelledby="sample-button">
                <h2 id="sample-button">Knappar</h2>
                <div class="component-examples">
                    <span class="btn accent component-start">${ic('play', 'sm')} Starta jobbet</span>
                    <span class="btn primary">Spara svar</span>
                    <span class="btn">${ic('phone', 'sm')} Ring Johan</span>
                    <span class="btn ghost">Ändra</span>
                </div>
            </section>
            <section aria-labelledby="sample-text">
                <h2 id="sample-text">Text. Inter</h2>
                <dl class="component-rows component-type">
                    <div><dt class="component-title">Sidrubrik</dt><dd>30 px, fet</dd></div>
                    <div><dt class="vehicle-model">Bilens namn</dt><dd>19 px i listor, 29–34 px överst, fet</dd></div>
                    <div><dt class="component-action">Vad som ska göras</dt><dd>18 px i listor, 21–24 px överst</dd></div>
                    <div><dt>Brödtext</dt><dd>17 px</dd></div>
                    <div><dt class="small muted">Förklaring</dt><dd>16 px</dd></div>
                </dl>
            </section>
            <section aria-labelledby="sample-palette">
                <h2 id="sample-palette">Färger</h2>
                <dl class="component-palette">${colors.map(([label, variable, hex]) => `<div><dt><span style="background:var(${variable})"></span>${label}</dt><dd>${hex}</dd></div>`).join('')}</dl>
            </section>
        </main>`;
    }

    if (showComponents) {
        renderComponents();
        return;
    }
    document.querySelector('#toast').addEventListener('click', e => { if (e.target.closest('[data-toast-close]')) { document.querySelector('#toast').className = ''; return; } if (e.target.closest('[data-undo]')) { clearTimeout(toastTimer); document.querySelector('#toast').className = ''; undoLast(); } });
    document.addEventListener('click', e => { const sms = e.target.closest('a[data-sms]');
        if (sms) {
            const phone = sms.closest('form')?.elements.phone?.value || '';
            setTimeout(() => smsDone(sms.dataset.id, sms.dataset.sms, phone, 'sms'));
            return;
        }
        const el = e.target.closest('[data-act]');
        for (const m of document.querySelectorAll('details.more-menu[open]'))
            if (!m.contains(e.target) || (el && m.contains(el)))
                m.open = false;
        const reveal = e.target.closest('[data-reveal]');
        if (reveal) {
            const box = reveal.closest('form')?.querySelector('.' + reveal.dataset.reveal);
            if (box) {
                box.hidden = false;
                reveal.hidden = true;
                box.querySelector('input, textarea')?.focus();
            }
            return;
        }
        if (el && !el.disabled) {
        e.preventDefault();
        dispatch(el);
    } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape')
        for (const m of document.querySelectorAll('details.more-menu[open]')) {
            m.open = false;
            m.querySelector('summary')?.focus();
        } });
    document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-act]')) {
        e.preventDefault();
        dispatch(e.target);
    } });
    document.addEventListener('input', e => { if (e.target.id === 'job-search') {
        query = e.target.value;
        const results = document.querySelector('#job-results');
        if (results)
            results.innerHTML = jobRows();
    } if (e.target.form?.classList.contains('quick-answer'))
        updateAnswer(e.target.form);
    const smsLink = e.target.form?.querySelector('a[data-sms]');
    if (smsLink)
        smsLink.href = smsHref(e.target.form.elements.phone.value, e.target.form.elements.text.value); });
    document.addEventListener('change', e => { if (e.target.matches?.('#modal select[data-map]')) importRemap(e.target); });
    document.addEventListener('change', e => { const x = e.target; if (x.name === 'role' && x.form?.querySelector('.app-choice'))
        x.form.querySelector('.app-choice').hidden = x.value === 'admin';
    if (x.form?.classList.contains('quick-answer'))
        updateAnswer(x.form); switch (x.dataset.change) {
        case 'workspace':
            changeWorkspace(x.value);
            return;
        case 'role':
            changeRole(x.value);
            return;
        case 'preview':
            previewEmployee = x.value;
            render();
            return;
        case 'filter':
            filter = x.value;
            render();
            return;
        case 'assignee-filter':
            assigneeFilter = x.value;
            render();
            return;
        case 'plan-date':
            if (x.value)
                planDate = x.value;
            render();
            return;
        case 'module':
            mutate((cw, a) => D.toggleModule(cw, a, x.dataset.extra, x.checked), 'Arbetsområdena är sparade.');
            render();
            return;
    } if (x.closest('#dialog-form') && x.name === 'area') {
        const f = x.form;
        if (f.elements.template) {
            const ar = x.value;
            refill(f, 'template', [['', 'Välj mall (valfritt)'], ...(w().templates[ar] || D.MODULES[ar].templates).map(n => [n, n])]);
            refill(f, 'resource', [['', 'Ingen resurs'], ...w().resources.filter(r => r.area === ar).map(r => [r.id, r.name])]);
        }
    } if (x.closest('#dialog-form') && x.name === 'template' && x.value)
        x.form.elements.name.value = x.value; });
    document.addEventListener('submit', async (e) => { if (e.target.id === 'cust-approve') {
        e.preventDefault();
        customerDecision(e.target, 'yes');
        return;
    } if (e.target.id === 'cust-form') {
        e.preventDefault();
        customerSend(e.target);
        return;
    } if (e.target.id === 'chat-form') {
        e.preventDefault();
        ask(new FormData(e.target).get('question'));
        return;
    } if (e.target.id !== 'dialog-form')
        return; e.preventDefault(); if (!modalHandler)
        return; const form = e.target, error = form.querySelector('.form-error'), submit = form.querySelector('button[type=submit]'); error.classList.remove('show'); submit.disabled = true; const handler = modalHandler; try {
        await handler(new FormData(form));
        closeModal();
    }
    catch (err) {
        error.textContent = err.message;
        error.classList.add('show');
        error.scrollIntoView({ block: 'nearest' });
    }
    finally {
        submit.disabled = false;
    } });
    modal.addEventListener('close', () => { /* The close signal can arrive after the next window has already opened; that window keeps its Spara. */
        if (!modal.open) { micStop(); modalHandler = null; modalLocked = false;
            /* The button that opened the window may have been redrawn, or the page turned, while it was open. */
            const page = pageKey();
            setTimeout(() => { if (modal.open || (document.activeElement !== document.body && document.activeElement?.checkVisibility?.())) return; if (focusPage !== null && focusPage !== page) focusHeading(); else focusBack(modalOpener); focusPage = pageKey(); }); }
        /* Closed with a button or Esc: take the window's place in the history away too. */
        if (closeFromPop)
            closeFromPop = false;
        else if (history.state?.modal && history.state.href === location.href) {
            skipPop++;
            history.back();
        }
        setTimeout(noticeCheck); });
    addEventListener('popstate', e => {
        if (skipPop) {
            skipPop--;
            if (pushAfterBack && modal.open)
                history.pushState({ ...(history.state || {}), modal: true, href: location.href }, '');
            pushAfterBack = false;
            if (!modal.open)
                track();
            return;
        }
        if (modal.open) {
            if (modalLocked) {
                history.pushState({ ...(history.state || {}), modal: true, href: location.href }, '');
                return;
            }
            closeFromPop = true;
            closeModal();
            const s = e.state;
            if (!s?.tartek || (s.view === view && s.jobId === jobId))
                return;
        }
        const s = e.state;
        if (!s?.tartek || onCustomerPage())
            return;
        if (s.view === 'job' && s.from?.view && s.from.view !== 'job') jobFrom = s.from.view;
        view = s.view;
        jobId = s.jobId || '';
        settingKey = s.sub || '';
        if (view === 'job' && !w().jobs.some(j => j.id === jobId)) {
            view = role === 'admin' ? 'jobs' : 'mine';
            jobId = '';
        }
        render();
        window.scrollTo(0, scrollMemo && scrollMemo.view === view ? scrollMemo.y : 0);
    });
    modal.addEventListener('cancel', e => { if (modalLocked) e.preventDefault(); });
    addEventListener('hashchange', () => { custThanks = false; custSigned = ''; closeModal(); render(); window.scrollTo(0, 0); });
    /* A message written in another tab, for example on the customer's page, shows up here without a reload. */
    addEventListener('storage', e => { if (e.key !== S.KEY || !e.newValue)
        return; const fresh = S.read(); if (!usable(fresh))
        return; addCustomerContact(fresh); state = fresh; if (view === 'job' && !w().jobs.some(j => j.id === jobId))
        view = role === 'admin' ? 'overview' : 'mine'; render(); });
    document.addEventListener('toggle', e => { if (e.target.matches?.('details[data-fold]'))
        folds[e.target.dataset.fold] = e.target.open; }, true);
    if (typeof matchMedia === 'function')
        matchMedia('(max-width: 820px)').addEventListener?.('change', () => { if (['overview', 'job'].includes(view) && !modal.open)
            render(); });
    /* Swipe back from the left edge. Safari and Android have their own back gesture, which goes through the history above.
       The app saved to the iPhone home screen has none, so there the app follows the finger itself: an arrow comes in from the edge, and letting go past it goes back one step or closes the window. */
    const swipeHome = () => navigator.standalone === true || document.documentElement.dataset.swipe === 'on';
    let swipe = null;
    const swipeHint = document.createElement('div');
    swipeHint.className = 'swipe-back';
    swipeHint.setAttribute('aria-hidden', 'true');
    swipeHint.innerHTML = ic('back');
    document.body.append(swipeHint);
    const SWIPE_EDGE = 28, SWIPE_GO = 80;
    document.addEventListener('touchstart', e => {
        swipe = null;
        if (!swipeHome() || e.touches.length !== 1 || e.touches[0].clientX > SWIPE_EDGE || (modal.open && modalLocked))
            return;
        if (!modal.open && (onCustomerPage() || (history.state?.depth || 0) < 1))
            return;
        (modal.open ? modal : document.body).append(swipeHint);
        swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, on: false, t: Date.now() };
    }, { passive: true });
    document.addEventListener('touchmove', e => {
        if (!swipe)
            return;
        const dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
        if (!swipe.on) {
            if (Math.abs(dy) > 12 && Math.abs(dy) > dx) { swipe = null; return; }
            if (dx < 10)
                return;
            swipe.on = true;
        }
        e.preventDefault();
        swipe.dx = Math.max(0, dx);
        const p = Math.min(1, swipe.dx / SWIPE_GO);
        swipeHint.style.transform = `translate(${Math.min(swipe.dx, SWIPE_GO) * .6 - 44}px, -50%) scale(${.7 + p * .3})`;
        swipeHint.classList.add('show');
        swipeHint.classList.toggle('ready', p >= 1);
    }, { passive: false });
    const swipeEnd = cancel => {
        if (!swipe)
            return;
        const fast = swipe.dx > 40 && swipe.dx / Math.max(1, Date.now() - swipe.t) > .5, go = !cancel && swipe.on && (swipe.dx >= SWIPE_GO || fast);
        swipe = null;
        swipeHint.classList.remove('show', 'ready');
        swipeHint.style.transform = '';
        if (go)
            goBack();
    };
    document.addEventListener('touchend', () => swipeEnd(false));
    document.addEventListener('touchcancel', () => swipeEnd(true));
    try {
        if (!S.read())
            S.save(state);
    }
    catch {
        S.useMemory('Webbläsaren tillåter inte lokal lagring. Du kan prova demon, men ändringar sparas inte mellan besök.');
    }
    /* Automatic update. The demo site marks each file with ?v=<version>. When the app opens or comes back to the screen it asks
       for the page again, bypassing the cache, and reloads itself if a file has a new version. It never reloads while a window
       is open or the assistant is listening, so nothing typed is lost; it tries again next time. Without ?v= (local copy,
       standalone demo) nothing happens. */
    const versions = html => [...html.matchAll(/(?:src|href)="([^"]*\?v=[^"]*)"/g)].map(m => m[1]).sort().join(' ');
    const mine = [...document.querySelectorAll('script[src], link[rel=stylesheet]')].map(e => e.getAttribute('src') || e.getAttribute('href')).filter(x => x.includes('?v=')).sort().join(' ');
    let lastCheck = 0;
    async function checkUpdate() {
        if (!mine || !navigator.onLine || Date.now() - lastCheck < 10000) return;
        lastCheck = Date.now();
        try {
            const res = await fetch(location.pathname, { cache: 'reload' });
            if (!res.ok) return;
            const fresh = versions(await res.text());
            if (!fresh || fresh === mine) return;
            if (modal.open || recog || document.activeElement?.matches?.('input, textarea, select')) { lastCheck = 0; return; }
            if (sessionStorage.getItem('tartek-uppdaterad') === fresh) return; /* already reloaded for this version once: no loop */
            sessionStorage.setItem('tartek-uppdaterad', fresh);
            location.reload();
        } catch { /* offline or blocked: try again next time */ }
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
    setInterval(checkUpdate, 30 * 60000);
    setTimeout(checkUpdate, 3000);
    render();
})();
