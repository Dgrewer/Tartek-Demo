/* TarTek: shared domain rules. No company-specific names or demo data here. */
(function (root) {
    'use strict';
    const MODULES = Object.freeze({ core: { name: 'Allmänt', templates: ['Allmänt arbete'] }, tyres: { name: 'Däck', templates: ['Hjulskifte', 'Däckreparation', 'Balansering'] }, mechanic: { name: 'Mekanik', templates: ['Felsökning', 'Service', 'Återmontering'] }, body: { name: 'Kaross', templates: ['Riktning', 'Plåtarbete', 'Skadebedömning'] }, paint: { name: 'Lackering', templates: ['Lackförberedelse', 'Lackering'] }, insurance: { name: 'Försäkringshantering', templates: [] } });
    /* The three go-aheads, named by what they allow: the work may be done, it will be paid, it is ordered. */
    const LABEL = { action: 'Får göras', payment: 'Betalning', order: 'Beställning' };
    const CAR_COLORS = Object.freeze({
        white: ['Vit', '#FFFFFF'], silver: ['Silver', '#BCC3C7'], gray: ['Grå', '#6D767B'],
        black: ['Svart', '#15181A'], blue: ['Blå', '#1F5FA8'], red: ['Röd', '#B3201F'],
        green: ['Grön', '#2E6B47'], brown: ['Brun', '#6B4A33'], beige: ['Beige', '#D9C7A3'],
        yellow: ['Gul', '#F2C230'],
    });
    const carColor = value => Object.hasOwn(CAR_COLORS, value) ? value : '';
    const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
    const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const now = () => new Date().toISOString();
    const closed = j => ['delivered', 'invoiced', 'closed'].includes(j.stage);
    const finished = t => ['done', 'cancelled'].includes(t.status);
    const admin = (w, actor) => actor?.role === 'admin' && w.members.some(m => m.id === actor.id && m.role === 'admin');
    /* The owner is a workshop lead who cannot be made a worker. Only the owner adds or changes other leads. */
    const owner = w => w.members.find(m => m.owner && m.role === 'admin') || w.members.find(m => m.role === 'admin');
    const leads = w => w.members.filter(m => m.role === 'admin');
    const isOwner = (w, a) => admin(w, a) && owner(w)?.id === a.id;
    const requireAdmin = (w, a) => { if (!admin(w, a))
        throw Error('Endast en arbetsledare får göra detta.'); };
    const requireOwner = (w, a) => { if (!isOwner(w, a))
        throw Error('Endast ägaren får lägga till eller ändra arbetsledare.'); };
    const scopedJob = (w, id) => { const j = w.jobs.find(j => j.id === id); if (!j)
        throw Error('Jobbet finns inte i den här arbetsplatsen.'); return j; };
    const scopedTask = (j, id) => { const t = j.tasks.find(t => t.id === id); if (!t)
        throw Error('Momentet hör inte till jobbet.'); return t; };
    const member = (w, id) => w.members.find(m => m.id === id);
    const ensure = (condition, message) => { if (!condition)
        throw Error(message); };
    const note = (w, j, a, text) => { j.history.unshift({ at: now(), actor: member(w, a.id)?.name || 'Arbetsledare', text }); };
    const taskName = (j, id) => j.tasks.find(t => t.id === id)?.name || 'Tidigare moment';
    const necessary = t => t.payer === 'insurance' ? ['action', 'payment', 'order'] : ['payment', 'order'];
    const approved = (t, key) => { const a = t.approvals[key]; return !!(a && a.version === t.version && a.decision === 'yes' && a.source?.trim() && a.ref?.trim() && a.date && a.date <= day() && (key !== 'payment' || a.terms?.trim())); };
    const hasRejection = t => necessary(t).some(k => t.approvals[k]?.version === t.version && ['no', 'withdrawn'].includes(t.approvals[k].decision));
    function approval(w, j, t) {
        if (j.stage === 'closed' || t.status === 'cancelled')
            return { code: 'no', reason: 'Uppdraget är avslutat.' };
        if (t.area !== 'core' && !w.modules.includes(t.area))
            return { code: 'wait', reason: 'Arbetsområdet är inte aktivt.' };
        if (t.payer === 'insurance' && !w.modules.includes('insurance'))
            return { code: 'wait', reason: 'Försäkringshantering är inte aktiv.' };
        if (hasRejection(t))
            return { code: 'no', reason: 'Besked har avslagits eller återtagits.' };
        const missing = necessary(t).filter(k => !approved(t, k));
        return missing.length ? { code: 'wait', reason: missing.map(k => LABEL[k]).join(', ') + ' saknar klartecken.', missing } : { code: 'go', reason: 'Dokumenterade klartecken finns.' };
    }
    function readiness(w, j, t) {
        const a = approval(w, j, t);
        if (a.code !== 'go')
            return { ...a, ready: false };
        if (closed(j))
            return { ...a, ready: false, reason: 'Jobbet är avslutat.' };
        if (j.stage === 'draft')
            return { ...a, ready: false, reason: 'Arbetsordern behöver kompletteras.' };
        if (t.status === 'done' || t.status === 'cancelled')
            return { ...a, ready: false, reason: 'Momentet är avslutat.' };
        const dep = t.deps.find(id => j.tasks.find(x => x.id === id)?.status !== 'done');
        if (dep)
            return { ...a, ready: false, reason: 'Inväntar ' + taskName(j, dep) + '.' };
        if (t.problem)
            return { ...a, ready: false, reason: t.problem };
        const part = j.parts.find(p => p.status !== 'received' && p.taskId === t.id);
        if (part)
            return { ...a, ready: false, reason: 'Inväntar ' + part.name + '.' };
        if (t.resource && w.jobs.some(x => x.id !== j.id ? x.tasks.some(y => y.resource === t.resource && y.status === 'running') : x.tasks.some(y => y.id !== t.id && y.resource === t.resource && y.status === 'running')))
            return { ...a, ready: false, reason: 'Resursen används just nu.' };
        if (w.jobs.some(x => x.tasks.some(y => y.id !== t.id && y.assignee === t.assignee && y.status === 'running')))
            return { ...a, ready: false, reason: 'Medarbetaren har ett annat pågående moment.' };
        return { ...a, ready: true, reason: 'Startklar' };
    }
    const DISPLAY_STATUS = {
        stopped: { label: 'Stoppad', icon: 'stop' },
        running: { label: 'Pågår', icon: 'tool' },
        ready: { label: 'Kan startas', icon: 'play' },
        waiting: { label: 'Väntar', icon: 'clock' },
        done: { label: 'Klar', icon: 'check' },
        draft: { label: 'Utkast', icon: 'edit' },
    };
    function displayStatus(w, j, t) {
        function status(code, reason = '') {
            return { code, ...DISPLAY_STATUS[code], reason };
        }
        if (j.stage === 'closed' || t?.status === 'cancelled')
            return null;
        if (j.stage === 'draft')
            return status('draft', 'Jobbet behöver kompletteras.');
        if (closed(j) || t?.status === 'done')
            return status('done');
        if (!t) {
            const moments = j.tasks.filter(x => !finished(x))
                .map(task => ({ ...displayStatus(w, j, task), task }));
            const current = Object.keys(DISPLAY_STATUS)
                .map(code => moments.find(x => x.code === code)).find(Boolean);
            if (!current)
                return j.tasks.length ? status('done') : status('draft', 'Lägg till ett moment.');
            const waiting = moments.find(x => x.code === 'waiting' && x.task !== current.task);
            return { ...current, waiting: waiting ? `${waiting.task.name}: ${waiting.reason}` : '' };
        }
        if (hasRejection(t))
            return status('stopped', t.payer === 'insurance' ? 'Försäkringen eller beställaren har ändrat sitt besked.' : 'Beställaren har sagt nej eller tagit tillbaka sitt svar.');
        if (t.problem)
            return status('stopped', t.problem);
        if (t.status === 'running')
            return status('running');
        const result = readiness(w, j, t);
        if (result.ready)
            return status('ready');
        if (result.missing?.includes('order'))
            return status('waiting', `Väntar på beställning från ${j.customer || 'kunden'}.`);
        if (result.missing?.includes('payment'))
            return status('waiting', t.payer === 'insurance' ? 'Väntar på svar om betalning från försäkringen.' : 'Väntar på besked om pris och betalning från kunden.');
        if (result.missing?.includes('action'))
            return status('waiting', 'Väntar på svar om arbetet från försäkringen.');
        return status('waiting', result.reason);
    }
    function permitted(w, a, t) { return admin(w, a) || (a?.role === 'employee' && member(w, a.id)?.role === 'employee' && t.assignee === a.id); }
    function transition(w, a, jid, tid, to, reason = '') {
        const j = scopedJob(w, jid), t = scopedTask(j, tid);
        ensure(permitted(w, a, t), 'Momentet är inte tilldelat dig.');
        ensure(!closed(j), 'Jobbet är avslutat.');
        if (to === 'running') {
            ensure(['waiting', 'paused'].includes(t.status), 'Momentet kan inte startas från detta läge.');
            const r = readiness(w, j, t);
            ensure(r.ready, r.reason);
            t.status = 'running';
            t.started = now();
        }
        else if (to === 'done') {
            ensure(t.status === 'running', 'Momentet måste först startas.');
            const r = readiness(w, j, t);
            ensure(r.ready, r.reason);
            t.status = 'done';
            t.problem = '';
            t.doneAt = now();
            if (t.started)
                t.loggedMinutes = (t.loggedMinutes || 0) + Math.max(1, Math.round((Date.now() - Date.parse(t.started)) / 60000));
        }
        else if (to === 'paused') {
            ensure(!finished(t), 'Momentet är avslutat.');
            ensure(reason.trim(), 'Beskriv vad som hindrar arbetet.');
            t.status = 'paused';
            t.problem = reason.trim();
        }
        else
            throw Error('Ogiltig statusändring.');
        note(w, j, a, `${t.name}: ${to === 'running' ? 'startad' : to === 'done' ? 'klar' : 'pausad – ' + reason}`);
        if (to === 'paused')
            toLead(w, a, j, 'event', `Problem anmält av ${member(w, a.id)?.name || 'medarbetare'}`, `${t.name}: ${reason.trim()}`, { taskId: t.id });
        return j;
    }
    function makeTask(w, input) {
        ensure(input.name?.trim(), 'Ange ett arbetsmoment.');
        ensure(input.area === 'core' || (w.modules.includes(input.area) && input.area !== 'insurance'), 'Arbetsområdet är inte aktivt.');
        ensure(['private', 'insurance'].includes(input.payer), 'Välj betalare.');
        ensure(input.payer !== 'insurance' || w.modules.includes('insurance'), 'Aktivera försäkringshantering först.');
        ensure(member(w, input.assignee), 'Välj en ansvarig medarbetare.');
        ensure(Number.isFinite(Number(input.minutes || 60)) && Number(input.minutes || 60) > 0 && Number(input.minutes || 60) <= 720, 'Ange giltig tidsåtgång.');
        ensure(!input.resource || w.resources.some(r => r.id === input.resource && r.area === input.area), 'Ogiltig resurs.');
        return { id: uid(), name: input.name.trim(), area: input.area, kind: input.kind === 'prep' ? 'prep' : 'repair', payer: input.payer, version: 1, approvals: {}, status: 'waiting', assignee: input.assignee, date: input.date || day(), time: input.time || '08:00', minutes: Number(input.minutes) || 60, resource: input.resource || '', deps: input.deps || [], problem: '', loggedMinutes: 0 };
    }
    function addTask(w, a, jid, input) { requireAdmin(w, a); const j = scopedJob(w, jid); ensure(!closed(j), 'Jobbet är avslutat.'); ensure((input.deps || []).every(id => j.tasks.some(t => t.id === id)), 'Ogiltigt beroende.'); ensure(input.payer !== 'insurance' || j.case, 'Registrera ett försäkringsärende på jobbet först.'); const t = makeTask(w, input); j.tasks.push(t); if (j.stage === 'draft')
        j.stage = 'arrived'; j.qc = false; note(w, j, a, 'Nytt moment: ' + t.name + ' (inväntar egna besked).'); order(w, a, j, t.assignee, t.id, 'Nytt moment', `${t.name}.`); return t; }
    function recordDecision(w, a, jid, tids, data) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid);
        ensure(!closed(j), 'Jobbet är avslutat.');
        ensure(tids.length > 0, 'Välj vilka moment beskedet gäller.');
        ensure(data.ref?.trim() && data.source?.trim() && data.date, 'Ange källa, referens och datum.');
        ensure(data.date <= day(), 'Beskedets datum får inte ligga i framtiden.');
        ensure(['yes', 'no', 'withdrawn', 'pending'].includes(data.decision), 'Ogiltigt besked.');
        ensure(data.keys.length > 0 && data.keys.every(k => Object.hasOwn(LABEL, k)), 'Välj beskedstyp.');
        ensure(!data.keys.includes('payment') || data.decision !== 'yes' || data.terms?.trim(), 'Ange bekräftad betalnings- och prisgrund.');
        const ts = tids.map(id => scopedTask(j, id));
        ensure(ts.every(t => !finished(t)), 'Beskedet måste gälla ett öppet moment.');
        ensure(data.keys.every(k => ts.some(t => necessary(t).includes(k))), 'Vald beskedstyp gäller inte något av momenten.');
        for (const t of ts) {
            for (const k of data.keys) {
                if (!necessary(t).includes(k))
                    continue;
                const previous = t.approvals[k];
                t.approvals[k] = { version: t.version, decision: data.decision, ref: data.ref.trim(), source: data.source.trim(), date: data.date, terms: data.terms || '', registered: now(), actor: a.id };
                note(w, j, a, `${t.name} · ${LABEL[k]}: ${previous?.decision || 'saknas'} → ${data.decision} · ${data.source} · ${data.ref}${data.terms ? ' · ' + data.terms : ''}`);
            }
            if (t.status === 'running' && approval(w, j, t).code !== 'go') {
                t.status = 'paused';
                t.problem = 'Besked ändrat – arbetsledaren behöver bedöma säker återstart.';
                note(w, j, a, 'Pågående moment pausat efter ändrat besked.');
            }
        }
        if (j.case && ts.some(t => t.payer === 'insurance')) {
            j.case.lastContact = data.date;
            j.case.followup = data.followup || day(1);
            j.case.status = data.decision === 'no' ? 'Avslag registrerat' : data.decision === 'withdrawn' ? 'Ändrat besked' : data.decision === 'pending' ? 'Inväntar besked' : 'Besked registrerat';
            if (data.granted !== undefined && data.granted !== '' && data.decision === 'yes' && data.keys.includes('payment')) {
                const amount = Number(data.granted);
                ensure(Number.isFinite(amount) && amount >= 0, 'Ogiltigt beviljat belopp.');
                j.case.granted = amount;
                note(w, j, a, 'Beviljat belopp registrerat: ' + amount + ' kr.');
            }
        }
        return j;
    }
    function revise(w, a, jid, tid, name, reason) { requireAdmin(w, a); const j = scopedJob(w, jid), t = scopedTask(j, tid); ensure(!closed(j) && !finished(t), 'Endast öppna moment kan ändras.'); ensure(name.trim() && reason.trim(), 'Ange ny omfattning och orsak.'); const old = t.name; t.name = name.trim(); t.version++; t.status = 'paused'; t.problem = ''; j.qc = false; note(w, j, a, `Ändrad omfattning v${t.version}: ${old} → ${t.name}. ${reason}. Tidigare besked gäller inte ny version.`); order(w, a, j, t.assignee, t.id, 'Ändrad omfattning', `${old} → ${t.name}. ${reason.trim()}.`); }
    function clearProblem(w, a, jid, tid) { requireAdmin(w, a); const j = scopedJob(w, jid), t = scopedTask(j, tid); ensure(!closed(j) && !finished(t), 'Momentet är avslutat.'); ensure(t.problem, 'Inget hinder att kvittera.'); note(w, j, a, 'Hinder hanterat: ' + t.problem); t.problem = ''; }
    function report(w, a, jid, input) { const j = scopedJob(w, jid); ensure(!closed(j), 'Jobbet är avslutat.'); ensure(admin(w, a) || (a.role === 'employee' && j.tasks.some(t => permitted(w, a, t))), 'Du har inte detta jobb.'); ensure(input.text.trim(), 'Beskriv tilläggsskadan.'); const affected = input.pauseId ? scopedTask(j, input.pauseId) : null; if (affected)
        ensure(permitted(w, a, affected) && !finished(affected), 'Du får inte pausa momentet.'); const r = { id: uid(), text: input.text.trim(), photoId: input.photoId || '', at: now(), actor: a.id, status: 'new' }; j.supplements.unshift(r); if (affected) {
        affected.status = 'paused';
        affected.problem = 'Ny skada behöver bedömas.';
    } note(w, j, a, 'Stopp och fota: ' + r.text); toLead(w, a, j, 'event', `Ny skada anmäld av ${member(w, a.id)?.name || 'medarbetare'}`, r.text, { taskId: affected?.id || '' }); return r; }
    function convertSupplement(w, a, jid, sid, input) { requireAdmin(w, a); const j = scopedJob(w, jid), s = j.supplements.find(x => x.id === sid); ensure(s?.status === 'new', 'Tillägget är redan hanterat.'); const t = addTask(w, a, jid, input); s.status = 'reviewed'; s.taskId = t.id; return t; }
    function assign(w, a, jid, tid, values) { requireAdmin(w, a); const j = scopedJob(w, jid), t = scopedTask(j, tid); ensure(!closed(j) && !finished(t), 'Momentet är avslutat.'); ensure(member(w, values.assignee), 'Välj medarbetare.'); ensure(t.status !== 'running' || (values.assignee === t.assignee && values.resource === t.resource), 'Pausa pågående arbete innan ansvarig eller resurs ändras.'); ensure(!values.resource || w.resources.some(r => r.id === values.resource && r.area === t.area), 'Ogiltig resurs.'); ensure(values.date && values.time && Number(values.minutes) > 0 && Number(values.minutes) <= 720, 'Ange giltig planerad tid.'); const was = { assignee: t.assignee, plan: planOf(w, t) }; Object.assign(t, { assignee: values.assignee, date: values.date, time: values.time, minutes: Number(values.minutes), resource: values.resource }); note(w, j, a, 'Planering ändrad: ' + t.name + ' → ' + member(w, t.assignee).name + ', ' + t.date + ' ' + t.time);
        if (was.assignee !== t.assignee) {
            withdraw(w, was.assignee, j.id, t.id);
            info(w, a, j, was.assignee, 'Moment flyttat', `${t.name} görs nu av ${member(w, t.assignee).name}.`);
            order(w, a, j, t.assignee, t.id, 'Nytt moment', `${t.name}.`);
        }
        else if (was.plan !== planOf(w, t))
            order(w, a, j, t.assignee, t.id, 'Ändrad planering', `${t.name}: ${was.plan} → ${planOf(w, t)}.`); }
    function priceRisk(j) { const p = j.price; if (!p || !p.base || !p.forecast)
        return null; let margin = p.form === 'approx' ? Math.min(p.base * (p.percent || 0) / 100, p.cap ?? Infinity) : p.form === 'fixed' || p.form === 'ceiling' ? 0 : Infinity; if (!Number.isFinite(margin))
        return null; const limit = p.base + margin; return p.forecast > limit ? { level: 'high', text: 'Prognosen överstiger dokumenterad prisgräns.', limit } : margin > 0 && p.forecast >= p.base + margin * .8 ? { level: 'warn', text: 'Prognosen närmar sig prisgränsen.', limit } : null; }
    function canDeliver(j) { return !closed(j) && j.stage !== 'draft' && j.tasks.length > 0 && j.tasks.every(t => t.status === 'done') && !j.supplements.some(s => s.status === 'new') && j.qc; }
    function setStage(w, a, jid, to, data = {}) { requireAdmin(w, a); const j = scopedJob(w, jid); if (to === 'delivered') {
        ensure(canDeliver(j), 'Slutför samtliga moment, tillägg och kvalitetskontroll först.');
        j.stage = 'delivered';
        j.delivered = day();
        if (data.paid)
            j.paid = { date: day(), how: PAID_HOW[data.paid] ? data.paid : 'cash' };
    }
    else if (to === 'invoiced') {
        ensure(j.stage === 'delivered', 'Jobbet måste vara levererat.');
        ensure(data.ref?.trim(), 'Ange fakturareferens.');
        j.stage = 'invoiced';
        j.invoice = { ref: data.ref.trim(), date: day() };
    }
    else if (to === 'closed') {
        ensure(!closed(j) && data.reason?.trim(), 'Ange varför uppdraget avslutas.');
        j.stage = 'closed';
        if (j.case)
            j.case.status = 'Avslutat utan full reparation';
        for (const to of assignees(j)) {
            withdraw(w, to, j.id, null);
            info(w, a, j, to, 'Jobbet avslutat', `${j.car} ${j.reg} görs inte färdigt. ${data.reason.trim()}`);
        }
        for (const t of j.tasks)
            if (!finished(t))
                t.status = 'cancelled';
    }
    else
        throw Error('Ogiltig orderstatus.'); note(w, j, a, to === 'delivered' ? 'Levererad' + (j.paid ? '. ' + paidText(j) : '') : to === 'invoiced' ? 'Fakturerad: ' + data.ref : 'Avslutad utan full reparation: ' + data.reason); }
    /* Payment. Only a note of what the workshop knows: the app takes no payments. A job is paid at delivery (cash, card or Swish) or after the invoice. */
    const PAID_HOW = { invoice: 'Fakturan betald', cash: 'Betald kontant', card: 'Betald med kort eller Swish' };
    /* G4: the question comes the day after the invoice falls due. The terms are set under Inställningar, 30 days unless changed. */
    const PAY_DAYS = 30, PAY_DAYS_MAX = 90;
    const payDays = w => w?.settings?.payDays ?? PAY_DAYS;
    const dueDay = (j, w) => unpaid(j) ? addDays(j.invoice?.date || day(), payDays(w)) : null;
    const needsInvoice = j => j.stage === 'delivered' && !j.paid;
    const unpaid = j => j.stage === 'invoiced' && !j.paid;
    const paidText = j => j.paid ? (PAID_HOW[j.paid.how] || 'Betald') + ' ' + shortDay(j.paid.date) : '';
    /* The day to ask about an unpaid invoice: two weeks after it was sent. */
    const payAskDay = (j, w) => unpaid(j) ? addDays(dueDay(j, w), 1) : null;
    function setPaid(w, a, jid, how) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid);
        ensure(['delivered', 'invoiced'].includes(j.stage), 'Bilen måste vara utlämnad.');
        ensure(!j.paid, 'Jobbet är redan markerat som betalt.');
        ensure(Object.hasOwn(PAID_HOW, how), 'Välj hur kunden betalade.');
        j.paid = { date: day(), how };
        note(w, j, a, paidText(j));
    }
    /* G6: a wrong tap on Markera betald can be undone later. The history keeps both. */
    function unsetPaid(w, a, jid) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid);
        ensure(j.paid, 'Jobbet är inte markerat som betalt.');
        const was = paidText(j);
        delete j.paid;
        note(w, j, a, `Betalningen är ångrad (var: ${was}).`);
    }
    /* Reminders. Optional time of day: when it has passed and the app is open, the reminder pops up over the screen. The app cannot ring while it is closed. */
    const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
    const pad2 = n => String(n).padStart(2, '0');
    /* Local "YYYY-MM-DDTHH:MM", a number of minutes from now. */
    const stamp = (minutes = 0) => { const d = new Date(Date.now() + minutes * 60000); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
    const reminderWho = (w, r) => member(w, r.assignee) ? r.assignee : owner(w).id;
    const reminderAt = r => r.time ? r.date + 'T' + r.time : '';
    const dueAlarms = (w, personId, at = stamp()) => w.reminders.filter(r => !r.done && r.time && reminderWho(w, r) === personId && reminderAt(r) <= at).sort((a, b) => reminderAt(a).localeCompare(reminderAt(b)));
    function reminderGroups(w) {
        const t0 = day(), open = w.reminders.filter(r => !r.done).sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
        return { late: open.filter(r => r.date < t0), today: open.filter(r => r.date === t0), later: open.filter(r => r.date > t0), done: w.reminders.filter(r => r.done).slice(-10).reverse() };
    }
    function saveReminder(w, a, data) {
        requireAdmin(w, a);
        const text = String(data.text || '').trim(), time = String(data.time || '');
        ensure(text && member(w, data.assignee), 'Ange text och ansvarig.');
        ensure(/^\d{4}-\d\d-\d\d$/.test(data.date || ''), 'Ange ett datum.');
        ensure(!time || TIME_RE.test(time), 'Ange klockslaget som tt:mm.');
        if (data.jobId)
            scopedJob(w, data.jobId);
        const r = { id: uid(), text, date: data.date, assignee: data.assignee, done: false };
        if (data.jobId)
            r.jobId = data.jobId;
        if (time)
            r.time = time;
        w.reminders.push(r);
        return r;
    }
    /* Ready-made reminders: one tap fills in text, day and time, and all of it can be changed.
       Only what the app does not already remind about by itself: no "Fakturera" after delivery, no "Fråga om betalningen" after 14 days, no parts, insurance, customer replies or delivery. */
    const roundUp5 = (minutes) => { const [d, t] = stamp(minutes).split('T'); let [h, m] = t.split(':').map(Number); m = Math.ceil(m / 5) * 5; if (m === 60) { m = 0; h++; } return h > 23 ? [addDays(d, 1), '08:00'] : [d, `${pad2(h)}:${pad2(m)}`]; };
    /* Snabbval. Standardvalen kan döljas och egna kan läggas till; båda sparas på arbetsplatsen. */
    const DEFAULT_PRESETS = [
        { key: 'call', label: 'Ring kunden', scope: 'car', when: 'Om två timmar' },
        { key: 'pay', label: 'Påminn om betalning', scope: 'car', when: 'Om 7 dagar kl 09:00' },
        { key: 'invoice', label: 'Kolla att fakturan är skickad', scope: 'car', when: 'Imorgon kl 09:00' },
        { key: 'quote', label: 'Följ upp offerten', scope: 'car', when: 'Om 3 dagar' },
        { key: 'check', label: 'Boka efterkontroll', scope: 'car', when: 'Om 30 dagar' },
        { key: 'status', label: 'Uppdatera status i appen', scope: 'car', when: 'Idag kl 16:00' },
        { key: 'material', label: 'Beställ lack eller material', scope: 'general', when: 'Imorgon kl 08:00' },
        { key: 'supplier', label: 'Ring leverantören', scope: 'general', when: 'Imorgon kl 08:00' },
        { key: 'bill', label: 'Betala leverantörsfaktura', scope: 'general', when: 'Om 3 dagar kl 09:00' },
        { key: 'cash', label: 'Stäm av kassan', scope: 'general', when: 'Idag kl 17:00' },
        { key: 'service', label: 'Service på utrustning', scope: 'general', when: 'Om 7 dagar' }
    ];
    const PRESET_DAYS = { 0: 'Idag', 1: 'Imorgon', 3: 'Om 3 dagar', 7: 'Om 7 dagar', 30: 'Om 30 dagar' };
    const PRESET_LABEL_MAX = 40;
    const presetsHidden = w => w.presetsHidden || [], presetsCustom = w => w.presetsCustom || [];
    const presetWhen = c => PRESET_DAYS[c.days] + (c.time ? ' kl ' + c.time : '');
    function reminderPresets(w, j) {
        const hidden = new Set(presetsHidden(w)), out = [], add = (key, label, text, date, time = '') => { if (!hidden.has(key)) out.push({ key, label, text, date: time && date + 'T' + time <= stamp() ? addDays(date, 1) : date, time }); }; /* A time today that has already passed moves to tomorrow. */
        const car = j && `${j.reg} ${j.car}`;
        if (j) {
            const cust = j.customer || 'kunden', handedOver = ['delivered', 'invoiced'].includes(j.stage);
            const [d2, t2] = roundUp5(120);
            add('call', 'Ring kunden', `Ring ${cust} om ${car}.`, d2, t2);
            if (j.stage === 'delivered' && !j.paid) /* G8: once invoiced, the app asks about the payment itself. */
                add('pay', 'Påminn om betalning', `Påminn ${cust} om betalningen för ${car}.`, day(7), '09:00');
            if (!closed(j))
                add('invoice', 'Kolla att fakturan är skickad', `Kolla att fakturan för ${car} är skickad.`, day(1), '09:00');
            if (!closed(j))
                add('quote', 'Följ upp offerten', `Följ upp offerten till ${cust} för ${car}.`, day(3));
            if (handedOver)
                add('check', 'Boka efterkontroll', `Boka efterkontroll med ${cust} för ${car}.`, day(30));
            add('status', 'Uppdatera status i appen', `Uppdatera status för ${car} i appen.`, day(), '16:00');
        }
        else {
            add('material', 'Beställ lack eller material', 'Beställ lack eller material.', day(1), '08:00');
            add('supplier', 'Ring leverantören', 'Ring leverantören.', day(1), '08:00');
            add('bill', 'Betala leverantörsfaktura', 'Betala leverantörsfakturan.', day(3), '09:00');
            add('cash', 'Stäm av kassan', 'Stäm av kassan: kontant och Swish.', day(), '17:00');
            add('service', 'Service på utrustning', 'Service på utrustningen: lackbox, filter eller lyft.', day(7));
        }
        for (const c of presetsCustom(w).filter(c => (c.scope === 'car') === !!j)) {
            const base = c.label.replace(/[.!]+$/, '');
            add('c:' + c.id, c.label, (car ? `${base} – ${car}` : base) + '.', day(c.days), c.time || '');
        }
        return out;
    }
    /* Everything for the Snabbval page: defaults (also hidden ones) and the workshop's own. */
    function presetList(w) {
        const hidden = new Set(presetsHidden(w));
        return [
            ...DEFAULT_PRESETS.map(p => ({ key: p.key, label: p.label, scope: p.scope, when: p.when, own: false, hidden: hidden.has(p.key) })),
            ...presetsCustom(w).map(c => ({ key: 'c:' + c.id, label: c.label, scope: c.scope, when: presetWhen(c), own: true, hidden: false }))
        ];
    }
    function savePreset(w, a, data) {
        requireAdmin(w, a);
        const label = String(data.label || '').trim().replace(/\s+/g, ' '), time = String(data.time || ''), days = Number(data.days);
        ensure(label, 'Skriv vad snabbvalet ska heta.');
        ensure(label.length <= PRESET_LABEL_MAX, `Högst ${PRESET_LABEL_MAX} tecken.`);
        ensure(['car', 'general'].includes(data.scope), 'Välj om snabbvalet gäller en bil.');
        ensure(Object.hasOwn(PRESET_DAYS, days), 'Välj dag.');
        ensure(!time || TIME_RE.test(time), 'Ange klockslaget som tt:mm.');
        ensure(!presetList(w).some(p => !p.hidden && p.scope === data.scope && p.label.toLowerCase() === label.toLowerCase()), 'Det snabbvalet finns redan.');
        const c = { id: uid(), label, scope: data.scope, days, time };
        w.presetsCustom = [...presetsCustom(w), c];
        return c;
    }
    function removePreset(w, a, key) {
        requireAdmin(w, a);
        if (key.startsWith('c:')) {
            ensure(presetsCustom(w).some(c => 'c:' + c.id === key), 'Snabbvalet saknas.');
            w.presetsCustom = presetsCustom(w).filter(c => 'c:' + c.id !== key);
            return;
        }
        ensure(DEFAULT_PRESETS.some(p => p.key === key), 'Snabbvalet saknas.');
        if (!presetsHidden(w).includes(key))
            w.presetsHidden = [...presetsHidden(w), key];
    }
    function restorePreset(w, a, key) {
        requireAdmin(w, a);
        ensure(DEFAULT_PRESETS.some(p => p.key === key), 'Snabbvalet saknas.');
        w.presetsHidden = presetsHidden(w).filter(k => k !== key);
    }
    /* F7: the supplier says the part comes later. The job gets a new day to follow it up. */
    function partLater(w, a, jid, pid, date) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid), p = j.parts.find(x => x.id === pid);
        ensure(p && p.status !== 'received', 'Delen är redan registrerad.');
        ensure(!closed(j), 'Jobbet är avslutat.');
        ensure(/^\d{4}-\d\d-\d\d$/.test(date || '') && date >= day(), 'Välj en dag från och med idag.');
        j.followup = date;
        note(w, j, a, `Leverantören: ${p.name} har inte kommit. Följs upp ${relDay(date)}.`);
    }
    const findReminder = (w, id) => { const r = w.reminders.find(x => x.id === id); ensure(r, 'Påminnelsen saknas.'); return r; };
    /* Move to a new day and maybe a time. Snoozing is the same thing: "om 1 timme" is today at a later time. */
    function moveReminder(w, a, id, date, time = '') {
        requireAdmin(w, a);
        const r = findReminder(w, id);
        ensure(/^\d{4}-\d\d-\d\d$/.test(date || ''), 'Ange ett datum.');
        ensure(!time || TIME_RE.test(time), 'Ange klockslaget som tt:mm.');
        r.date = date;
        if (time)
            r.time = time;
        else
            delete r.time;
        r.done = false;
    }
    function setReminderDone(w, a, id, done = true) { requireAdmin(w, a); findReminder(w, id).done = !!done; }
    function deleteReminder(w, a, id) { requireAdmin(w, a); findReminder(w, id); w.reminders = w.reminders.filter(r => r.id !== id); }
    /* "lör 19 dec": a date as people say it. */
    const shortDay = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
    function next(w, j) {
        const own = member(w, j.ownerId)?.name || owner(w).name;
        const result = (type, text, detail, priority, date = j.followup || j.due || day(), who = own, tid = '') => ({ jobId: j.id, type, text, detail, priority, date, who, tid });
        if (unpaid(j) && payAskDay(j, w) <= day())
            return result('payment', 'Fråga om betalningen', 'Fakturerad ' + shortDay(j.invoice.date) + ' · inte betald', 84, payAskDay(j, w));
        if (j.stage === 'invoiced' || j.stage === 'closed' || j.paid)
            return null;
        if (j.stage === 'delivered')
            return result('invoice', 'Följ upp faktura', (j.delivered ? 'Lämnades ut ' + shortDay(j.delivered) : 'Utlämnad') + ' · inte fakturerad', 85, j.delivered || day());
        if (j.supplements.some(s => s.status === 'new'))
            return result('supplement', 'Bedöm tilläggsskada', j.supplements.find(s => s.status === 'new').text, 100, day());
        if (j.stage === 'draft')
            return result('draft', 'Komplettera jobbet', 'Lägg till arbetsmoment och beställning.', 65, day());
        const blocked = j.tasks.find(t => !finished(t) && approval(w, j, t).code !== 'go');
        if (blocked) {
            const isIns = blocked.payer === 'insurance';
            const date = (isIns ? j.case?.followup : j.followup) || day();
            return result(isIns ? 'insurance' : 'approval', isIns ? 'Följ upp försäkringsbesked' : 'Bekräfta beställning / prisgrund', `${blocked.name} · ${approval(w, j, blocked).reason}`, date < day() ? 98 : 80, date, own, blocked.id);
        }
        const problem = j.tasks.find(t => !finished(t) && t.problem);
        if (problem)
            return result('problem', 'Hantera hinder', problem.name + ' · ' + problem.problem, 94, day(), own, problem.id);
        const part = j.parts.find(p => p.status !== 'received');
        if (part)
            return result('part', 'Följ upp reservdel', part.name, 79, j.followup || day(), own, part.taskId);
        const risk = priceRisk(j);
        if (risk)
            return result('price', 'Kontrollera pris / inhämta besked', risk.text, risk.level === 'high' ? 92 : 72, day());
        if (j.tasks.length && j.tasks.every(t => t.status === 'done'))
            return result(j.qc ? 'deliver' : 'qc', j.qc ? 'Lämna ut bilen' : 'Gör kvalitetskontroll', j.qc ? 'Alla moment och kontroll klara.' : 'Samtliga arbetsmoment klara.', j.due <= day() ? 91 : 68, j.due);
        const running = j.tasks.find(t => t.status === 'running');
        const ready = j.tasks.find(t => !finished(t) && readiness(w, j, t).ready);
        const t = running || ready || j.tasks.find(t => !finished(t));
        const status = t && displayStatus(w, j, t);
        return result('work', t?.status === 'running' ? 'Följ pågående arbete' : t && readiness(w, j, t).ready ? 'Nästa arbetsmoment' : 'Kontrollera arbetsflöde', t ? `${t.name} · ${status?.reason || status?.label || ''}` : 'Lägg till ett moment', j.due < day() ? 88 : 30, t?.date || j.due, member(w, t?.assignee)?.name || own, t?.id);
    }
    function jobActions(w, j) { const primary = next(w, j); if (!primary)
        return []; const out = [primary]; if (unanswered(j)) {
        const m = messages(j).at(-1);
        out.push({ jobId: j.id, type: 'message', text: `Svara ${addressee(j.customer)}`, detail: `”${preview(m.text, 60)}”`, priority: 96, date: localDay(m.at), who: member(w, j.ownerId)?.name || owner(w).name, tid: '' });
    } if (closed(j) || j.stage === 'draft')
        return out; const push = (type, text, detail, priority, date, tid = '') => { if (!out.some(x => x.type === type))
        out.push({ jobId: j.id, type, text, detail, priority, date, who: member(w, j.ownerId)?.name || owner(w).name, tid }); }; const r = priceRisk(j); if (r)
        push('price', 'Kontrollera pris / inhämta besked', r.text, r.level === 'high' ? 92 : 72, day()); const p = j.parts.find(p => p.status !== 'received'); if (p)
        push('part', 'Följ upp reservdel', p.name, 79, j.followup || day(), p.taskId); const t = j.tasks.find(t => !finished(t) && t.problem); if (t)
        push('problem', 'Hantera hinder', t.name + ' · ' + t.problem, 94, day(), t.id); const ins = j.tasks.find(t => !finished(t) && t.payer === 'insurance' && approval(w, j, t).code !== 'go'); if (ins) {
        const date = j.case?.followup || day();
        push('insurance', 'Följ upp försäkringsbesked', ins.name + ' · ' + approval(w, j, ins).reason, date < day() ? 98 : 80, date, ins.id);
    } return out; }
    const actions = w => [...w.jobs.flatMap(j => jobActions(w, j)), ...noticeActions(w), ...w.reminders.filter(r => !r.done).map(r => ({ jobId: r.jobId || '', reminderId: r.id, type: 'reminder', text: r.text, detail: 'Påminnelse', priority: r.date <= day() ? 93 : 55, date: r.date, who: member(w, r.assignee)?.name || owner(w).name }))].sort((a, b) => b.priority - a.priority || a.date.localeCompare(b.date));
    function metrics(w) { return { active: w.jobs.filter(j => !closed(j)).length, today: w.jobs.filter(j => !closed(j) && j.due === day()).length, urgent: actions(w).filter(x => x.priority >= 75 && x.date <= day()).length, insurance: w.jobs.filter(j => !closed(j) && j.tasks.some(t => !finished(t) && t.payer === 'insurance' && approval(w, j, t).code !== 'go')).length, invoice: w.jobs.filter(needsInvoice).length, unpaid: w.jobs.filter(unpaid).length }; }
    function toggleModule(w, a, id, enabled) { requireAdmin(w, a); ensure(id !== 'core' && Object.hasOwn(MODULES, id), 'Okänd modul.'); if (!enabled) {
        /* K19: name the jobs, and say when it can be turned off. */
        const busy = w.jobs.filter(j => (id === 'insurance' ? (!['invoiced', 'closed'].includes(j.stage) && (j.case || j.tasks.some(t => t.payer === 'insurance' && !finished(t)))) : !closed(j) && j.tasks.some(t => t.area === id && !finished(t))));
        ensure(!busy.length, `${MODULES[id].name} används i ${busy.length === 1 ? 'ett öppet jobb' : busy.length + ' öppna jobb'} (${busy.slice(0, 3).map(j => j.reg).join(', ')}${busy.length > 3 ? ' med flera' : ''}). Du kan stänga av det när ${busy.length === 1 ? 'jobbet är klart' : 'de är klara'}.`);
        w.modules = w.modules.filter(x => x !== id);
    }
    else if (!w.modules.includes(id))
        w.modules.push(id); w.log.unshift({ at: now(), text: `${MODULES[id].name}: ${enabled ? 'aktiverad' : 'avaktiverad'}` }); }
    /* The owner may write a full name, for example "Fredrik Johansson". It is kept as written, and the app shows only the first name, so it fits in buttons and lists. */
    const FULL_NAME_MAX = 60, FIRST_NAME_MAX = 16;
    function setFullName(m, full) {
        full = String(full || '').trim().replace(/\s+/g, ' ');
        ensure(full, 'Ange namn.');
        ensure(full.length <= FULL_NAME_MAX, `Namnet får vara högst ${FULL_NAME_MAX} tecken.`);
        const first = full.split(' ')[0];
        ensure(first.length <= FIRST_NAME_MAX, `Förnamnet får vara högst ${FIRST_NAME_MAX} tecken.`);
        m.name = first;
        if (full !== first) m.fullName = full; else delete m.fullName;
        return m;
    }
    const fullName = m => m?.fullName || m?.name || '';
    function createWorkspace(name, person, mods = []) { const ws = newWorkspace(name, person, mods); setFullName(ws.members[0], person); return ws; }
    function newWorkspace(name, person, mods = []) { const id = uid(), adminId = uid(); return { id, name: name.trim(), contact: '', modules: mods.filter(m => m !== 'core' && Object.hasOwn(MODULES, m)), members: [{ id: adminId, name: person.trim(), role: 'admin', owner: true }], resources: [], templates: {}, settings: { percent: 15, cap: 2000, terms: 'Exempelvillkor – verifiera avtal' }, jobs: [], reminders: [], log: [], notes: [] }; }
    function createJob(w, a, input) { requireAdmin(w, a); ensure(input.reg?.trim() && input.description?.trim(), 'Ange registreringsnummer och en kort beskrivning.'); const j = { id: uid(), reg: input.reg.trim().toUpperCase(), car: input.car?.trim() || 'Modell ej angiven', carColor: carColor(input.carColor), customer: input.customer?.trim() || '', contact: input.contact?.trim() || '', description: input.description.trim(), ownerId: a.id, created: day(), due: input.due || day(3), originalDue: input.due || day(3), followup: day(), stage: 'draft', tasks: [], case: null, price: { form: 'approx', base: 0, forecast: 0, percent: w.settings.percent, cap: w.settings.cap, terms: w.settings.terms }, parts: [], supplements: [], photos: [], history: [], messages: [], qc: false, labor: 0, material: 0 }; w.jobs.unshift(j); note(w, j, a, 'Arbetsorder snabbregistrerad.'); return j; }
    const minutes = t => { const [h, m] = (t.time || '08:00').split(':').map(Number); return h * 60 + m; };
    /* K2: two open tasks at the same time for the same person, or in the same resource, clash. t may be a task being planned (with new values). */
    function conflicts(w, j, t) { const len = x => Math.max(15, Number(x.minutes) || 0); return w.jobs.filter(x => !closed(x)).flatMap(x => x.tasks.filter(y => !finished(y) && y.id !== t.id && y.date && y.date === t.date && ((t.assignee && y.assignee === t.assignee) || (t.resource && y.resource === t.resource)) && minutes(t) < minutes(y) + len(y) && minutes(y) < minutes(t) + len(t)).map(y => ({ job: x.reg, jobId: x.id, car: x.car, task: y.name, taskId: y.id, time: y.time || '08:00', end: minutes(y) + len(y), person: y.assignee === t.assignee, resource: t.resource && y.resource === t.resource ? (w.resources.find(r => r.id === y.resource)?.name || '') : '' }))); }
    /* A short sentence for a clash, for example "Krockar med HIJ 666 Förbered och lackera, 14:00–16:00 i Lackbox 1." */
    function clashText(list) { if (!list.length) return ''; const c = list[0], hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; return `Krockar med ${c.job} ${c.task}, ${c.time}–${hm(c.end)}${c.resource ? ' i ' + c.resource : ''}${list.length > 1 ? ` och ${list.length - 1} till` : ''}.`; }
    /* V3 Idag: one row per car for the person who must act, plus the workshop around them. */
    const AREA_WORK = { core: 'arbetet', tyres: 'däckarbetet', mechanic: 'mekanikarbetet', body: 'karossarbetet', paint: 'lackeringen' };
    const workName = t => /^tillägg/i.test(t.name) ? 'tillägget' : AREA_WORK[t.area] || 'arbetet';
    function addressee(customer) {
        const words = String(customer || '').trim().split(/\s+/).filter(Boolean);
        if (!words.length)
            return 'Kunden';
        const company = words.length > 3 || words.some(x => /\d/.test(x) || /^(ab|hb|kb|ek\.?|ltd|inc|i|och|&)$/i.test(x));
        return company ? words.join(' ') : words[0];
    }
    const longDay = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
    const lower = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
    const upper = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    const listText = parts => parts.length < 2 ? parts.join('') : parts.slice(0, -1).join(', ') + ' och ' + parts.at(-1);
    function relDay(d) {
        const n = Math.round((new Date(d + 'T12:00:00') - new Date(day() + 'T12:00:00')) / 86400000), wd = new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { weekday: 'long' });
        return n === 0 ? 'idag' : n === 1 ? 'imorgon' : n === -1 ? 'igår' : n > 1 && n < 7 ? 'på ' + wd : n < -1 && n > -7 ? 'i ' + wd + 's' : longDay(d);
    }
    const AREA_DO = { paint: 'lacka', tyres: 'byta däck' };
    const plannedText = (w, t) => `${member(w, t.assignee)?.name || 'Någon'} ${t.date < day() ? 'skulle ha börjat' : 'ska ' + (AREA_DO[t.area] || 'börja')} ${relDay(t.date)} ${t.time}.`;
    function concerns(w, j) {
        if (unpaid(j) && payAskDay(j, w) <= day()) {
            const ownerId = member(w, j.ownerId) ? j.ownerId : owner(w).id;
            return [{ jobId: j.id, type: 'payment', text: 'Fråga om betalningen', detail: `Fakturerad ${longDay(j.invoice.date)}, förföll ${longDay(dueDay(j, w))}. Ingen betalning registrerad.`, rank: 56, date: payAskDay(j, w), who: ownerId, tid: '' }].map(x => Object.assign(x, explain(w, j, x)));
        }
        if (j.stage === 'invoiced' || j.stage === 'closed')
            return [];
        const ownerId = member(w, j.ownerId) ? j.ownerId : owner(w).id, cust = addressee(j.customer), today = day(), out = [];
        const add = (type, text, detail, rank, date, tid = '', extra = {}) => out.push({ jobId: j.id, type, text, detail, rank, date: date || today, who: ownerId, tid, ...extra });
        if (unanswered(j)) {
            const m = messages(j).at(-1);
            add('message', `Svara ${cust}`, `”${preview(m.text)}”`, 97, localDay(m.at));
        }
        if (j.stage === 'delivered' && j.paid)
            return out;
        if (j.stage === 'delivered') {
            add('invoice', 'Fakturera', 'Bilen lämnades ut ' + longDay(j.delivered || today) + '.', 55, j.delivered);
            return out;
        }
        if (j.stage === 'draft')
            add('draft', 'Gör klart jobbet', j.imported ? 'Importerat jobb. Lägg till arbetsmoment och beställning.' : 'Arbetsmoment och beställning saknas.', 80, j.imported ? [today, addDays(j.due, -1)].sort()[1] : today);
        const fresh = j.supplements.find(s => s.status === 'new');
        if (fresh)
            add('supplement', 'Bedöm den nya skadan', `${member(w, fresh.actor)?.name || 'En medarbetare'} hittade: ${fresh.text}`, 95, today);
        const asks = new Map(), followup = j.case ? j.case.followup : j.followup;
        for (const t of j.tasks.filter(t => !finished(t))) {
            const answer = necessary(t).map(k => t.approvals[k]).find(a => a?.version === t.version && ['no', 'withdrawn'].includes(a.decision));
            if (answer) {
                const insurer = t.payer === 'insurance' && t.approvals.order !== answer, withdrawn = answer.decision === 'withdrawn';
                const who = insurer ? (j.case?.company || 'Försäkringen') : cust, state = `${insurer ? 'Försäkringen' : cust} ${withdrawn ? 'tog tillbaka sitt besked' : 'sa nej'}`;
                /* The step says what to do; the state stays the heading of the red box on the job card. */
                add('stopped', `${insurer ? 'Ring' : 'Prata med'} ${who} om ${withdrawn ? 'det återtagna beskedet' : 'nejet'}`, `${state}. ${t.status === 'paused' ? 'Arbetet är pausat.' : 'Arbetet kan inte starta.'}`, 100, today, t.id, { state, stateDetail: t.status === 'paused' ? 'Arbetet är pausat.' : 'Arbetet kan inte starta.' });
                continue;
            }
            const a = approval(w, j, t);
            if (a.code === 'wait' && a.missing) {
                const order = t.payer === 'insurance' ? ['action', 'payment', 'order'] : ['order', 'payment'];
                const first = order.find(k => a.missing.includes(k)), insurer = t.payer === 'insurance' && first !== 'order';
                const text = !insurer ? `Få ja på ${workName(t)} från ${cust}` : first === 'payment' ? `Fråga ${j.case?.company || 'försäkringen'} om betalningen` : `Fråga ${j.case?.company || 'försäkringen'} om ${workName(t)}`;
                const prev = asks.get(text);
                if (prev) {
                    prev.tasks.push(t);
                    prev.detail = `${prev.tasks.length} moment väntar på svaret.`;
                    continue;
                }
                const date = !followup || followup < today ? followup || today : [followup, t.date].sort()[0] < today ? today : [followup, t.date].sort()[0];
                const item = { jobId: j.id, type: 'answer', text, detail: insurer && first === 'payment' ? `${t.name} väntar på svaret.` : plannedText(w, t), rank: 90, date, who: ownerId, tid: t.id, tasks: [t], answerer: insurer ? 'insurance' : 'customer' };
                asks.set(text, item);
                out.push(item);
                continue;
            }
            if (t.problem)
                add('problem', `${member(w, t.assignee)?.name || 'Någon'} har anmält ett problem`, `${t.name}: ${t.problem}`, 98, today, t.id);
        }
        for (const p of j.parts.filter(p => p.status !== 'received')) {
            const t = j.tasks.find(x => x.id === p.taskId), who = member(w, t?.assignee)?.name;
            const late = (j.followup || today) < today ? `Delen skulle följas upp ${relDay(j.followup)}. ` : '';
            add('part', `${upper(p.name)} har inte kommit`, `${late}${who ? who + ' kan inte börja' + (late ? '' : ' förrän delen har kommit') + '.' : 'Arbetet kan inte börja.'}`, 85, j.followup, p.taskId, { partId: p.id });
        }
        const risk = priceRisk(j);
        if (risk) {
            const riskText = risk.level === 'high' ? 'Priset är över gränsen.' : 'Priset närmar sig gränsen.';
            const customerAsk = out.find(x => x.type === 'answer' && x.answerer === 'customer');
            if (customerAsk) {
                customerAsk.text = `Få ja på pris och ${customerAsk.tasks.length === 1 ? workObject(customerAsk.tasks[0]) : workName(customerAsk.tasks[0])}`;
                customerAsk.detail = riskText;
                customerAsk.risk = riskText;
            }
            else
                add('price', `Prata med ${cust} om priset`, riskText, risk.level === 'high' ? 92 : 70, today);
        }
        if (j.stage !== 'draft' && j.tasks.length && j.tasks.every(t => t.status === 'done'))
            add(j.qc ? 'deliver' : 'qc', j.qc ? 'Lämna ut bilen' : 'Gör kvalitetskontroll', j.qc ? 'Allt är klart och kontrollerat.' : 'Allt arbete är klart.', 60, j.due);
        for (const r of w.reminders.filter(r => !r.done && r.jobId === j.id))
            add('reminder', r.text, r.time ? 'Påminnelse kl ' + r.time : 'Påminnelse', 50, r.date, '', { reminderId: r.id, who: r.assignee || ownerId });
        for (const x of out)
            Object.assign(x, explain(w, j, x));
        return out.map(({ tasks, risk, ...x }) => x);
    }
    /* One rule for "to be delivered today", the same in Idag's first group, the side panel and Jobb's chip: not yet delivered and due today or earlier. */
    const deliversToday = j => !closed(j) && j.due <= day();
    const bucketOf = (x, hinder) => { const t0 = day(); return hinder ? 1 : x.date < t0 ? 2 : x.date === t0 ? 3 : x.date === day(1) ? 4 : 5; };
    /* A job's concerns, most urgent first. The first one is the car's next step everywhere. */
    function sortedConcerns(w, j) {
        const items = concerns(w, j), hinder = deliversToday(j);
        for (const x of items)
            x.bucket = bucketOf(x, hinder);
        return items.sort((a, b) => a.bucket - b.bucket || b.rank - a.rank || a.date.localeCompare(b.date));
    }
    /* The one next step for a car, the same in Idag and Jobb: what needs doing, or else what is going on. */
    function nextStep(w, j) {
        const c = sortedConcerns(w, j)[0];
        if (c)
            return { ...c, detail: c.detail.replace(/\.$/, '') };
        const s = jobSummary(w, j);
        return { jobId: j.id, type: 'status', text: s.line, detail: s.extra };
    }
    /* The delivery day: the day the car was handed over, or else the day it is to be. */
    const deliveryDay = j => (['delivered', 'invoiced'].includes(j.stage) && j.delivered) || j.due;
    const deliveryLate = j => !closed(j) && j.stage !== 'delivered' && j.due < day();
    function dayText(d) {
        const n = Math.round((new Date(d + 'T12:00:00') - new Date(day() + 'T12:00:00')) / 86400000);
        return n === 0 ? 'Idag' : n === 1 ? 'Imorgon' : n > 1 ? `Om ${n} dagar` : n === -1 ? '1 dag sen' : `${-n} dagar sen`;
    }
    function todayList(w, personId) {
        const rows = [];
        for (const j of w.jobs) {
            const items = sortedConcerns(w, j).filter(x => x.who === personId);
            if (!items.length)
                continue;
            rows.push({ jobId: j.id, main: items[0], rest: items.slice(1), bucket: items[0].bucket, date: items[0].date });
        }
        for (const r of w.reminders.filter(r => !r.done && (r.assignee || owner(w).id) === personId && !w.jobs.some(j => j.id === r.jobId))) {
            const x = { jobId: '', reminderId: r.id, type: 'reminder', text: r.text, detail: r.time ? 'Påminnelse kl ' + r.time : 'Påminnelse', rank: 50, date: r.date, who: personId, tid: '' };
            x.bucket = bucketOf(x, false);
            rows.push({ jobId: '', main: x, rest: [], bucket: x.bucket, date: x.date });
        }
        /* A stopped car comes first in its group: nothing is more urgent the same day. */
        const stop = r => r.main.type === 'stopped' ? 0 : 1;
        return rows.sort((a, b) => a.bucket - b.bucket || stop(a) - stop(b) || a.date.localeCompare(b.date) || b.main.rank - a.main.rank);
    }
    const BUCKETS = { 1: 'Ska lämnas ut idag', 2: 'Borde ha gjorts', 3: 'Gör idag', 4: 'Gör imorgon', 5: 'Senare' };
    const STATUS_ORDER = ['done', 'running', 'ready', 'waiting', 'stopped', 'draft'];
    function workshopNow(w, personId) {
        const pick = ['running', 'stopped', 'ready', 'waiting'];
        return w.members.filter(m => m.id !== personId).map(m => {
            const tasks = w.jobs.filter(j => !closed(j) && j.stage !== 'draft').flatMap(j => j.tasks.filter(t => t.assignee === m.id && !finished(t) && (t.status === 'running' || t.date <= day())).map(t => ({ job: j, task: t, status: displayStatus(w, j, t) })));
            if (!tasks.length)
                return null;
            tasks.sort((a, b) => pick.indexOf(a.status.code) - pick.indexOf(b.status.code) || (a.task.date + a.task.time).localeCompare(b.task.date + b.task.time));
            const { job, task, status } = tasks[0], part = job.parts.some(p => p.status !== 'received' && p.taskId === task.id);
            const line = status.code === 'running' ? `${task.area === 'paint' ? 'Lackar' : 'Arbetar med'} ${job.car}` : status.code === 'ready' ? `${job.car} kl ${task.time}` : status.code === 'stopped' ? `${job.car} pausad` : `${job.car}, ${part ? 'del saknas' : 'väntar på svar'}`;
            return { member: m, job, task, status, line, more: tasks.length - 1 };
        }).filter(Boolean).sort((a, b) => STATUS_ORDER.indexOf(a.status.code) - STATUS_ORDER.indexOf(b.status.code));
    }
    const deliveriesToday = w => w.jobs.filter(deliversToday).sort((a, b) => STATUS_ORDER.indexOf(displayStatus(w, a)?.code) - STATUS_ORDER.indexOf(displayStatus(w, b)?.code) || a.due.localeCompare(b.due));
    /* V3 Jobb, Jobbkort och Registrera svar: what each car waits for, in plain words. */
    function workObject(t) {
        const extra = t.name.match(/^tillägg:\s*(.*)$/i);
        if (!extra)
            return workName(t);
        const rest = lower(extra[1].trim());
        return /^(byt|byta) /.test(rest) ? 'nytt ' + rest.replace(/^(byt|byta) /, '') : 'tillägget';
    }
    const VERBS = [[/^lackera\s+/i, 'lackar'], [/^rikta\s+/i, 'riktar'], [/^byt\s+/i, 'byter'], [/^montera\s+/i, 'monterar'], [/^förbered\s+/i, 'förbereder']];
    function doingText(w, t) {
        const who = member(w, t.assignee)?.name || 'Någon', verb = VERBS.find(([re]) => re.test(t.name));
        return verb ? `${who} ${verb[1]} ${t.name.replace(verb[0], '')}` : `${who} arbetar med ${lower(t.name)}`;
    }
    const whenText = t => t.date === day() ? t.time : `${relDay(t.date)} ${t.time}`;
    const rejectedKeys = t => necessary(t).filter(k => t.approvals[k]?.version === t.version && ['no', 'withdrawn'].includes(t.approvals[k].decision));
    const insurerKey = (t, k) => t.payer === 'insurance' && k !== 'order';
    function missingFor(t, missing) {
        const order = t.payer === 'insurance' ? ['action', 'payment', 'order'] : ['order', 'payment'];
        const first = order.find(k => missing.includes(k));
        const insurer = insurerKey(t, first);
        return { first, insurer, keys: missing.filter(k => insurerKey(t, k) === insurer) };
    }
    function waitInfo(w, j, t) {
        const s = displayStatus(w, j, t);
        if (!s)
            return null;
        const cust = addressee(j.customer), who = member(w, t.assignee)?.name || 'Någon';
        if (s.code === 'stopped') {
            const keys = rejectedKeys(t);
            if (!keys.length)
                return { ...s, pill: s.label, line: `${who} har anmält ett problem`, cause: 'problem' };
            const answer = t.approvals[keys[0]], insurer = insurerKey(t, keys[0]);
            return { ...s, pill: s.label, line: `${insurer ? 'Försäkringen' : cust} ${answer.decision === 'withdrawn' ? 'tog tillbaka sitt besked' : 'sa nej'}`, cause: 'answer', answerer: insurer ? 'insurance' : 'customer' };
        }
        if (s.code !== 'waiting')
            return { ...s, pill: s.label, line: '' };
        const a = approval(w, j, t);
        if (a.code === 'wait' && a.missing) {
            const m = missingFor(t, a.missing);
            if (m.insurer)
                return { ...s, pill: 'Väntar på försäkringen', line: m.first === 'payment' ? 'Försäkringens ja till betalning' : `Försäkringens ja till ${workObject(t)}`, cause: 'answer', answerer: 'insurance' };
            return { ...s, pill: 'Väntar på kunden', line: `Kundens ja till ${workObject(t)}`, cause: 'answer', answerer: 'customer' };
        }
        if (a.code !== 'go')
            return { ...s, pill: s.label, line: a.reason.replace(/\.$/, ''), cause: 'setup' };
        if (j.stage === 'draft')
            return { ...s, pill: s.label, line: 'Arbetsordern är inte klar', cause: 'draft' };
        const dep = t.deps.map(id => j.tasks.find(x => x.id === id)).find(x => x && x.status !== 'done');
        if (dep)
            return { ...s, pill: `Väntar på moment ${j.tasks.indexOf(dep) + 1}`, line: `${dep.name} först`, cause: 'dep', blocker: dep.name };
        const part = j.parts.find(p => p.status !== 'received' && p.taskId === t.id);
        if (part)
            return { ...s, pill: `Väntar på ${lower(part.name)}`, line: upper(part.name), cause: 'part', blocker: upper(part.name) };
        const busy = (pred) => w.jobs.flatMap(x => x.tasks.filter(y => y.id !== t.id && y.status === 'running' && pred(y)).map(y => ({ job: x, task: y })))[0];
        const room = t.resource && busy(y => y.resource === t.resource);
        if (room) {
            const res = w.resources.find(r => r.id === t.resource)?.name || 'Platsen';
            return { ...s, pill: `Väntar på ${res}`, line: `Väntar på ${res}`, cause: 'resource', blocker: res, busy: `${res} används för ${room.job.car} just nu.` };
        }
        const other = busy(y => y.assignee === t.assignee);
        if (other)
            return { ...s, pill: `Väntar på ${who}`, line: `Väntar på ${who}`, cause: 'person', blocker: who, busy: `${who} ${other.task.area === 'paint' ? 'lackar' : 'arbetar med'} ${other.job.car} just nu.` };
        return { ...s, pill: s.label, line: (s.reason || 'Väntar').replace(/\.$/, '') };
    }
    const waitWho = info => info.answerer === 'insurance' ? 'försäkringen' : info.answerer === 'customer' ? 'kunden' : lower(info.pill.replace(/^Väntar på /, ''));
    function jobSummary(w, j) {
        if (j.stage === 'closed')
            return { status: null, line: 'Avslutad utan reparation', extra: '' };
        if (j.paid)
            return { status: null, line: 'Betald', extra: '' };
        if (j.stage === 'invoiced')
            return { status: null, line: 'Väntar på betalning', extra: '' };
        const status = displayStatus(w, j), out = { status, line: '', extra: '' };
        if (j.stage === 'delivered')
            out.line = 'Fakturera';
        else if (j.stage === 'draft')
            out.line = 'Gör klart jobbet';
        else if (status.code === 'done')
            out.line = j.supplements.some(s => s.status === 'new') ? 'Bedöm den nya skadan' : j.qc ? 'Lämna ut bilen' : 'Gör kvalitetskontroll';
        else if (status.code === 'ready')
            out.line = `${status.task.name}, ${member(w, status.task.assignee)?.name || 'ingen vald'} ${whenText(status.task)}`;
        else if (status.code === 'running')
            out.line = doingText(w, status.task);
        else
            out.line = waitInfo(w, j, status.task).line;
        if (status.code === 'waiting' && status.task) {
            const info = waitInfo(w, j, status.task);
            if (['person', 'resource'].includes(info?.cause))
                out.extra = info.busy.replace(/\.$/, '');
        }
        if (status.task && !out.extra) {
            const lines = new Set([out.line]);
            for (const t of j.tasks.filter(t => !finished(t) && t !== status.task)) {
                const info = waitInfo(w, j, t);
                if (!info || !['waiting', 'stopped'].includes(info.code) || lines.has(info.line))
                    continue;
                out.extra = `${upper(workName(t))} ${info.code === 'stopped' ? 'är stoppad' : 'väntar på ' + waitWho(info)}`;
                break;
            }
        }
        return out;
    }
    const FLOW = ['Inne', 'Arbete', 'Kontroll', 'Utlämnad', 'Fakturerad'];
    /* Five steps fit a phone. Once paid, the last step says so, whether the customer paid at the counter or the invoice. */
    const flowNames = j => j.paid ? [...FLOW.slice(0, 4), 'Betald'] : FLOW;
    function flowStep(j) {
        if (j.paid)
            return 4;
        if (j.stage === 'invoiced')
            return 4;
        if (j.stage === 'delivered')
            return 3;
        if (j.stage === 'draft' || !j.tasks.length)
            return 0;
        if (j.tasks.every(finished))
            return 2;
        return j.tasks.some(t => ['running', 'done', 'paused'].includes(t.status)) ? 1 : 0;
    }
    function explain(w, j, x) {
        const cust = addressee(j.customer), company = j.case?.company || 'Försäkringen';
        if (x.type === 'answer') {
            const insurer = x.answerer === 'insurance', parts = x.tasks.map(t => ({ tid: t.id, keys: missingFor(t, approval(w, j, t).missing).keys }));
            const keys = ['action', 'payment', 'order'].filter(k => parts.some(p => p.keys.includes(k))), obj = x.tasks.length === 1 ? workObject(x.tasks[0]) : 'arbetet';
            const t = x.tasks[0], doer = member(w, t.assignee)?.name || 'någon';
            const question = insurer
                ? keys.includes('action') ? `Har ${company} godkänt ${obj}${keys.includes('payment') ? ' och betalningen' : ''}?` : `Har ${company} godkänt betalningen?`
                : keys.includes('order') ? `Har ${cust} beställt ${obj}${keys.includes('payment') ? ' och godkänt priset' : ''}?` : `Har ${cust} godkänt priset för ${obj}?`;
            const issue = insurer
                ? keys.includes('action') ? `${company} har inte godkänt ${obj}` : `${company} har inte svarat om betalningen`
                : keys.includes('order') ? `${cust} har inte beställt ${obj}` : `${cust} har inte godkänt priset för ${obj}`;
            const lead = x.risk ? x.risk + ' ' : '';
            const why = `${lead}${plannedText(w, t)} ${x.tasks.length > 1 ? `${x.tasks.length} moment väntar på svaret.` : `Utan ja från ${insurer ? company : cust} kan ${doer} inte starta.`}`;
            return { issue, why, answer: { question, parts, keys, work: obj, source: insurer ? (j.case?.company || 'Försäkringen') : (j.customer || 'Kunden'), by: insurer ? company : cust, payment: keys.includes('payment'), stopped: false } };
        }
        if (x.type === 'stopped') {
            const t = j.tasks.find(t => t.id === x.tid), keys = rejectedKeys(t), insurer = insurerKey(t, keys[0]), by = insurer ? company : cust;
            return { issue: x.state || x.text, why: `${x.stateDetail || x.detail} ${member(w, t.assignee)?.name || 'Ingen'} kan inte fortsätta med ${lower(t.name)}.`, answer: { question: `Har ${by} ändrat sitt besked om ${workObject(t)}?`, parts: [{ tid: t.id, keys }], keys, work: workObject(t), source: insurer ? (j.case?.company || 'Försäkringen') : (j.customer || 'Kunden'), by, payment: keys.includes('payment'), stopped: true } };
        }
        const issue = { message: `${cust} väntar på svar`, invoice: 'Fakturan är inte skickad', payment: 'Fakturan är inte betald', draft: 'Jobbet är inte klart', supplement: 'En ny skada behöver bedömas', qc: 'Kvalitetskontrollen är inte gjord', deliver: 'Bilen är klar att lämnas ut', price: x.detail.replace(/\.$/, '') }[x.type] || x.text;
        return { issue, why: x.type === 'price' ? `Prata med ${cust} innan arbetet fortsätter.` : x.detail };
    }
    /* Customer contact. The customer gets a link to a status page and can write to the workshop there. The conversation is saved on the job.
       The prototype has no server: the page is part of this app, messages are stored where the page is opened, and texts go out from the lead's own phone. */
    const MESSAGE_MAX = 1000;
    const messages = j => Array.isArray(j?.messages) ? j.messages : [];
    const linkOpen = j => !['invoiced', 'closed'].includes(j.stage);
    const unanswered = j => { const m = messages(j).at(-1); return !!m && m.from === 'customer' && !m.handled && linkOpen(j); };
    const localDay = iso => { const d = new Date(iso); return isNaN(d) ? day() : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const preview = (text, max = 90) => { const t = String(text).replace(/\s+/g, ' ').trim(); return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t; };
    const cleanMessage = text => { const t = String(text ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); ensure(t, 'Skriv ett meddelande.'); ensure(t.length <= MESSAGE_MAX, `Meddelandet får vara högst ${MESSAGE_MAX} tecken.`); return t; };
    function findShared(workspaces, token) {
        if (typeof token !== 'string' || !token)
            return null;
        for (const w of workspaces || [])
            for (const j of w.jobs || [])
                if (j.share?.token === token)
                    return { w, j };
        return null;
    }
    function shareToken(w, a, jid) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid);
        ensure(linkOpen(j), 'Ärendet är avslutat. Länken gäller inte längre.');
        if (!j.share?.token)
            j.share = { token: uid(), sent: '' };
        return j.share.token;
    }
    /* how: 'sms' or 'copy'. phone: a number to remember on the job when the job has none. */
    function markShared(w, a, jid, how = 'sms', phone = '') {
        shareToken(w, a, jid);
        const j = scopedJob(w, jid);
        j.share.sent = now();
        rememberPhone(j, phone);
        note(w, j, a, how === 'copy' ? 'Statuslänken kopierad för att skickas till kunden.' : 'Statuslänk skickad till kunden med sms.');
    }
    const phoneIn = text => { const m = String(text || '').match(/\+?\d[\d\s-]{5,}\d/); return m ? m[0].replace(/[\s-]/g, '') : ''; };
    function rememberPhone(j, phone) {
        const p = phoneIn(phone);
        if (p && !phoneIn(j.contact))
            j.contact = j.contact?.trim() ? `${p} · ${j.contact.trim()}` : p;
    }
    function customerWrite(w, token, text) {
        const j = w.jobs.find(j => j.share?.token === token);
        ensure(j && linkOpen(j), 'Länken gäller inte längre.');
        const m = { id: uid(), from: 'customer', text: cleanMessage(text), at: now() }, waiting = unanswered(j);
        j.messages = [...messages(j), m];
        customerNotice(w, j, m, waiting);
        return m;
    }
    function workshopWrite(w, a, jid, text) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid);
        ensure(linkOpen(j), 'Ärendet är avslutat. Kunden kan inte se nya meddelanden.');
        shareToken(w, a, jid);
        const m = { id: uid(), from: 'workshop', text: cleanMessage(text), at: now(), by: a.id };
        j.messages = [...messages(j), m];
        settleCustomer(w, j);
        return m;
    }
    /* The lead answered in another way, for example by phone. The question no longer waits. */
    function answeredElsewhere(w, a, jid) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid), m = messages(j).at(-1);
        ensure(m && m.from === 'customer' && !m.handled, 'Det finns ingen fråga som väntar på svar.');
        m.handled = now();
        settleCustomer(w, j);
        note(w, j, a, `Kundens fråga besvarad per telefon: ”${preview(m.text, 60)}”`);
    }
    function markNotified(w, a, jid, mid, phone = '') {
        requireAdmin(w, a);
        const j = scopedJob(w, jid), m = messages(j).find(x => x.id === mid && x.from === 'workshop');
        ensure(m, 'Meddelandet finns inte.');
        m.notified = now();
        if (!j.share.sent)
            j.share.sent = m.notified; /* The text carries the status link. */
        rememberPhone(j, phone);
    }
    /* What the customer sees: plain words, no prices, no internal notes and no names of the workers. */
    function customerStatus(w, j) {
        if (!linkOpen(j))
            return { closed: true, title: 'Ärendet är avslutat', detail: `Tack för att du valde ${w.name}.`, steps: [] };
        const open = j.tasks.filter(t => t.status !== 'cancelled'), allDone = j.stage !== 'draft' && open.length && open.every(t => t.status === 'done');
        const company = j.case?.company || 'försäkringsbolaget', remaining = open.filter(t => !finished(t)), running = remaining.some(t => t.status === 'running');
        const started = open.some(t => t.kind !== 'prep' && ['running', 'paused', 'done'].includes(t.status));
        /* The customer hears about a wait only when it holds up all the work that is left. */
        const waitsOn = t => { if (approval(w, j, t).code === 'go') return ''; const keys = necessary(t).filter(k => !approved(t, k)); return t.payer === 'insurance' && keys.some(k => k !== 'order') ? 'insurer' : 'customer'; };
        const blocked = !running && remaining.length > 0 && remaining.every(waitsOn), insurerWait = blocked && remaining.some(t => waitsOn(t) === 'insurer'), customerWait = blocked && !insurerWait;
        const partWait = !running && j.parts.some(p => p.status !== 'received'), next = remaining.map(t => t.date).sort()[0];
        /* step: where the car is on the customer's timeline. */
        let step = 'repair', title, detail;
        if (j.stage === 'delivered') {
            step = 'done';
            title = 'Bilen är hämtad';
            detail = `Tack för att du valde ${w.name}.`;
        }
        else if (allDone) {
            step = j.qc ? 'ready' : 'repair';
            title = j.qc ? 'Bilen är klar att hämta' : 'Vi gör en sista kontroll';
            detail = j.qc ? 'Välkommen att hämta den.' : 'Arbetet är klart. Bilen blir snart klar att hämta.';
        }
        else if (j.stage === 'draft' || !open.length) {
            step = 'in';
            title = 'Vi har tagit emot bilen';
            detail = 'Vi går igenom vad som behöver göras.';
        }
        else if (insurerWait) {
            step = started ? 'repair' : 'insurer';
            title = `Vi väntar på besked från ${company}`;
            detail = `Vi ${started ? 'fortsätter' : 'börjar'} så snart vi har fått besked. Du behöver inte göra något.`;
        }
        else if (customerWait) {
            title = 'Vi behöver ditt besked';
            detail = customerAsks(w, j).length ? 'Godkänn arbetet här nedan, eller skriv till oss om du har frågor.' : 'Vi kontaktar dig om nästa steg. Du kan också skriva till oss här.';
        }
        else if (partWait) {
            title = 'Vi väntar på en reservdel';
            detail = 'Vi fortsätter så snart den har kommit.';
        }
        else if (started) {
            title = 'Bilen repareras';
            detail = 'Arbetet pågår.';
        }
        else {
            title = 'Bilen står på tur';
            detail = next && next >= day() ? `Arbetet börjar ${relDay(next)}.` : 'Arbetet börjar snart.';
        }
        const steps = [['in', 'Inlämnad'], ...(j.case ? [['insurer', `Besked från ${company}`]] : []), ['repair', 'Reparation'], ['ready', 'Klar att hämta'], ['out', 'Hämtad']];
        const at = step === 'done' ? steps.length : steps.findIndex(([k]) => k === step);
        return { closed: false, title, detail, due: step === 'done' || step === 'ready' ? '' : j.due, late: j.due < day(), steps: steps.map(([, label], i) => ({ label, state: i < at ? 'done' : i === at ? 'now' : 'next' })) };
    }
    /* Import from Excel or CSV, when a workshop starts using the app. Each row becomes a job draft. Nothing is guessed silently:
       the lead sees every row that will be added or skipped, and why, before anything is saved. */
    const IMPORT_MAX = 500;
    const IMPORT_FIELDS = [
        ['reg', 'Registreringsnummer', /^(reg|regnr|regnummer|registreringsnummer|registreringsnr|reg\s*nr|bilnummer|plåt)$/],
        ['car', 'Bilmodell', /^(bil|bilmodell|modell|märke|fabrikat|märke och modell|fordon)$/],
        ['customer', 'Kund', /^(kund|kundnamn|namn|ägare|bilägare|kontaktperson)$/],
        ['contact', 'Mobilnummer', /^(mobil|mobilnummer|telefon|telefonnummer|tel|telnr|nummer|kontakt)$/],
        ['description', 'Vad ska göras', /^(beskrivning|arbete|vad ska göras|skada|uppdrag|åtgärd|jobb|notering|kommentar)$/],
        ['due', 'Lämnas ut', /^(klar|klart|lämnas ut|utlämning|leverans|leveransdatum|klardatum|datum|färdig)$/],
        ['carColor', 'Färg', /^(färg|bilfärg|kulör)$/]
    ];
    const headKey = h => String(h ?? '').toLowerCase().replace(/[._:\-]/g, ' ').replace(/\s+/g, ' ').trim();
    /* Reads text from a CSV file as Excel saves it: semicolon, comma or tab, with quoted fields. */
    function parseCSV(text) {
        const src = String(text ?? '').replace(/^\uFEFF/, ''), first = src.split(/\r?\n/).find(l => l.trim()) || '';
        const sep = [';', '\t', ','].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
        const rows = [];
        let row = [], cell = '', quoted = false;
        for (let i = 0; i < src.length; i++) {
            const c = src[i];
            if (quoted) {
                if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
                else if (c === '"') quoted = false;
                else cell += c;
            }
            else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
            else if (c === sep) { row.push(cell); cell = ''; }
            else if (c === '\n' || c === '\r') {
                if (c === '\r' && src[i + 1] === '\n') i++;
                row.push(cell); rows.push(row); row = []; cell = '';
            }
            else cell += c;
        }
        if (cell || row.length) { row.push(cell); rows.push(row); }
        return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
    }
    /* Which column holds what, from the header row. Each field gets at most one column. */
    function guessColumns(headers) {
        const map = {}, used = new Set();
        for (const [key, , re] of IMPORT_FIELDS) {
            const i = headers.findIndex((h, i) => !used.has(i) && re.test(headKey(h)));
            map[key] = i;
            if (i >= 0) used.add(i);
        }
        return map;
    }
    const pad = n => String(n).padStart(2, '0');
    /* A date as written in Swedish files: 2026-12-24, 24/12/2026, 24.12.2026, 24/12, or an Excel date number. Empty when it cannot be read. */
    function readDay(value) {
        const v = String(value ?? '').trim();
        if (!v) return '';
        let y, m, d, r;
        if ((r = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [, y, m, d] = r;
        else if ((r = v.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?$/))) { [, d, m, y] = r; y = y ? (y.length === 2 ? '20' + y : y) : day().slice(0, 4); }
        else if (/^\d{5}(\.\d+)?$/.test(v)) { const x = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86400000); [y, m, d] = [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()]; }
        else return '';
        const x = new Date(Number(y), Number(m) - 1, Number(d));
        if (x.getFullYear() !== Number(y) || x.getMonth() !== Number(m) - 1 || x.getDate() !== Number(d) || Number(y) < 2000 || Number(y) > 2100) return '';
        return `${y}-${pad(m)}-${pad(d)}`;
    }
    const COLOR_WORDS = Object.fromEntries(Object.entries(CAR_COLORS).map(([k, [name]]) => [name.toLowerCase(), k]));
    const readColor = v => { const t = String(v || '').trim().toLowerCase(); return COLOR_WORDS[t] || COLOR_WORDS[t.replace(/a$/, '')] || (/metallic|metall/.test(t) && COLOR_WORDS[t.split(/\s/)[0]]) || ''; };
    /* rows: the file's rows, the first being the header. map: field → column index (-1 for none).
       Returns the jobs to add and the rows skipped, each with its row number in the file. */
    function importPlan(w, rows, map) {
        const body = rows.slice(1), add = [], skip = [], seen = new Set(w.jobs.filter(j => !closed(j)).map(j => regKey(j.reg)));
        const get = (r, k) => map[k] >= 0 ? String(r[map[k]] ?? '').trim() : '';
        body.forEach((r, i) => {
            const line = i + 2, reg = get(r, 'reg').replace(/\s+/g, ' ').toUpperCase(), key = regKey(reg);
            if (!r.some(x => String(x).trim())) return;
            if (!key) return skip.push({ line, reason: 'Registreringsnummer saknas' });
            if (reg.length > 24) return skip.push({ line, reg, reason: 'Registreringsnumret är för långt' });
            if (seen.has(key)) return skip.push({ line, reg, reason: add.some(x => regKey(x.reg) === key) ? 'Står redan på en rad ovanför' : 'Finns redan som pågående jobb' });
            if (add.length >= IMPORT_MAX) return skip.push({ line, reg, reason: `Högst ${IMPORT_MAX} jobb åt gången` });
            seen.add(key);
            const rawDue = get(r, 'due'), due = readDay(rawDue);
            add.push({ line, reg, car: get(r, 'car').slice(0, 80), customer: get(r, 'customer').slice(0, 80), contact: get(r, 'contact').slice(0, 80), description: get(r, 'description').slice(0, 1000), due, dueUnread: !!rawDue && !due, carColor: readColor(get(r, 'carColor')) });
        });
        return { add, skip };
    }
    /* Adds the planned jobs as drafts. An imported draft asks to be completed the day before it is due, so a big import does not fill Idag. */
    function importJobs(w, a, plan, fileName = '') {
        requireAdmin(w, a);
        ensure(plan.add.length, 'Det finns inga jobb att lägga in.');
        const made = [];
        for (const x of [...plan.add].reverse()) {
            const j = createJob(w, a, { reg: x.reg, car: x.car, customer: x.customer, contact: x.contact, description: x.description || 'Ej beskrivet i filen', due: x.due || day(3), carColor: x.carColor });
            j.imported = day();
            j.history[0].text = `Importerat från ${fileName ? fileName : 'fil'}, rad ${x.line}.`;
            made.push(j);
        }
        return made.reverse();
    }
    /* Before and after photos the workshop chooses to show on the customer's page. show: 'before', 'after' or nothing (only the workshop sees it). */
    const PHOTO_SHOW = { before: 'Före', after: 'Efter' };
    function showPhoto(w, a, jid, pid, show) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid), p = j.photos.find(x => x.id === pid);
        ensure(p, 'Fotot finns inte på jobbet.');
        ensure(!show || Object.hasOwn(PHOTO_SHOW, show), 'Ogiltigt val.');
        if ((p.show || '') === (show || ''))
            return;
        if (show)
            p.show = show;
        else
            delete p.show;
        note(w, j, a, show ? `Foto visas för kunden (${PHOTO_SHOW[show].toLowerCase()}): ${p.name}` : `Foto visas inte längre för kunden: ${p.name}`);
    }
    const customerPhotos = j => linkOpen(j) ? { before: j.photos.filter(p => p.show === 'before'), after: j.photos.filter(p => p.show === 'after') } : { before: [], after: [] };
    /* What the customer can say yes to on the status page: open work that waits only on the customer's order or price approval.
       A task the customer or the insurer has already said no to is left to the workshop. */
    const customerWork = t => { const n = t.name.replace(/^tillägg:\s*/i, '').trim(); return n.charAt(0).toUpperCase() + n.slice(1); };
    function customerAsks(w, j) {
        if (!linkOpen(j) || j.stage === 'draft')
            return [];
        return j.tasks.filter(t => !finished(t)).flatMap(t => {
            const a = approval(w, j, t);
            if (a.code !== 'wait' || !a.missing)
                return [];
            const m = missingFor(t, a.missing);
            return m.insurer ? [] : [{ id: t.id, name: customerWork(t), extra: /^tillägg:/i.test(t.name), keys: m.keys, insurance: t.payer === 'insurance' }];
        });
    }
    const kr = n => Math.round(n).toLocaleString('sv-SE').replace(/\u00a0/g, ' ') + ' kr';
    /* The price in words the customer can say yes to. Empty when the workshop has not set one. */
    function customerPrice(j) {
        const p = j.price || {};
        if (!p.base)
            return '';
        if (p.form === 'fixed')
            return `Fast pris ${kr(p.base)}.`;
        if (p.form === 'ceiling')
            return `Högst ${kr(p.base)}.`;
        if (p.form === 'running')
            return `Löpande pris. Uppskattat ${kr(p.base)}.`;
        const margin = Math.min(p.base * (p.percent || 0) / 100, p.cap ?? Infinity);
        return margin > 0 ? `Ungefär ${kr(p.base)}, högst ${kr(p.base + margin)}.` : `Ungefär ${kr(p.base)}.`;
    }
    /* The customer answers on the status page. Yes needs a typed name as the signature; it is stored with the answer and shown to the workshop.
       tids: the tasks the customer saw, so an answer never covers work that was added after the page was opened. */
    function customerDecide(w, token, input) {
        const j = w.jobs.find(j => j.share?.token === token);
        ensure(j && linkOpen(j), 'Länken gäller inte längre.');
        const asks = customerAsks(w, j), tids = input.tids || [];
        ensure(tids.length && tids.every(id => asks.some(x => x.id === id)), 'Arbetet har ändrats. Ladda om sidan och försök igen.');
        ensure(['yes', 'no'].includes(input.decision), 'Ogiltigt svar.');
        const signer = String(input.name || '').replace(/\s+/g, ' ').trim();
        ensure(input.decision === 'no' || signer.length >= 2, 'Skriv ditt namn för att signera.');
        ensure(signer.length <= 80, 'Namnet är för långt.');
        ensure(input.decision === 'no' || input.agree, 'Kryssa i att du godkänner arbetet och priset.');
        const who = signer || j.customer || 'Kunden', at = now(), price = customerPrice(j), chosen = asks.filter(x => tids.includes(x.id));
        for (const x of chosen) {
            const t = j.tasks.find(t => t.id === x.id);
            for (const k of x.keys)
                t.approvals[k] = { version: t.version, decision: input.decision, ref: input.decision === 'yes' ? `Signerat av ${who} på statussidan` : 'Nej på statussidan', source: 'Kunden via statussidan', date: day(), terms: k === 'payment' ? (price || j.price?.terms || 'Enligt verkstadens prisuppgift') : '', registered: at, actor: 'customer', ...(input.decision === 'yes' ? { signed: who } : {}) };
            j.history.unshift({ at, actor: who, text: `${t.name} · ${x.keys.map(k => LABEL[k]).join(', ')}: ${input.decision === 'yes' ? `godkänt och signerat av ${who}` : 'kunden sa nej'} på statussidan${x.keys.includes('payment') && price ? ' · ' + price : ''}` });
        }
        const list = chosen.map(x => x.name.toLowerCase()).join(', ');
        const text = input.decision === 'yes' ? `Jag godkänner: ${list}.${chosen.some(x => x.keys.includes('payment')) && price ? ' Pris: ' + price : ''}\nSignerat: ${who}` : `Nej tack till: ${list}.`;
        const m = { id: uid(), from: 'customer', kind: 'decision', decision: input.decision, text, at, ...(input.decision === 'yes' ? { handled: at } : {}) };
        j.messages = [...messages(j), m];
        customerNotice(w, j, m, false, chosen.map(x => x.name).join(', '));
        return m;
    }
    /* Notes about a customer or a car. They belong to the workshop, not to one job, so they show up again on the next job for the same customer or car.
       Only leads see and write them. The customer never sees them. A car is known by its registration number, a customer by the name on the job. */
    const NOTE_MAX = 500;
    const regKey = reg => String(reg || '').toUpperCase().replace(/[^A-Z0-9ÅÄÖ]/g, '');
    const nameKey = name => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const noteKey = (j, kind) => kind === 'car' ? regKey(j.reg) : nameKey(j.customer);
    function notesFor(w, j) {
        const car = regKey(j.reg), cust = nameKey(j.customer);
        return (w.notes || []).filter(n => n.kind === 'car' ? car && n.key === car : cust && n.key === cust).sort((a, b) => b.at.localeCompare(a.at));
    }
    function saveNote(w, a, jid, { id = '', kind = 'customer', text, important = false }) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid);
        const t = String(text ?? '').replace(/\r\n?/g, '\n').trim();
        ensure(t, 'Skriv en anteckning.');
        ensure(t.length <= NOTE_MAX, `Anteckningen får vara högst ${NOTE_MAX} tecken.`);
        if (!Array.isArray(w.notes))
            w.notes = [];
        if (id) {
            const n = notesFor(w, j).find(x => x.id === id);
            ensure(n, 'Anteckningen finns inte.');
            Object.assign(n, { text: t, important: !!important, edited: now(), editedBy: a.id });
            return n;
        }
        ensure(['customer', 'car'].includes(kind), 'Välj om anteckningen gäller kunden eller bilen.');
        ensure(noteKey(j, kind), kind === 'car' ? 'Jobbet saknar registreringsnummer.' : 'Skriv in kundens namn på jobbet först.');
        const n = { id: uid(), kind, key: noteKey(j, kind), label: kind === 'car' ? j.reg : j.customer.trim(), text: t, important: !!important, at: now(), by: a.id };
        w.notes.push(n);
        return n;
    }
    function removeNote(w, a, id) {
        requireAdmin(w, a);
        ensure((w.notes || []).some(n => n.id === id), 'Anteckningen finns inte.');
        w.notes = w.notes.filter(n => n.id !== id);
    }
    /* Suggestions for "Att tänka på": only things that have happened, counted by fixed rules from this customer's jobs. No guessing and no judgement.
       Nothing is saved until a lead says so, and an answered suggestion (saved or turned down) never comes back. */
    const ASKS_READY = /(när|hur länge|hur lång tid)[^.!?]*(klar|färdig|hämta)|(blir|är)[^.!?]*\b(klar|färdig)/i;
    const LATE_PAY_DAYS = 3;
    const daysBetween = (from, to) => Math.round((new Date(to + 'T12:00:00') - new Date(from + 'T12:00:00')) / 86400000);
    const monthOf = iso => { const d = new Date(iso + 'T12:00:00'), m = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'][d.getMonth()]; return d.getFullYear() === new Date().getFullYear() ? m : `${m} ${d.getFullYear()}`; };
    const dayCount = n => n === 1 ? '1 dag' : n + ' dagar';
    function noteHints(w, j) {
        const cust = nameKey(j.customer);
        if (!cust || closed(j))
            return [];
        const seen = new Set(w.seenHints || []), jobs = w.jobs.filter(x => nameKey(x.customer) === cust).sort((a, b) => b.created.localeCompare(a.created));
        const past = jobs.filter(x => x.id !== j.id);
        const late = past.filter(x => x.delivered && x.originalDue && x.delivered > x.originalDue).map(x => ({ id: 'late:' + x.id, text: `Jobbet i ${monthOf(x.delivered)} lämnades ut ${dayCount(daysBetween(x.originalDue, x.delivered))} efter utlovad dag.` }));
        const paid = past.filter(x => x.invoice?.date).map(x => { const due = addDays(x.invoice.date, payDays(w)), over = daysBetween(due, x.paid?.date || day()); return over >= LATE_PAY_DAYS ? { id: 'paid:' + x.id, text: x.paid ? `Betalade fakturan ${dayCount(over)} efter förfallodagen (jobbet i ${monthOf(x.invoice.date)}).` : `Fakturan från ${dayText(x.invoice.date)} var inte betald i tid.` } : null; }).filter(Boolean);
        const asked = jobs.map(x => { const n = messages(x).filter(m => m.from === 'customer' && ASKS_READY.test(m.text)).length; return n >= 2 ? { id: 'asked:' + x.id, text: `Frågade ${n} gånger när bilen blir klar (jobbet i ${monthOf(x.created)}).` } : null; }).filter(Boolean);
        /* The newest of each kind, so one habit is not listed three times. Two at most keeps the box short. */
        return [late, asked, paid].map(list => list.find(h => !seen.has(h.id))).filter(Boolean).slice(0, 2);
    }
    function answerHint(w, a, jid, hintId, keep) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid), hint = noteHints(w, j).find(h => h.id === hintId);
        ensure(hint, 'Förslaget finns inte längre.');
        if (keep)
            saveNote(w, a, jid, { kind: 'customer', text: hint.text, important: true });
        w.seenHints = [...(w.seenHints || []), hint.id];
    }
    /* Other jobs for the same car or the same customer, up to the day this job came in, newest first. */
    function earlierVisits(w, j) {
        const car = regKey(j.reg), cust = nameKey(j.customer);
        return w.jobs.filter(x => x.id !== j.id && x.created <= j.created && ((car && regKey(x.reg) === car) || (cust && nameKey(x.customer) === cust))).sort((a, b) => b.created.localeCompare(a.created));
    }
    const HINDERS = ['stopped', 'problem', 'supplement', 'answer', 'part', 'price', 'draft'];
    function jobHinder(w, j) {
        if (closed(j))
            return null;
        const item = concerns(w, j).filter(x => HINDERS.includes(x.type)).sort((a, b) => b.rank - a.rank)[0];
        if (item)
            /* The heading is the same step as in Idag and Jobb. The problem is the first sentence under it. */
            return { tone: ['stopped', 'problem'].includes(item.type) ? 'stopped' : 'waiting', title: item.text, detail: item.issue && item.issue !== item.text ? `${item.issue.replace(/\.$/, '')}. ${item.why}` : item.why, item };
        const status = displayStatus(w, j);
        if (status?.code !== 'waiting' || !status.task)
            return null;
        const info = waitInfo(w, j, status.task), t = status.task, doer = member(w, t.assignee)?.name || 'Ingen';
        const title = info.cause === 'person' ? `${info.blocker} är upptagen` : info.cause === 'resource' ? `${info.blocker} används` : info.cause === 'dep' ? `${upper(lower(t.name))} väntar på ett annat moment` : info.line;
        const detail = info.cause === 'person' || info.cause === 'resource' ? `${info.busy} ${t.name} kan starta när ${info.cause === 'person' ? doer : info.blocker} är ledig.` : info.cause === 'dep' ? `${t.name} kan starta när ${info.blocker} är klar.` : status.reason;
        return { tone: 'waiting', title, detail, item: { type: 'wait', cause: info.cause, tid: t.id, jobId: j.id } };
    }
    function applyAnswer(w, a, jid, answer, data) {
        requireAdmin(w, a);
        const j = scopedJob(w, jid);
        ensure(['yes', 'pending', 'no'].includes(data.decision), 'Välj ett svar.');
        ensure(['Telefon', 'Mejl', 'Sms', 'På plats'].includes(data.channel), 'Välj hur du fick svaret.');
        ensure(data.date && data.date <= day(), 'Svaret kan inte ha kommit ett datum som inte har varit.');
        ensure(!answer.payment || data.decision !== 'yes' || data.terms?.trim(), 'Skriv vem som betalar och vilka villkor som gäller.');
        const ref = data.note?.trim() ? `${data.channel}. ${data.note.trim()}` : data.channel;
        if (answer.stopped && data.decision === 'pending') {
            ensure(!closed(j), 'Jobbet är avslutat.');
            note(w, j, a, `Inget nytt besked från ${answer.source} (${ref}).`);
            if (j.case && answer.parts.some(p => j.tasks.find(t => t.id === p.tid)?.payer === 'insurance')) {
                j.case.lastContact = data.date;
                j.case.followup = day(1);
            }
            else
                j.followup = day(1);
            return j;
        }
        for (const p of answer.parts)
            recordDecision(w, a, jid, [p.tid], { decision: data.decision, keys: p.keys, source: answer.source, ref, date: data.date, terms: data.terms || '', granted: data.granted, followup: day(1) });
        if (!j.case || !answer.parts.some(p => j.tasks.find(t => t.id === p.tid)?.payer === 'insurance'))
            j.followup = day(1);
        return j;
    }
    function answerOutcome(before, jid, answer, data) {
        const w = structuredClone(before), a = { id: owner(w).id, role: 'admin' };
        if (!['yes', 'pending', 'no'].includes(data.decision))
            return null;
        if (answer.payment && data.decision === 'yes' && !data.terms?.trim())
            return { tone: 'neutral', text: 'Skriv vem som betalar och vilka villkor som gäller. Sedan kan du spara.' };
        applyAnswer(w, a, jid, answer, { ...data, channel: 'Telefon', date: day() });
        const j = scopedJob(w, jid), ts = answer.parts.map(p => scopedTask(j, p.tid)), work = answer.work;
        const name = t => member(w, t.assignee)?.name || 'Ingen';
        if (data.decision === 'no')
            return { tone: 'stopped', text: ts.length === 1 ? `När du sparar stoppas ${work}. ${name(ts[0])} kan inte starta.` : `När du sparar stoppas ${ts.length} moment.` };
        if (data.decision === 'pending')
            return { tone: 'neutral', text: `Inget ändras. ${upper(work)} väntar fortfarande på ${answer.by}.` };
        const ready = ts.filter(t => readiness(w, j, t).ready || t.status === 'running');
        if (ready.length === ts.length)
            return { tone: 'ready', text: ts.length === 1 ? `När du sparar kan ${name(ts[0])} starta ${workName(ts[0])} ${relDay(ts[0].date)} ${ts[0].time}.` : `När du sparar kan alla ${ts.length} moment starta.` };
        if (ready.length)
            return { tone: 'ready', text: `När du sparar kan ${name(ready[0])} starta ${workName(ready[0])} ${relDay(ready[0].date)} ${ready[0].time}. ${ts.length - ready.length === 1 ? 'Ett moment' : ts.length - ready.length + ' moment'} väntar sedan på annat.` };
        const t = ts[0], info = waitInfo(w, j, t);
        if (info?.cause === 'problem' || (info?.code === 'stopped' && t.problem))
            return { tone: 'waiting', text: `${upper(workObject(t))} får alla klartecken. Markera problemet som löst innan ${name(t)} fortsätter.` };
        if (info?.cause === 'answer')
            return { tone: 'waiting', text: `${upper(workObject(t))} behöver också ja från ${waitWho(info)} innan ${name(t)} kan starta.` };
        const until = { dep: `${info?.blocker} är klar`, part: `${lower(info?.blocker || '')} har kommit`, resource: `${info?.blocker} är ledig`, person: `${info?.blocker} är ledig` }[info?.cause] || 'resten är klart';
        return { tone: 'waiting', text: `${upper(workObject(t))} får alla klartecken, men kan starta först när ${until}.` };
    }
    /* V3 Medarbetarens vy (bild 2): what can I start now, and why the rest must wait. */
    function workerReason(w, j, t) {
        const info = waitInfo(w, j, t);
        if (!info)
            return '';
        if (info.code === 'stopped')
            return info.cause === 'answer' ? `Börja inte. ${info.line}.` : `Stoppat. ${t.problem || 'Ett problem är anmält.'}`;
        if (info.code !== 'waiting')
            return '';
        if (info.cause === 'answer')
            return info.answerer === 'insurance' ? 'Börja inte. Försäkringen har inte svarat.' : 'Börja inte. Kunden har inte sagt ja än.';
        if (info.cause === 'dep') {
            const dep = j.tasks.find(x => x.name === info.blocker && x.status !== 'done'), who = dep && dep.assignee !== t.assignee ? member(w, dep.assignee)?.name : '';
            return who ? `Börja när ${who} är klar med ${lower(dep.name)}.` : `Börja när ${lower(info.blocker)} är klar.`;
        }
        if (info.cause === 'part')
            return `Börja inte. ${info.blocker} har inte kommit.`;
        if (info.cause === 'resource' && !w.jobs.some(x => x.tasks.some(y => y.id !== t.id && y.status === 'running' && y.resource === t.resource && y.assignee === t.assignee)))
            return `${info.busy.replace(' just nu.', '')} just nu. Börja när den är ledig.`;
        if (info.cause === 'person' || info.cause === 'resource') {
            const other = w.jobs.flatMap(x => x.tasks.filter(y => y.id !== t.id && y.assignee === t.assignee && y.status === 'running').map(() => x))[0];
            return `Gör klart ${other?.car || 'det du har påbörjat'} först.`;
        }
        if (info.cause === 'draft')
            return 'Arbetsordern är inte klar.';
        return info.line ? info.line + '.' : '';
    }
    function workerList(w, personId) {
        const all = w.jobs.filter(j => !closed(j) && j.stage !== 'draft').flatMap(j => j.tasks.filter(t => t.assignee === personId && !finished(t)).map(t => ({ job: j, task: t, status: displayStatus(w, j, t) })))
            .sort((a, b) => (a.task.date + a.task.time).localeCompare(b.task.date + b.task.time));
        const running = all.find(x => x.task.status === 'running'), ready = all.filter(x => x.status.code === 'ready');
        const now = running || ready[0] || null;
        return { now, next: ready.filter(x => x !== now), blocked: all.filter(x => x !== now && !['ready', 'running'].includes(x.status.code)).map(x => ({ ...x, reason: workerReason(w, x.job, x.task) })) };
    }
    /* V3 Planering (bild 2 och 4): one row per person on a time axis. Finished work is left out (Fredriks beslut efter etapp 5). */
    const minutesOf = time => { const [h, m] = String(time || '08:00').split(':').map(Number); return h * 60 + (m || 0); };
    function planLine(w, j, t, status) {
        if (status.code === 'stopped') {
            const info = waitInfo(w, j, t);
            if (info.cause === 'problem') return 'Problem anmält';
            return info.answerer === 'insurance' ? 'Stoppad av försäkringen' : info.answerer === 'customer' ? 'Stoppad av kunden' : 'Stoppad';
        }
        if (status.code === 'draft') return 'Jobbet är inte färdigt';
        return waitInfo(w, j, t).pill || status.label;
    }
    const PLAN_VIEW = { from: 7, to: 16 };
    const inShopOn = (j, date) => !closed(j) || (j.stage !== 'closed' && j.delivered && j.delivered >= date);
    /* Dates that have unfinished, assigned work: drives the red arrow at Fre for weekend work. */
    const plannedDates = w => new Set(w.jobs.flatMap(j => j.tasks.filter(t => t.assignee && !finished(t) && inShopOn(j, t.date)).map(t => t.date)));
    function planDay(w, date) {
        const inShop = j => inShopOn(j, date);
        const items = w.jobs.filter(inShop).flatMap(j => j.tasks.filter(t => t.date === date && t.assignee && !finished(t)).map(t => {
            const start = minutesOf(t.time);
            return { job: j, task: t, status: displayStatus(w, j, t), start, end: start + Math.max(15, Number(t.minutes) || 0), clash: t.status === 'done' ? [] : conflicts(w, j, t) };
        }));
        const clashes = new Set(items.flatMap(x => x.clash.map(c => [x.task.id, c.taskId].sort().join('|')))).size;
        /* The axis is the whole day; 07 to 16 is what shows first. late/early: something after 16 or before 07, each shown by a red arrow. */
        const from = 0, to = 24, late = items.some(x => x.end > PLAN_VIEW.to * 60), lastEnd = Math.max(0, ...items.map(x => x.end)), early = items.some(x => x.start < PLAN_VIEW.from * 60), firstStart = Math.min(24 * 60, ...items.map(x => x.start));
        const open = items.filter(x => x.task.status !== 'done'), blocked = open.filter(x => ['waiting', 'stopped', 'draft'].includes(x.status.code));
        const rank = { stopped: 0, draft: 1, waiting: 2 };
        const rows = [...w.members].sort((a, b) => (a.role === 'admin') - (b.role === 'admin')).map(m => {
            const mine = items.filter(x => x.task.assignee === m.id).sort((a, b) => a.start - b.start || (a.task.status === 'done') - (b.task.status === 'done')), ends = [];
            const blocks = mine.map(x => { let lane = ends.findIndex(e => e <= x.start); if (lane < 0) { lane = ends.length; ends.push(0); } ends[lane] = x.end; return { ...x, lane }; });
            const stuck = blocks.filter(x => x.task.status !== 'done' && x.status.code in rank).sort((a, b) => rank[a.status.code] - rank[b.status.code] || a.start - b.start)[0];
            const doneToday = !blocks.length && w.jobs.some(j => j.tasks.some(t => t.assignee === m.id && t.date === date && t.status === 'done'));
            const clashed = blocks.find(x => x.clash.length);
            const line = doneToday ? { tone: 'done', text: 'Klart för dagen' } : !blocks.length ? { tone: 'none', text: 'Inget planerat' } : clashed ? { tone: 'clash', text: `${clashed.job.reg} ${clashText(clashed.clash).charAt(0).toLowerCase()}${clashText(clashed.clash).slice(1)}` } : stuck ? { tone: stuck.status.code, text: planLine(w, stuck.job, stuck.task, stuck.status) } : { tone: 'ok', text: 'Enligt plan' };
            return { member: m, blocks, lanes: Math.max(1, ends.length), line };
        });
        return { date, from, to, view: PLAN_VIEW, late, lastEnd, early, firstStart, rows, open: open.length, blocked: blocked.length, clashes };
    }

    /* Notices. A job order goes to the person who does the task: they confirm it with OK or answer with a short message.
       The confirmation and the message go back to the workshop lead. Problems that a worker reports also end up here.
       Everything is stored with the workspace on this device, but not in an export or backup. In the demo it shows when you switch to that person. */
    /* A workshop can run the app for the lead only. A person without the app gets no orders, and nobody waits for their OK. */
    const usesApp = (w, id) => { const m = member(w, id); return !!m && (m.role === 'admin' || !m.noApp); };
    function inbox(w) { if (!Array.isArray(w.notices)) w.notices = []; return w.notices; }
    function notify(w, n) { const x = { id: uid(), at: now(), from: '', jobId: '', taskId: '', lines: [], read: false, answer: null, handled: false, ...n }; inbox(w).unshift(x); return x; }
    /* What the customer writes or decides on the status page reaches every lead. Several questions in a row are one notice, with the latest text.
       It counts as read for everyone once the customer has been answered. */
    function customerNotice(w, j, m, more = false, what = '') {
        const who = addressee(j.customer), decision = m.kind === 'decision';
        for (const lead of leads(w)) {
            const old = more && !decision ? inbox(w).find(n => n.kind === 'customer' && n.to === lead.id && n.jobId === j.id && !n.handled) : null;
            if (old)
                w.notices = inbox(w).filter(n => n !== old);
            const count = (old?.count || 0) + 1;
            notify(w, { kind: decision ? 'decision' : 'customer', to: lead.id, jobId: j.id, at: m.at, count,
                title: decision ? `${who} ${m.decision === 'yes' ? 'har godkänt' : 'sa nej'}` : count > 1 ? `${who} har skrivit ${count} meddelanden` : `${who} har skrivit`,
                lines: [decision ? what : `”${preview(m.text)}”`] });
        }
    }
    function settleCustomer(w, j) { for (const n of inbox(w)) if (n.jobId === j.id && ['customer', 'decision'].includes(n.kind)) n.handled = n.read = true; }
    /* Whether a notice from the customer still waits for an answer. */
    function customerWaits(w, n) { const j = w.jobs.find(x => x.id === n.jobId); return ['customer', 'decision'].includes(n.kind) && !n.handled && !!j && unanswered(j); }
    /* Questions that came before these notices existed get theirs once. */
    function catchUpNotices(w) {
        if (w.customerNotices)
            return w;
        w.customerNotices = true;
        for (const j of w.jobs.filter(unanswered)) {
            const m = messages(j).at(-1);
            if (m.kind !== 'decision') customerNotice(w, j, m);
        }
        inbox(w).sort((a, b) => b.at.localeCompare(a.at));
        return w;
    }
    const planOf = (w, t) => `${relDay(t.date)} kl. ${t.time}, ${t.minutes} min${t.resource ? ', ' + (w.resources.find(r => r.id === t.resource)?.name || 'resurs') : ''}`;
    function order(w, a, j, to, taskId, title, line) {
        if (!to || to === a.id || !usesApp(w, to))
            return null;
        const open = inbox(w).find(n => n.kind === 'order' && !n.answer && n.to === to && n.jobId === j.id && n.taskId === taskId);
        if (open) {
            /* One open order per task and person, so a busy day does not stack up dialogs. */
            if (!open.lines.includes(line))
                open.lines.push(line);
            if (open.title !== title && open.title !== 'Nytt moment')
                open.title = 'Ändringar';
            open.at = now();
            open.read = false;
            return open;
        }
        return notify(w, { kind: 'order', to, from: a.id, jobId: j.id, taskId, title, lines: [line] });
    }
    function withdraw(w, to, jobId, taskId) { for (const n of inbox(w))
        if (n.kind === 'order' && !n.answer && n.to === to && n.jobId === jobId && (taskId === null || n.taskId === taskId))
            n.answer = { type: 'withdrawn', at: now() }; }
    function info(w, a, j, to, title, line) { if (to && to !== a.id && usesApp(w, to))
        notify(w, { kind: 'info', to, from: a.id, jobId: j.id, title, lines: [line] }); }
    const assignees = j => [...new Set(j.tasks.filter(t => !finished(t) && t.assignee).map(t => t.assignee))];
    function jobChanged(w, a, j, line) { for (const to of assignees(j))
        order(w, a, j, to, '', 'Ändring i jobbet', line); }
    /* A reply goes back to the lead who sent the order. Problems and damage go to every lead. */
    function toLead(w, a, j, kind, title, line, extra = {}, to = null) {
        const targets = to ? [to] : leads(w).map(m => m.id);
        return targets.filter(id => id !== a.id && member(w, id)?.role === 'admin').map(id => notify(w, { kind, to: id, from: a.id, jobId: j?.id || '', title, lines: [line], ...extra }))[0]; }
    const sender = (w, n) => member(w, n.from)?.role === 'admin' ? n.from : owner(w)?.id;
    function answerOrder(w, a, id, data) {
        const n = inbox(w).find(x => x.id === id);
        ensure(n && n.kind === 'order' && n.to === a.id, 'Ordern finns inte.');
        ensure(!n.answer, 'Ordern är redan besvarad.');
        const who = member(w, a.id)?.name || 'Medarbetaren', j = w.jobs.find(x => x.id === n.jobId), t = j?.tasks.find(x => x.id === n.taskId);
        const about = `${n.title}${t ? ': ' + t.name : ''}${j ? ' · ' + j.car + ' ' + j.reg : ''}`;
        if (data.type === 'message') {
            const text = String(data.text || '').trim();
            ensure(text, 'Skriv ett kort meddelande.');
            ensure(text.length <= 200, 'Meddelandet får vara högst 200 tecken.');
            n.answer = { type: 'message', text, at: now() };
            toLead(w, a, j, 'reply', `Meddelande från ${who}`, text, { taskId: n.taskId, orderId: n.id, about }, sender(w, n));
            if (j) note(w, j, a, `${who} svarade på ordern (${n.title}): ${text}`);
        }
        else {
            n.answer = { type: 'ok', at: now() };
            toLead(w, a, j, 'ack', `${who} har tagit emot`, about, { taskId: n.taskId, orderId: n.id }, sender(w, n));
            if (j) note(w, j, a, `${who} bekräftade ordern: ${n.title}.`);
        }
        n.read = true;
        return n;
    }
    /* A message is settled when the lead keeps the person, or when the task has already moved to someone else. */
    function replyOpen(w, n) {
        if (n.kind !== 'reply' || n.handled)
            return false;
        const j = w.jobs.find(x => x.id === n.jobId), t = j?.tasks.find(x => x.id === n.taskId);
        if (!j || closed(j) || (t && (finished(t) || t.assignee !== n.from)))
            return false;
        return true;
    }
    function handleReply(w, a, id) { requireAdmin(w, a); const n = inbox(w).find(x => x.id === id); ensure(n && n.kind === 'reply', 'Meddelandet finns inte.'); n.handled = true; n.read = true; const j = w.jobs.find(x => x.id === n.jobId); if (j)
        note(w, j, a, `Svar till ${member(w, n.from)?.name || 'medarbetaren'}: behåller planeringen.`); }
    function orderOpen(w, n) {
        if (n.kind !== 'order' || n.answer)
            return false;
        const j = w.jobs.find(x => x.id === n.jobId), t = j?.tasks.find(x => x.id === n.taskId);
        return !!j && !closed(j) && usesApp(w, n.to) && (!n.taskId || (t && !finished(t) && t.assignee === n.to));
    }
    const noticesFor = (w, id) => inbox(w).filter(n => n.to === id);
    const unread = (w, id) => noticesFor(w, id).filter(n => !n.read).length;
    const pendingOrders = (w, id) => noticesFor(w, id).filter(n => orderOpen(w, n)).sort((a, b) => a.at.localeCompare(b.at));
    const pendingReplies = w => inbox(w).filter(n => replyOpen(w, n));
    function readNotice(w, a, id) { const n = inbox(w).find(x => x.id === id && x.to === a.id); if (n) n.read = true; }
    function readAll(w, a) { for (const n of noticesFor(w, a.id)) n.read = true; }
    /* What the assistant keeps an eye on: messages that wait for the lead, and orders nobody has confirmed. */
    function noticeActions(w) {
        const out = [], lead = id => member(w, id)?.name || owner(w)?.name || 'Arbetsledaren';
        for (const n of pendingReplies(w)) {
            const j = w.jobs.find(x => x.id === n.jobId);
            out.push({ jobId: n.jobId, tid: n.taskId, noticeId: n.id, type: 'reply', text: `Svara ${member(w, n.from)?.name || 'medarbetaren'}: ”${n.lines[0]}”`, detail: n.about || (j ? j.car + ' ' + j.reg : ''), priority: 96, date: day(), who: lead(n.to), lead: n.to });
        }
        for (const n of inbox(w).filter(n => orderOpen(w, n))) {
            const j = w.jobs.find(x => x.id === n.jobId), t = j.tasks.find(x => x.id === n.taskId), when = t?.date || day();
            out.push({ jobId: n.jobId, tid: n.taskId, noticeId: n.id, type: 'unconfirmed', text: `${member(w, n.to)?.name || 'Medarbetaren'} har inte bekräftat ordern`, detail: `${n.title}${t ? ': ' + t.name : ''} · ${j.car} ${j.reg}`, priority: when <= day(1) ? 85 : 50, date: when, who: lead(n.from), lead: n.from });
        }
        return out;
    }
    /* People. A lead adds workers. Only the owner adds leads or changes someone's role, and the owner always stays a lead. */
    function saveMember(w, a, { id = '', name, role = 'employee', app = true }) {
        requireAdmin(w, a);
        name = String(name || '').trim();
        ensure(name, 'Ange namn.');
        ensure(['admin', 'employee'].includes(role), 'Välj roll.');
        const m = id ? member(w, id) : null;
        ensure(!id || m, 'Personen finns inte.');
        if (m && m.id === owner(w).id)
            role = 'admin';
        if (role === 'admin' || m?.role === 'admin')
            ensure(isOwner(w, a) || (m?.id === a.id && role === 'admin'), 'Endast ägaren får lägga till eller ändra arbetsledare.');
        const x = m || { id: uid() };
        if (m && m.id === owner(w).id)
            setFullName(x, name);
        else
            x.name = name;
        x.role = role;
        if (role === 'admin' || app) delete x.noApp; else x.noApp = true;
        if (!m) w.members.push(x);
        return x;
    }
    /* Resources. One that is planned on open work cannot be removed. */
    const resourceUse = (w, id) => w.jobs.filter(j => !closed(j)).flatMap(j => j.tasks.filter(t => !finished(t) && t.resource === id));
    function saveResource(w, a, { id = '', name, area }) {
        requireAdmin(w, a);
        name = String(name || '').trim();
        ensure(name && (area === 'core' || w.modules.includes(area)), 'Ange giltig resurs.');
        const r = id ? w.resources.find(x => x.id === id) : null;
        ensure(!id || r, 'Resursen finns inte.');
        if (r && r.area !== area)
            ensure(!resourceUse(w, id).length, 'Resursen är planerad på moment och kan inte byta arbetsområde.');
        const x = r || { id: uid() };
        x.name = name;
        x.area = area;
        if (!r) w.resources.push(x);
        return x;
    }
    function removeResource(w, a, id) {
        requireAdmin(w, a);
        const used = resourceUse(w, id).length;
        ensure(!used, `Resursen är planerad på ${used === 1 ? 'ett moment' : used + ' moment'}. Flytta dem först.`);
        w.resources = w.resources.filter(r => r.id !== id);
    }
    const api = { catchUpNotices, customerWaits, noteHints, answerHint, conflicts, clashText, unsetPaid, partLater, reminderPresets, presetList, savePreset, removePreset, restorePreset, DEFAULT_PRESETS, PRESET_DAYS, PRESET_LABEL_MAX, stamp, reminderAt, dueAlarms, reminderGroups, saveReminder, moveReminder, setReminderDone, deleteReminder, PAID_HOW, PAY_DAYS, PAY_DAYS_MAX, payDays, dueDay, needsInvoice, unpaid, paidText, payAskDay, setPaid, flowNames, deliversToday, setFullName, fullName, FULL_NAME_MAX, nextStep, deliveryDay, deliveryLate, dayText, IMPORT_MAX, IMPORT_FIELDS, parseCSV, guessColumns, readDay, readColor, importPlan, importJobs, PHOTO_SHOW, showPhoto, customerPhotos, customerWork, customerAsks, customerPrice, customerDecide, NOTE_MAX, regKey, nameKey, notesFor, saveNote, removeNote, earlierVisits, MESSAGE_MAX, messages, unanswered, linkOpen, findShared, shareToken, markShared, phoneIn, customerWrite, workshopWrite, answeredElsewhere, markNotified, customerStatus, localDay, preview, leads, isOwner, requireOwner, saveMember, saveResource, removeResource, resourceUse, usesApp, inbox, answerOrder, handleReply, replyOpen, orderOpen, noticesFor, unread, pendingOrders, pendingReplies, readNotice, readAll, noticeActions, jobChanged, planOf, MODULES, planDay, plannedDates, DISPLAY_STATUS, workerList, workerReason, FLOW, concerns, waitInfo, jobSummary, flowStep, jobHinder, applyAnswer, answerOutcome, relDay, todayList, BUCKETS, workshopNow, deliveriesToday, addressee, LABEL, CAR_COLORS, carColor, uid, day, now, closed, finished, admin, owner, requireAdmin, scopedJob, scopedTask, member, ensure, note, necessary, approved, approval, readiness, displayStatus, transition, makeTask, addTask, recordDecision, revise, clearProblem, report, convertSupplement, assign, priceRisk, canDeliver, setStage, next, jobActions, actions, metrics, toggleModule, createWorkspace, createJob, conflicts };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.TarTekDomain = api;
})(globalThis);
