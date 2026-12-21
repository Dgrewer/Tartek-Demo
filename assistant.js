/* TarTek assistant: understands Swedish questions about the workshop and answers from the app's own data.
   It is rule based. It reads the question, finds dates, people, cars and registration numbers, and picks what to show.
   It never saves anything itself. A change is offered as a button that opens the usual dialog, where the lead confirms.
   The same answers are what a real AI service could later call as tools, so this layer stays when such a service is added. */
(function (root) {
    const D = root.TarTekDomain || (typeof require !== 'undefined' ? require('./domain') : null);
    const WEEKDAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];
    const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
    const DAY_MINUTES = 8 * 60;
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const norm = s => fold(s).replace(/[^\p{L}\p{N}\s/-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const words = l => l.split(' ');
    const has = (l, ...parts) => parts.some(p => l.includes(fold(p)));
    const hasWord = (l, ...ws) => { const set = new Set(words(l)); return ws.some(x => set.has(fold(x))); };
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const addDays = (day, n) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
    const weekday = day => new Date(day + 'T12:00:00').getDay();
    const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const hours = m => { const h = Math.round(m / 30) / 2; return String(h).replace('.', ',') + (h === 1 ? ' timme' : ' timmar'); };
    const name = (w, id) => D.member(w, id)?.name || 'Ingen';
    const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
    /* "på fredag" also gets the date, so a spoken answer is never unclear. */
    const dayText = d => { const r = D.relDay(d); if (!/^(på|i) /.test(r)) return r; const x = new Date(d + 'T12:00:00'); return r.startsWith('på ') ? `${r} ${x.getDate()} ${MONTHS[x.getMonth()]}` : r; };

    /* Dates: idag, imorgon, i övermorgon, igår, a weekday, "nästa fredag", "den 18", "18 december", "18/12" and "i veckan". */
    function parseDate(l, today = D.day()) {
        if (has(l, 'overmorgon'))
            return { date: addDays(today, 2) };
        if (has(l, 'imorgon', 'i morgon', 'imorron', 'i morron'))
            return { date: addDays(today, 1) };
        if (has(l, 'igar', 'i gar'))
            return { date: addDays(today, -1) };
        if (has(l, 'i veckan', 'denna vecka', 'den har veckan', 'resten av veckan'))
            return { date: today, to: addDays(today, (7 - weekday(today)) % 7), week: true };
        if (has(l, 'nasta vecka')) {
            const monday = addDays(today, ((8 - weekday(today)) % 7) || 7);
            return { date: monday, to: addDays(monday, 6), week: true };
        }
        let m = l.match(/(\d{4})-(\d{2})-(\d{2})/);
        if (m)
            return { date: m[0] };
        m = l.match(new RegExp(`(?:den )?(\\d{1,2})(?:e|:e)? (${MONTHS.map(fold).join('|')})`));
        if (m) {
            const month = MONTHS.map(fold).indexOf(m[2]), t = new Date(today + 'T12:00:00');
            let d = new Date(t.getFullYear(), month, Number(m[1]), 12);
            if (iso(d) < addDays(today, -60)) d = new Date(t.getFullYear() + 1, month, Number(m[1]), 12);
            return { date: iso(d) };
        }
        m = l.match(/(?:^| )(\d{1,2})\/(\d{1,2})(?: |$)/);
        if (m) {
            const t = new Date(today + 'T12:00:00');
            let d = new Date(t.getFullYear(), Number(m[2]) - 1, Number(m[1]), 12);
            if (iso(d) < addDays(today, -60)) d.setFullYear(d.getFullYear() + 1);
            return { date: iso(d) };
        }
        m = l.match(/(?:^| )den (\d{1,2})(?:e)?(?: |$)/);
        if (m && Number(m[1]) >= 1 && Number(m[1]) <= 31) {
            const t = new Date(today + 'T12:00:00');
            let d = new Date(t.getFullYear(), t.getMonth(), Number(m[1]), 12);
            if (iso(d) < today) d = new Date(t.getFullYear(), t.getMonth() + 1, Number(m[1]), 12);
            return { date: iso(d) };
        }
        const wd = WEEKDAYS.findIndex(x => hasWord(l, fold(x), fold(x) + 'en', fold(x) + 's'));
        if (wd >= 0) {
            let n = (wd - weekday(today) + 7) % 7;
            if (has(l, 'nasta ' + fold(WEEKDAYS[wd])) && n === 0) n = 7;
            return { date: addDays(today, n) };
        }
        if (has(l, 'idag', 'i dag', 'just nu', 'nu '))
            return { date: today, now: true };
        return null;
    }

    /* People are matched on their names, also with a genitive s ("Samirs"). */
    function findPeople(w, l) {
        const ws = new Set(words(l));
        return w.members.filter(m => { const n = norm(m.name); return n.split(' ').every(p => ws.has(p) || ws.has(p + 's')) || (n.length > 3 && l.includes(n)); });
    }

    /* Cars are matched on the registration number (also spoken as "a b c 1 2 3"), the make ("Volvon", "BMW:n"), the model or the customer's surname. */
    function findJobs(w, q) {
        const l = norm(q), flat = fold(q).replace(/[^a-z0-9]/g, '').toUpperCase(), ws = words(l.replace(/-/g, ' '));
        const scored = w.jobs.map(j => {
            let score = 0;
            const reg = j.reg.replace(/[^A-Z0-9]/gi, '').toUpperCase();
            if (reg && flat.includes(reg)) score += 10;
            else if (reg.length >= 6 && flat.includes(reg.slice(0, 3)) && flat.includes(reg.slice(3))) score += 6;
            const [make, ...model] = norm(j.car).split(' ');
            if (make.length >= 3 && ws.some(x => x === make || (x.startsWith(make) && x.length <= make.length + 3))) score += 4;
            if (model.some(m => m.length >= 2 && ws.includes(m))) score += 3;
            const last = norm(j.customer).split(' ').at(-1);
            if (last && last.length >= 3 && ws.some(x => x === last || x === last + 's')) score += 3;
            if (norm(j.customer).length > 5 && l.includes(norm(j.customer))) score += 4;
            const first = norm(j.customer).split(' ')[0];
            if (first && first.length >= 3 && first !== last && ws.some(x => x === first || x === first + 's')) score += 2;
            return { j, score };
        }).filter(x => x.score > 0);
        /* G17: an open job first, then one that still waits for an invoice or a payment, then the rest. */
        const open = scored.filter(x => !D.closed(x.j)), money = scored.filter(x => D.needsInvoice(x.j) || D.unpaid(x.j));
        const pool = (open.length ? open : money.length ? money : scored).sort((a, b) => b.score - a.score);
        return pool.filter(x => x.score === pool[0]?.score).map(x => x.j);
    }

    const carLine = j => `${j.car} ${j.reg}`;
    /* Answers with a list come as a short lead and one row per thing: a bold key (registration number, time or name), what it is about, and a smaller detail line.
       text holds the same answer as plain lines, for speech and for anything that only reads text. */
    const shortDay = d => new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
    const tidy = s => String(s || '').replace(/\d{4}-\d{2}-\d{2}/g, shortDay);
    const span = (a, b) => { const c = m => m % 60 ? clock(m) : String(Math.floor(m / 60)).padStart(2, '0'); return `${c(a)}–${c(b)}`; };
    const item = (key, main, sub, jobId, col) => ({ key: key || '', main: tidy(main), sub: tidy(sub), jobId: jobId || '', col: !!col });
    const say = st => st.reason && fold(st.reason).startsWith(fold(st.label)) ? st.reason : st.label + (st.reason ? ' – ' + st.reason : '');
    const plain = i => '• ' + [i.key, i.main, i.sub].filter(Boolean).join(' · ');
    const listAnswer = (lead, items, empty, extra = {}) => items.length ? { lead, items, text: [lead, ...items.map(plain)].join('\n'), ...extra } : { text: empty, ...extra };
    const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const taskLine = (w, j, t) => { const s = D.displayStatus(w, j, t); return `${t.name}: ${t.assignee ? name(w, t.assignee) : 'ingen ansvarig'}, ${dayText(t.date)} ${t.time} · ${s.label}${s.reason ? ' – ' + s.reason : ''}`; };
    const openJob = j => ({ label: `Öppna ${j.reg}`, act: 'open-job', id: j.id });
    const listOr = (rows, empty) => rows.length ? rows.join('\n') : empty;

    function jobAnswer(w, j) {
        const s = D.displayStatus(w, j), open = j.tasks.filter(t => !D.finished(t)), done = j.tasks.length - open.length;
        const state = D.unpaid(j) ? 'Väntar på betalning.' : D.needsInvoice(j) ? 'Utlämnad, inte fakturerad.' : j.paid ? 'Betald.' : say(s).replace(/[.]?$/, '.');
        const lead = `${carLine(j)}, ${j.customer}. ${state}`;
        const note = !D.closed(j) ? `Lämnas ut ${dayText(j.due)}. ${done} av ${j.tasks.length} moment klara.` : D.needsInvoice(j) ? 'Bilen är utlämnad och ska faktureras.' : D.unpaid(j) ? `Fakturerad ${shortDay(j.invoice.date)}. Inte betald ännu.` : j.paid ? D.paidText(j) + '.' : 'Jobbet är avslutat.';
        const items = open.map(t => { const st = D.displayStatus(w, j, t); return item(t.name, `${t.assignee ? name(w, t.assignee) : 'Ingen ansvarig'}, ${dayText(t.date)} ${t.time}`, say(st), j.id); });
        return { lead, note, items, text: [lead, note, ...items.map(plain)].join('\n'), buttons: [openJob(j)] };
    }

    /* What one person has on a day, with how much time is left of a normal day. */
    function personDay(w, m, date) {
        const row = D.planDay(w, date).rows.find(r => r.member.id === m.id), blocks = row?.blocks || [];
        const used = blocks.reduce((s, b) => s + (b.end - b.start), 0);
        const items = blocks.map(b => item(span(b.start, b.end), `${b.task.name}, ${b.job.reg}`, `${b.job.car} · ${b.status.label}`, b.job.id, true));
        const head = blocks.length ? `${m.name} ${dayText(date)}: ${blocks.length} moment, ${hours(used)} planerat.` : `${m.name} har inget planerat ${dayText(date)}.`;
        return { ...listAnswer(head, items, head), used };
    }

    function freeOn(w, date, people) {
        const rows = (people.length ? people : w.members).map(m => ({ m, used: personDay(w, m, date).used })).sort((a, b) => a.used - b.used);
        const items = rows.map(({ m, used }) => item(m.name, used < DAY_MINUTES ? `ungefär ${hours(DAY_MINUTES - used)} ledigt` : 'fullt', used ? hours(used) + ' planerat' : 'inget planerat', '', true));
        const free = rows.filter(x => x.used < DAY_MINUTES);
        return listAnswer(`${free.length ? `${free[0].m.name} har mest tid ${dayText(date)}.` : `Alla är fullbokade ${dayText(date)}.`} Räknat på en arbetsdag om 8 timmar:`, items, '');
    }

    function dayPlan(w, date) {
        const plan = D.planDay(w, date), rows = plan.rows.filter(r => r.blocks.length);
        if (!rows.length) return { text: `Inget är planerat ${dayText(date)}.`, buttons: [{ label: 'Öppna planeringen', act: 'assistant-plan', extra: date }] };
        const items = rows.flatMap(r => r.blocks.map(b => ({ b, r }))).sort((x, y) => x.b.start - y.b.start).map(({ b, r }) => item(span(b.start, b.end), `${b.task.name}, ${b.job.reg}`, r.member.name, b.job.id, true));
        return listAnswer(`${upper(dayText(date))}: ${count(items.length, 'moment', 'moment')} för ${count(rows.length, 'person', 'personer')}.`, items, '', { buttons: [{ label: 'Öppna planeringen', act: 'assistant-plan', extra: date }], planDate: date });
    }

    const actionRow = (w, a) => item(a.jobId ? w.jobs.find(j => j.id === a.jobId)?.reg || '' : '', a.text, [a.detail, a.who].filter(Boolean).join(' · '), a.jobId);
    const actionList = (w, list, lead, empty) => listAnswer(lead(list), list.map(a => actionRow(w, a)), empty);
    /* G11: what needs the lead comes from the same list as Idag, in the same order and with the same words. */
    function todayRows(w, me) {
        return D.todayList(w, me).map(r => { const j = r.jobId && w.jobs.find(x => x.id === r.jobId); return { r, j, x: j ? D.nextStep(w, j) : r.main }; });
    }
    const todayItem = ({ r, j, x }, withGroup = true) => item(j ? j.reg : 'Påminnelse', x.text, [withGroup ? D.BUCKETS[r.bucket] : '', x.detail].filter(Boolean).join(' · ').replace(/\.$/, ''), j?.id || '');
    function todayAnswer(w, me) {
        const rows = todayRows(w, me), cars = rows.filter(x => x.j).length, first = rows[0];
        if (!rows.length) return { text: 'Inget väntar på dig just nu.' };
        const lead = `${cars ? upper(count(cars, 'bil behöver', 'bilar behöver')) + ' dig' : 'Inga bilar behöver dig'}. Börja med ${first.j ? first.j.reg + ': ' + first.x.text.replace(/^./, c => c.toLowerCase()) : first.x.text}.`;
        return listAnswer(lead, rows.map(x => todayItem(x)), '');
    }
    /* A list of one kind (parts, insurance, problems) also uses the words from Idag. */
    function concernAnswer(w, me, types, lead, empty, keep = () => true) {
        const rows = D.todayList(w, me).flatMap(r => { const j = r.jobId && w.jobs.find(x => x.id === r.jobId); return [r.main, ...r.rest].filter(c => types.includes(c.type) && keep(c, j)).slice(0, 1).map(c => ({ r, j, x: c })); });
        return listAnswer(lead(rows.length), rows.map(x => todayItem(x, false)), empty);
    }
    const firstKey = (w, list) => { const a = list[0]; const reg = a?.jobId && w.jobs.find(j => j.id === a.jobId)?.reg; return reg || a?.text || ''; };

    const HELP = 'Du kan fråga mig med egna ord, till exempel:\n• Vad ska jag ta tag i först?\n• Hur går det med Volvon? eller ABC 123\n• Vad gör Samir imorgon?\n• Vem är ledig på fredag?\n• Vad är planerat den 18 december?\n• Vilka bilar lämnas ut idag?\n• Vad väntar på delar eller försäkring?\n• Har alla bekräftat sina order?\n• Påminn mig att ringa Johan imorgon\nJag kan också öppna Nytt jobb, Lägg till moment och jobbkortet åt dig. Ändringar sparas först när du bekräftar dem.';
    /* "ringa Jonas" becomes "Ring Jonas", the way a note to yourself is written. */
    const VERBS = ['ring', 'kolla', 'skick', 'fråg', 'frag', 'bok', 'hämt', 'hamt', 'beställ', 'bestall', 'betal', 'mejl', 'mail', 'följ', 'folj', 'kontroller', 'påminn', 'paminn', 'stäm', 'stam', 'byt', 'tvätt', 'tvatt'];
    const EXAMPLES = ['Vad kräver min uppmärksamhet?', 'Har alla bekräftat sina order?', 'Vem är ledig imorgon?', 'Vilka bilar lämnas ut idag?', 'Vad väntar på delar?', 'Vilka jobb ska faktureras?', 'Vad kan du hjälpa till med?'];

    /* The answer to one question. ctx.today lets tests fix the day. */
    function answer(w, question, ctx = {}) {
        const q = String(question || '').trim(), l = norm(q);
        if (!l) return { text: 'Skriv eller säg en fråga.' };
        const today = D.day(), when = parseDate(l, today), people = findPeople(w, l), jobs = findJobs(w, q), job = jobs.length === 1 ? jobs[0] : null;
        const date = when?.date || today, me = ctx.me || D.owner(w)?.id;

        if (/^(hej|hallå|halla|tjena|god morgon|morrn|hejsan)\b/.test(l) && words(l).length <= 3)
            return { text: 'Hej! Vad vill du veta? Fråga med egna ord, till exempel ”Vad ska jag ta tag i först?” eller ”Vad gör Samir imorgon?”.' };
        if (/^(tack|tack sa mycket|tackar|toppen|bra)\b/.test(l) && words(l).length <= 4)
            return { text: 'Varsågod! Säg till om du vill veta något mer.' };
        if (has(l, 'vad kan du', 'hjalp', 'hur funkar', 'hur fungerar', 'vad kan jag fraga', 'kommandon'))
            return { text: HELP };

        /* Reminders keep their date and car, so the dialog opens filled in. */
        /* G13: a question about the reminders lists them; it does not make a new one. */
        if (has(l, 'paminnelse') && (hasWord(l, 'vilka', 'visa', 'lista', 'mina', 'finns', 'nagra') || has(l, 'har jag', 'har vi')) && !/^(paminn|kom ihag|skapa|lagg in|lagg till|ny )/.test(l)) {
            const g = D.reminderGroups(w), open = [...g.late, ...g.today, ...g.later];
            const when = r => `${upper(D.dayText(r.date))}${r.time ? ' ' + r.time : ''}`;
            return listAnswer(`${upper(count(open.length, 'påminnelse', 'påminnelser'))}${g.late.length ? `, ${g.late.length} ${g.late.length === 1 ? 'är försenad' : 'är försenade'}` : ''}.`, open.map(r => { const j = r.jobId && w.jobs.find(x => x.id === r.jobId); return item(when(r), r.text, [name(w, r.assignee), j ? j.reg : ''].filter(Boolean).join(' · '), j?.id || '', true); }), 'Inga påminnelser just nu.', { buttons: [{ label: 'Öppna Påminnelser', act: 'nav', extra: 'reminders' }] });
        }
        /* Reminders keep their date, time and car, so the dialog opens filled in. G12: "kl 9" becomes 09:00, and the customer's name finds the car. */
        if (has(l, 'paminn', 'kom ihag', 'paminnelse', 'glom inte')) {
            const tm = fold(q).match(/\b(?:kl\.?|klockan)\s*(\d{1,2})(?:[:.](\d{2}))?\b/), hh = tm && Number(tm[1]), mm = tm ? Number(tm[2] || 0) : 0;
            const time = tm && hh < 24 && mm < 60 ? clock(hh * 60 + mm) : '';
            const bare = q.replace(/[\s,]*\b(kl\.?|klockan)\s*\d{1,2}([:.]\d{2})?\b/giu, '');
            const raw = bare.replace(/^(snälla |kan du )?(påminn|kom ihåg|skapa en påminnelse|lägg in en påminnelse|glöm inte)( mig)?( om)?( att)?\s*/i, '').replace(/[\s,]+(idag|i dag|imorgon|i morgon|i övermorgon|övermorgon|nästa vecka|(på |nästa )?(mån|tis|ons|tors|fre|lör|sön)dag(en)?|den \d{1,2}(:e|e)?( \p{L}+)?)[.!?]?$/iu, '').trim() || 'Följ upp';
            const text = raw.replace(/^(\p{L}+)a\b/u, (w0, stem) => VERBS.includes(fold(stem)) ? stem : w0).replace(/[.!?]*$/, '.');
            return { text: `Jag kan förbereda en påminnelse${when ? (dayText(date).startsWith('på ') ? ' ' : ' till ') + dayText(date) : ''}${time ? ' kl ' + time : ''}${job ? ' för ' + carLine(job) : ''}. Kontrollera och spara den.`, suggestion: { text: upper(text), date: when ? date : today, time, jobId: job?.id || '' } };
        }

        /* Changes open the usual dialog. Nothing is saved from here. */
        if (has(l, 'nytt jobb', 'ny bil', 'skapa jobb', 'skapa ett jobb', 'lagg upp ett jobb', 'lagg in ett jobb', 'nytt arende', 'ny arbetsorder', 'registrera en bil', 'lagg in en bil'))
            return { text: 'Jag öppnar Nytt jobb åt dig. Fyll i bilen och kunden och spara.', buttons: [{ label: 'Nytt jobb', act: 'new-job' }], run: { act: 'new-job' } };
        if (has(l, 'lagg till moment', 'nytt moment', 'lagg till ett moment', 'lagg till arbete', 'lagg till uppgift', 'ny uppgift', 'lagg in moment', 'lagg in ett moment', 'lagg till en uppgift')) {
            if (!job) return { text: jobs.length > 1 ? `Vilken bil menar du? ${jobs.map(carLine).join(', ')}.` : 'Vilken bil gäller det? Säg registreringsnumret eller bilmärket, till exempel ”Lägg till moment på ABC 123”.', buttons: jobs.slice(0, 3).map(openJob) };
            return { text: `Jag öppnar Lägg till arbetsmoment för ${carLine(job)}.${people.length ? ` Välj ${people[0].name} som ansvarig.` : ''}${when ? ` Sätt dagen till ${dayText(date)}.` : ''}`, buttons: [{ label: 'Lägg till moment', act: 'add-task', id: job.id }, openJob(job)], run: { act: 'add-task', id: job.id, assignee: people[0]?.id, date: when ? date : '' } };
        }
        if (has(l, 'flytta', 'planera om', 'boka om', 'andra tiden', 'andra dagen', 'byt ansvarig', 'byt medarbetare', 'ge det till', 'lagg det pa', 'schemalagg', 'boka in')) {
            if (!job) return { text: 'Vilken bil gäller det? Säg registreringsnumret eller bilmärket.', buttons: [{ label: 'Planera moment', act: 'nav', extra: 'plan' }] };
            const all = job.tasks.filter(t => !D.finished(t)), stems = words(l).filter(x => x.length >= 5).map(x => x.slice(0, 4));
            /* If the question names the work ("lackeringen"), show that task only. */
            const named = all.filter(t => norm(t.name).split(' ').some(x => stems.includes(x.slice(0, 4)))), open = named.length ? named : all;
            return { text: `${carLine(job)}, ${named.length ? 'det moment du nämner' : open.length === 1 ? 'ett öppet moment' : open.length + ' öppna moment'}:\n${open.map(t => '• ' + taskLine(w, job, t)).join('\n')}\n${open.length === 1 ? 'Jag öppnar Planera arbetsmoment' + (people.length || when ? ' med ' + [people[0]?.name, when ? dayText(date) : ''].filter(Boolean).join(' och ') + ' ifyllt' : '') + '. Kontrollera och spara.' : 'Öppna jobbet och tryck på det moment du vill planera om.'}`, buttons: open.length === 1 ? [{ label: 'Planera momentet', act: 'assign', id: job.id, tid: open[0].id }, openJob(job)] : [openJob(job)], run: open.length === 1 ? { act: 'assign', id: job.id, tid: open[0].id, assignee: people[0]?.id, date: when ? date : '' } : null };
        }
        if (job && has(l, 'ring', 'kontakta', 'telefon', 'mejla', 'maila', 'nummer till', 'kontaktuppgift'))
            return { text: `${job.customer} äger ${carLine(job)}. Kontakt: ${job.contact}.`, buttons: [openJob(job)] };

        /* G17: "markera Mazdan som betald" opens Markera betald for the car that is not paid. */
        if (job && has(l, 'markera', 'satt', 'registrera', 'har betalat', 'betalade') && has(l, 'betal') && (D.unpaid(job) || D.needsInvoice(job)))
            return { text: `Jag öppnar Markera betald för ${carLine(job)}. Välj hur ${D.addressee(job.customer)} betalade och spara.`, buttons: [{ label: 'Markera betald', act: 'paid', id: job.id }, openJob(job)], run: { act: 'paid', id: job.id } };
        /* One car. */
        if (job && !people.length) return jobAnswer(w, job);
        if (jobs.length > 1 && !people.length && !when) return { text: `Jag hittade flera bilar: ${jobs.map(carLine).join(', ')}. Vilken menar du?`, buttons: jobs.slice(0, 3).map(openJob) };

        /* G14: what has been paid. "This week" is Monday until today; without a period, the last 7 days. */
        if (!job && has(l, 'fatt betalt', 'betalt for', 'betalningar', 'inbetal', 'har betalat', 'betalda', 'blivit betal', 'kommit in') && !has(l, 'inte', 'obetal', 'ej betal')) {
            const week = !!when?.week || has(l, 'veckan'), monday = addDays(today, -((weekday(today) + 6) % 7));
            const from = week ? monday : when && !when.now ? date : addDays(today, -6), to = week ? today : when && !when.now ? date : today;
            const list = w.jobs.filter(j => j.paid && j.paid.date >= from && j.paid.date <= to).sort((a, b) => b.paid.date.localeCompare(a.paid.date));
            const span = week ? 'den här veckan' : when && !when.now ? dayText(date) : 'de senaste 7 dagarna', open = w.jobs.filter(D.unpaid).length;
            const note = open ? `${upper(count(open, 'faktura', 'fakturor'))} är fortfarande inte betald${open === 1 ? '' : 'a'}.` : 'Alla skickade fakturor är betalda.';
            return { ...listAnswer(`${upper(count(list.length, 'jobb', 'jobb'))} är betal${list.length === 1 ? 't' : 'da'} ${span}.`, list.map(j => item(j.reg, j.car, `${D.paidText(j)} · ${j.customer}`, j.id)), `Inget är markerat som betalt ${span}. ${note}`), note: list.length ? note : undefined, buttons: open ? [{ label: 'Vilka har inte betalat?', act: 'ask', extra: 'Vilka har inte betalat?' }] : undefined };
        }
        /* Time and people. */
        if (has(l, 'ledig', 'ledigt', 'tid over', 'luft', 'kapacitet', 'vem kan ta', 'vem hinner', 'hinner', 'utrymme'))
            return freeOn(w, date, people);
        if (people.length) {
            if (when?.week) {
                const days = []; for (let d = when.date; d <= when.to; d = addDays(d, 1)) days.push(d);
                const items = days.flatMap(d => (D.planDay(w, d).rows.find(r => r.member.id === people[0].id)?.blocks || []).map(b => item(`${shortDay(d).split(' ')[0]} ${span(b.start, b.end)}`, `${b.task.name}, ${b.job.reg}`, `${b.job.car} · ${b.status.label}`, b.job.id, true)));
                return listAnswer(`${people[0].name} ${when.date === today ? 'i veckan' : 'nästa vecka'}: ${count(items.length, 'moment', 'moment')}.`, items, `${people[0].name} har inget planerat ${when.date === today ? 'i veckan' : 'nästa vecka'}.`);
            }
            return personDay(w, people[0], date);
        }
        if (when && !when.now && !has(l, 'lamnas', 'utlamn', 'hamta', 'leverera', 'faktur'))
            return dayPlan(w, date);
        if (has(l, 'planerat', 'planering', 'schema', 'vem gor vad', 'vem jobbar med vad', 'arbetsfordelning'))
            return dayPlan(w, date);

        /* The workshop's lists. */
        if (has(l, 'kund') && has(l, 'skriv', 'fraga', 'meddel', 'svar', 'sms')) {
            const list = w.jobs.filter(D.unanswered);
            return listAnswer(`${count(list.length, 'kund väntar', 'kunder väntar')} på svar.`, list.map(j => item(j.reg, `${D.addressee(j.customer)} väntar på svar`, `”${D.preview(D.messages(j).at(-1).text, 70)}”`, j.id)), 'Ingen kund väntar på svar.');
        }
        if (has(l, 'bekraft', 'order', 'meddelande', 'svarat', 'notis', 'kvitter')) {
            const list = D.noticeActions(w);
            return actionList(w, list, l => `Inte alla har bekräftat ännu. ${count(l.length, 'sak väntar', 'saker väntar')} på dig.`, 'Alla har bekräftat sina order, och inga meddelanden väntar på dig.');
        }
        if (has(l, 'obetal', 'betalning', 'betald', 'betalat', 'fatt betalt', 'inte betalt')) {
            const list = w.jobs.filter(D.unpaid).sort((a, b) => a.invoice.date.localeCompare(b.invoice.date));
            return listAnswer(`${count(list.length, 'faktura', 'fakturor')} är inte betald${list.length === 1 ? '' : 'a'}.`, list.map(j => item(j.reg, j.car, `Fakturerad ${shortDay(j.invoice.date)} · ${j.customer}`, j.id)), 'Alla skickade fakturor är betalda.');
        }
        if (has(l, 'faktur', 'skicka rakning', 'ta betalt')) {
            const list = w.jobs.filter(D.needsInvoice);
            return listAnswer(`${count(list.length, 'jobb ska', 'jobb ska')} faktureras.`, list.map(j => item(j.reg, j.car, `Lämnades ut ${shortDay(j.delivered || j.due)} · ${j.customer}`, j.id)), 'Inga jobb väntar på faktura.');
        }
        if (has(l, 'lamnas', 'utlamn', 'leverans', 'leverer', 'hamta', 'hamtas', 'klar for', 'blir klar', 'ska ut')) {
            const from = date, to = when?.to || date, list = w.jobs.filter(j => !D.closed(j) && j.due >= from && j.due <= to).sort((a, b) => a.due.localeCompare(b.due));
            const span = when?.week ? 'den här perioden' : dayText(date);
            return listAnswer(`${upper(count(list.length, 'bil lämnas', 'bilar lämnas'))} ut ${span}.`, list.map(j => { const st = D.displayStatus(w, j); return item(j.reg, j.car, [when?.week ? shortDay(j.due) : '', st.label, st.reason].filter(Boolean).join(' · '), j.id); }), `Inga bilar ska lämnas ut ${span}.`);
        }
        if (has(l, 'forsakring', 'besked', 'skadearende', 'handlaggare')) {
            if (!w.modules.includes('insurance')) return { text: 'Försäkringshantering är inte påslagen på den här arbetsplatsen.' };
            return concernAnswer(w, me, ['answer', 'insurance', 'stopped'], n => `${upper(count(n, 'bil väntar', 'bilar väntar'))} på försäkringen.`, 'Inget väntar på försäkringen just nu.', (c, j) => !!j?.case && fold(c.text + ' ' + c.detail).includes(fold(j.case.company)));
        }
        if (has(l, 'forsen', 'sen ', 'sent', 'efter i', 'missat', 'forfall', 'borde vara klar')) {
            const rows = todayRows(w, me).filter(x => x.r.date && x.r.date < today);
            return listAnswer(`${upper(count(rows.length, 'sak är försenad', 'saker är försenade'))}. Först är ${rows[0]?.j?.reg || rows[0]?.x.text}.`, rows.map(x => todayItem(x)), 'Inget är försenat.');
        }
        if (has(l, 'reservdel', 'delar', 'del ', 'bestall', 'leverantor', 'kommit')) {
            return concernAnswer(w, me, ['part'], n => `${upper(count(n, 'bil väntar', 'bilar väntar'))} på delar.`, 'Inget väntar på delar.');
        }
        if (has(l, 'stopp', 'paus', 'problem', 'hinder', 'fast', 'strul', 'skada')) {
            return concernAnswer(w, me, ['stopped', 'problem', 'supplement'], n => `${upper(count(n, 'bil har', 'bilar har'))} ett hinder.`, 'Inget är stoppat just nu.');
        }
        if (has(l, 'vantar', 'vanta')) {
            const list = w.jobs.filter(j => !D.closed(j) && D.displayStatus(w, j).code === 'waiting');
            return listAnswer(`${upper(count(list.length, 'jobb väntar', 'jobb väntar'))}.`, list.map(j => item(j.reg, j.car, D.displayStatus(w, j).reason, j.id)), 'Inget jobb väntar just nu.');
        }
        if (has(l, 'kan startas', 'kan borja', 'redo', 'klart att borja', 'kan sattas igang')) {
            const list = w.jobs.filter(j => !D.closed(j)).flatMap(j => j.tasks.filter(t => !D.finished(t) && D.displayStatus(w, j, t).code === 'ready').map(t => ({ j, t })));
            return listAnswer(`${upper(count(list.length, 'moment kan', 'moment kan'))} startas.`, list.map(({ j, t }) => item(j.reg, t.name, `${j.car} · ${t.assignee ? name(w, t.assignee) : 'ingen ansvarig'}`, j.id)), 'Inget moment kan startas just nu.');
        }
        if (has(l, 'pagar', 'jobbar', 'gor just nu', 'i verkstaden', 'vem gor', 'vad gor alla', 'hander nu')) {
            const list = D.workshopNow(w);
            return listAnswer('Så här ser det ut i verkstaden just nu.', list.map(x => item(x.member.name, x.task ? `${x.task.name}, ${x.job.reg}` : 'Inget planerat', x.task ? `${x.job.car} · ${x.status.label}` : '', x.job?.id, true)), 'Ingen har något planerat just nu.');
        }
        if (has(l, 'utkast', 'inte klar arbetsorder', 'arbetsorder', 'ofardig')) {
            const list = w.jobs.filter(j => j.stage === 'draft');
            return listAnswer(`${upper(count(list.length, 'jobb är', 'jobb är'))} inte färdiga.`.replace('1 jobb är inte färdiga', '1 jobb är inte färdigt'), list.map(j => item(j.reg, j.car, 'Jobbet är inte färdigt', j.id)), 'Inga utkast.');
        }
        if (has(l, 'hur manga', 'antal', 'statistik', 'siffror', 'sammanfatt', 'oversikt', 'hur ser det ut', 'hur gar det')) {
            const m = D.metrics(w);
            return { text: `${m.active} aktiva jobb. ${m.today} ${m.today === 1 ? 'bil lämnas' : 'bilar lämnas'} ut idag. ${m.urgent} saker kräver dig${w.modules.includes('insurance') ? `, ${m.insurance} väntar på försäkringen` : ''} och ${m.invoice} ${m.invoice === 1 ? 'jobb ska' : 'jobb ska'} faktureras.` };
        }
        if (has(l, 'uppmarksam', 'nasta', 'laget', 'idag', 'prioriter', 'viktig', 'forst', 'borja med', 'fokus', 'gora', 'ta tag')) {
            return todayAnswer(w, me);
        }
        return { text: `Det förstod jag inte riktigt. ${HELP}`, unknown: true };
    }

    /* G15: at most four suggestions, picked from what is going on. */
    function suggestions(w, me = D.owner(w)?.id) {
        const out = ['Vad ska jag göra först?'], g = D.reminderGroups(w);
        if (w.jobs.some(D.unpaid)) out.push('Vilka har inte betalat?');
        if (w.jobs.some(D.needsInvoice)) out.push('Vilka jobb ska faktureras?');
        if (g.late.length + g.today.length) out.push('Vilka påminnelser har jag?');
        if (w.jobs.some(j => !D.closed(j) && j.parts.some(p => p.status !== 'received'))) out.push('Vad väntar på delar?');
        out.push('Vilka bilar lämnas ut idag?', 'Vem är ledig imorgon?');
        return [...out.slice(0, 3), 'Påminn mig att följa upp kunden'];
    }
    const api = { suggestions, answer, parseDate, findPeople, findJobs, EXAMPLES, HELP };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.TarTekAssistant = api;
})(globalThis);
