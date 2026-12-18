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
            return { j, score };
        }).filter(x => x.score > 0);
        const open = scored.filter(x => !D.closed(x.j));
        const pool = (open.length ? open : scored).sort((a, b) => b.score - a.score);
        return pool.filter(x => x.score === pool[0]?.score).map(x => x.j);
    }

    const carLine = j => `${j.car} ${j.reg}`;
    const taskLine = (w, j, t) => { const s = D.displayStatus(w, j, t); return `${t.name}: ${t.assignee ? name(w, t.assignee) : 'ingen ansvarig'}, ${dayText(t.date)} ${t.time} · ${s.label}${s.reason ? ' – ' + s.reason : ''}`; };
    const openJob = j => ({ label: `Öppna ${j.reg}`, act: 'open-job', id: j.id });
    const listOr = (rows, empty) => rows.length ? rows.join('\n') : empty;

    function jobAnswer(w, j) {
        const s = D.displayStatus(w, j), open = j.tasks.filter(t => !D.finished(t)), done = j.tasks.length - open.length;
        const lines = [`${carLine(j)}, ${j.customer}. ${s.label}${s.reason ? ': ' + s.reason : '.'}`];
        if (!D.closed(j)) lines.push(`Lämnas ut ${dayText(j.due)}. ${done} av ${j.tasks.length} moment klara.`);
        else lines.push(j.stage === 'delivered' ? 'Bilen är utlämnad och ska faktureras.' : 'Jobbet är avslutat.');
        for (const t of open) lines.push('• ' + taskLine(w, j, t));
        return { text: lines.join('\n'), buttons: [openJob(j)] };
    }

    /* What one person has on a day, with how much time is left of a normal day. */
    function personDay(w, m, date) {
        const row = D.planDay(w, date).rows.find(r => r.member.id === m.id), blocks = row?.blocks || [];
        const used = blocks.reduce((s, b) => s + (b.end - b.start), 0);
        const lines = blocks.map(b => `• ${clock(b.start)}–${clock(b.end)} ${b.task.name}, ${carLine(b.job)} · ${b.status.label}`);
        const head = blocks.length ? `${m.name} ${dayText(date)}: ${blocks.length} moment, ${hours(used)} planerat.` : `${m.name} har inget planerat ${dayText(date)}.`;
        return { text: [head, ...lines].join('\n'), used, buttons: blocks.length ? [...new Map(blocks.map(b => [b.job.id, openJob(b.job)])).values()].slice(0, 3) : [] };
    }

    function freeOn(w, date, people) {
        const rows = (people.length ? people : w.members).map(m => ({ m, used: personDay(w, m, date).used })).sort((a, b) => a.used - b.used);
        const lines = rows.map(({ m, used }) => `• ${m.name}: ${used ? hours(used) + ' planerat' : 'inget planerat'}${used < DAY_MINUTES ? `, ungefär ${hours(DAY_MINUTES - used)} ledigt` : ', fullt'}`);
        return { text: [`Så ser ${dayText(date)} ut (räknat på en arbetsdag om 8 timmar):`, ...lines].join('\n') };
    }

    function dayPlan(w, date) {
        const plan = D.planDay(w, date), rows = plan.rows.filter(r => r.blocks.length);
        if (!rows.length) return { text: `Inget är planerat ${dayText(date)}.`, buttons: [{ label: 'Öppna planeringen', act: 'assistant-plan', extra: date }] };
        const lines = rows.map(r => `• ${r.member.name}: ${r.blocks.map(b => `${clock(b.start)} ${b.task.name} (${b.job.reg})`).join(', ')}`);
        return { text: [`Planerat ${dayText(date)}:`, ...lines].join('\n'), buttons: [{ label: 'Öppna planeringen', act: 'assistant-plan', extra: date }], planDate: date };
    }

    const actionLine = (w, a) => `• ${a.jobId ? (w.jobs.find(j => j.id === a.jobId)?.reg || '') + ' · ' : ''}${a.text}${a.detail ? ' · ' + a.detail : ''}${a.who ? ' · ' + a.who : ''}`;
    const actionButtons = (w, list) => [...new Map(list.filter(a => a.jobId).map(a => [a.jobId, openJob(w.jobs.find(j => j.id === a.jobId))])).values()].slice(0, 3);

    const HELP = 'Du kan fråga mig med egna ord, till exempel:\n• Vad ska jag ta tag i först?\n• Hur går det med Volvon? eller ABC 123\n• Vad gör Samir imorgon?\n• Vem är ledig på fredag?\n• Vad är planerat den 18 december?\n• Vilka bilar lämnas ut idag?\n• Vad väntar på delar eller försäkring?\n• Har alla bekräftat sina order?\n• Påminn mig att ringa Johan imorgon\nJag kan också öppna Nytt jobb, Lägg till moment och jobbkortet åt dig. Ändringar sparas först när du bekräftar dem.';
    const EXAMPLES = ['Vad kräver min uppmärksamhet?', 'Har alla bekräftat sina order?', 'Vem är ledig imorgon?', 'Vilka bilar lämnas ut idag?', 'Vad väntar på delar?', 'Vilka jobb ska faktureras?', 'Vad kan du hjälpa till med?'];

    /* The answer to one question. ctx.today lets tests fix the day. */
    function answer(w, question) {
        const q = String(question || '').trim(), l = norm(q);
        if (!l) return { text: 'Skriv eller säg en fråga.' };
        const today = D.day(), when = parseDate(l, today), people = findPeople(w, l), jobs = findJobs(w, q), job = jobs.length === 1 ? jobs[0] : null;
        const date = when?.date || today;

        if (/^(hej|hallå|halla|tjena|god morgon|morrn|hejsan)\b/.test(l) && words(l).length <= 3)
            return { text: 'Hej! Vad vill du veta? Fråga med egna ord, till exempel ”Vad ska jag ta tag i först?” eller ”Vad gör Samir imorgon?”.' };
        if (/^(tack|tack sa mycket|tackar|toppen|bra)\b/.test(l) && words(l).length <= 4)
            return { text: 'Varsågod! Säg till om du vill veta något mer.' };
        if (has(l, 'vad kan du', 'hjalp', 'hur funkar', 'hur fungerar', 'vad kan jag fraga', 'kommandon'))
            return { text: HELP };

        /* Reminders keep their date and car, so the dialog opens filled in. */
        if (has(l, 'paminn', 'kom ihag', 'paminnelse', 'glom inte')) {
            const text = q.replace(/^(snälla |kan du )?(påminn|kom ihåg|skapa en påminnelse|lägg in en påminnelse|glöm inte)( mig)?( om)?( att)?\s*/i, '').replace(/[\s,]+(idag|i dag|imorgon|i morgon|i övermorgon|övermorgon|nästa vecka|(på |nästa )?(mån|tis|ons|tors|fre|lör|sön)dag(en)?|den \d{1,2}(:e|e)?( \p{L}+)?)[.!?]?$/iu, '').trim() || 'Följ upp';
            return { text: `Jag kan förbereda en påminnelse${when ? (dayText(date).startsWith('på ') ? ' ' : ' till ') + dayText(date) : ''}${job ? ' för ' + carLine(job) : ''}. Kontrollera och spara den.`, suggestion: { text: upper(text), date: when ? date : today, jobId: job?.id || '' } };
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

        /* One car. */
        if (job && !people.length) return jobAnswer(w, job);
        if (jobs.length > 1 && !people.length && !when) return { text: `Jag hittade flera bilar: ${jobs.map(carLine).join(', ')}. Vilken menar du?`, buttons: jobs.slice(0, 3).map(openJob) };

        /* Time and people. */
        if (has(l, 'ledig', 'ledigt', 'tid over', 'luft', 'kapacitet', 'vem kan ta', 'vem hinner', 'hinner', 'utrymme'))
            return freeOn(w, date, people);
        if (people.length) {
            if (when?.week) {
                const days = []; for (let d = when.date; d <= when.to; d = addDays(d, 1)) days.push(d);
                return { text: days.map(d => personDay(w, people[0], d).text).join('\n') };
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
            return { text: listOr(list.map(j => `• ${carLine(j)} · ${D.addressee(j.customer)} väntar på svar: ”${D.preview(D.messages(j).at(-1).text, 70)}”`), 'Ingen kund väntar på svar.'), buttons: list.slice(0, 3).map(openJob) };
        }
        if (has(l, 'bekraft', 'order', 'meddelande', 'svarat', 'notis', 'kvitter')) {
            const list = D.noticeActions(w);
            return { text: listOr(list.map(a => actionLine(w, a)), 'Alla har bekräftat sina order, och inga meddelanden väntar på dig.'), buttons: actionButtons(w, list) };
        }
        if (has(l, 'faktur', 'betalt', 'skicka rakning', 'ta betalt')) {
            const list = w.jobs.filter(j => j.stage === 'delivered');
            return { text: listOr(list.map(j => `• ${carLine(j)} · lämnades ut ${dayText(j.delivered || j.due)}.`), 'Inga jobb väntar på faktura.'), buttons: list.slice(0, 3).map(openJob) };
        }
        if (has(l, 'lamnas', 'utlamn', 'leverans', 'leverer', 'hamta', 'hamtas', 'klar for', 'blir klar', 'ska ut')) {
            const from = date, to = when?.to || date, list = w.jobs.filter(j => !D.closed(j) && j.due >= from && j.due <= to).sort((a, b) => a.due.localeCompare(b.due));
            const span = when?.week ? 'den här perioden' : dayText(date);
            return { text: listOr(list.map(j => `• ${carLine(j)}${when?.week ? ' · ' + dayText(j.due) : ''} · ${D.displayStatus(w, j).label}`), `Inga bilar ska lämnas ut ${span}.`), buttons: list.slice(0, 3).map(openJob) };
        }
        if (has(l, 'forsakring', 'besked', 'skadearende', 'handlaggare')) {
            if (!w.modules.includes('insurance')) return { text: 'Försäkringshantering är inte påslagen på den här arbetsplatsen.' };
            const list = D.actions(w).filter(a => a.type === 'insurance');
            return { text: listOr(list.map(a => actionLine(w, a)), 'Inget väntar på försäkringen just nu.'), buttons: actionButtons(w, list) };
        }
        if (has(l, 'forsen', 'sen ', 'sent', 'efter i', 'missat', 'forfall', 'borde vara klar')) {
            const list = D.actions(w).filter(a => a.date < today);
            return { text: listOr(list.map(a => actionLine(w, a)), 'Inget är försenat.'), buttons: actionButtons(w, list) };
        }
        if (has(l, 'reservdel', 'delar', 'del ', 'bestall', 'leverantor', 'kommit')) {
            const list = D.actions(w).filter(a => a.type === 'part');
            return { text: listOr(list.map(a => actionLine(w, a)), 'Inget väntar på delar.'), buttons: actionButtons(w, list) };
        }
        if (has(l, 'stopp', 'paus', 'problem', 'hinder', 'fast', 'strul', 'skada')) {
            const list = D.actions(w).filter(a => a.type === 'problem' || a.type === 'approval');
            return { text: listOr(list.map(a => actionLine(w, a)), 'Inget är stoppat just nu.'), buttons: actionButtons(w, list) };
        }
        if (has(l, 'vantar', 'vanta')) {
            const list = w.jobs.filter(j => !D.closed(j) && D.displayStatus(w, j).code === 'waiting');
            return { text: listOr(list.map(j => `• ${carLine(j)} · ${D.displayStatus(w, j).reason}`), 'Inget jobb väntar just nu.'), buttons: list.slice(0, 3).map(openJob) };
        }
        if (has(l, 'kan startas', 'kan borja', 'redo', 'klart att borja', 'kan sattas igang')) {
            const list = w.jobs.filter(j => !D.closed(j)).flatMap(j => j.tasks.filter(t => !D.finished(t) && D.displayStatus(w, j, t).code === 'ready').map(t => ({ j, t })));
            return { text: listOr(list.map(({ j, t }) => `• ${carLine(j)} · ${t.name} · ${t.assignee ? name(w, t.assignee) : 'ingen ansvarig'}`), 'Inget moment kan startas just nu.'), buttons: [...new Map(list.map(x => [x.j.id, openJob(x.j)])).values()].slice(0, 3) };
        }
        if (has(l, 'pagar', 'jobbar', 'gor just nu', 'i verkstaden', 'vem gor', 'vad gor alla', 'hander nu')) {
            const list = D.workshopNow(w);
            return { text: listOr(list.map(x => `• ${x.member.name}: ${x.task ? x.task.name + ', ' + carLine(x.job) + ' · ' + x.status.label : 'inget planerat'}`), 'Ingen har något planerat just nu.') };
        }
        if (has(l, 'utkast', 'inte klar arbetsorder', 'arbetsorder', 'ofardig')) {
            const list = w.jobs.filter(j => j.stage === 'draft');
            return { text: listOr(list.map(j => `• ${carLine(j)} · arbetsordern är inte färdig`), 'Inga utkast.'), buttons: list.slice(0, 3).map(openJob) };
        }
        if (has(l, 'hur manga', 'antal', 'statistik', 'siffror', 'sammanfatt', 'oversikt', 'hur ser det ut', 'hur gar det')) {
            const m = D.metrics(w);
            return { text: `${m.active} aktiva jobb. ${m.today} ${m.today === 1 ? 'bil lämnas' : 'bilar lämnas'} ut idag. ${m.urgent} saker kräver dig${w.modules.includes('insurance') ? `, ${m.insurance} väntar på försäkringen` : ''} och ${m.invoice} ${m.invoice === 1 ? 'jobb ska' : 'jobb ska'} faktureras.` };
        }
        if (has(l, 'uppmarksam', 'nasta', 'laget', 'idag', 'prioriter', 'viktig', 'forst', 'borja med', 'fokus', 'gora', 'ta tag')) {
            const list = D.actions(w).slice(0, 5);
            return { text: listOr(list.map(a => actionLine(w, a)), 'Inget kräver dig just nu.'), buttons: actionButtons(w, list) };
        }
        return { text: `Det förstod jag inte riktigt. ${HELP}`, unknown: true };
    }

    const api = { answer, parseDate, findPeople, findJobs, EXAMPLES, HELP };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.TarTekAssistant = api;
})(globalThis);
