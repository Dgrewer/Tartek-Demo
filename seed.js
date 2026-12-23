/* All pilot-specific sample data lives here. */
(function (root) {
    const D = root.TarTekDomain || (typeof require === 'function' ? require('./domain.js') : null);
    function seed() {
        const w = D.createWorkspace('Sydkustens bilskadeverkstad', 'Tarek', ['mechanic', 'body', 'paint', 'insurance']);
        w.settings.payDays = 14; /* The demo workshop gives 14 days, so the payment question is seen. New workspaces get 30. */
        w.id = 'demo-bodyshop';
        w.members = [{ id: 'owner-a', name: 'Tarek', role: 'admin', owner: true }, { id: 'a-ahmed', name: 'Ahmed', role: 'employee' }, { id: 'a-samir', name: 'Samir', role: 'employee' }, { id: 'a-lina', name: 'Lina', role: 'employee' }, { id: 'a-omar', name: 'Omar', role: 'employee' }];
        w.contact = 'Exempelverkstad · Lund';
        w.resources = [{ id: 'r-body', name: 'Riktbänk 1', area: 'body' }, { id: 'r-paint', name: 'Lackbox 1', area: 'paint' }, { id: 'r-lift', name: 'Lyft 1', area: 'mechanic' }];
        const a = { id: 'owner-a', role: 'admin' };
        const colors = {
            'ABC 123': 'gray', 'DEF 456': 'black', 'GHI 789': 'silver', 'JKL 321': 'red',
            'MNO 654': 'white', 'PQR 987': 'green', 'STU 111': 'blue', 'VWX 222': 'blue',
            'YZA 333': 'red', 'KLM 777': 'white', 'EFG 555': 'white', 'HIJ 666': 'gray', 'BCD 444': 'red',
        };
        /* A local time a number of days from today, as stored for messages. */
        const at = (days, h, m) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); };
        function order(id, reg, car, customer, description, due, stage = 'arrived', ins = null) { const j = D.createJob(w, a, { reg, car, carColor: colors[reg], customer, description, due: D.day(due) }); j.id = id; j.stage = stage; j.created = D.day(-4); j.contact = 'Demokontakt – inga riktiga uppgifter'; j.followup = D.day(0); j.share = { token: 'demo-' + id, sent: at(-4, 9, 30) }; j.messages = []; j.case = ins ? { company: ins, handler: 'Handläggare (demo)', contact: 'Kontakt enligt skadeärende', number: 'DEMO-' + id.toUpperCase(), date: D.day(-4), lastContact: D.day(-3), followup: D.day(-1), status: 'Inskickat – inväntar besked', requested: 28000, granted: 0, deductible: 3000, calc: 'Kalkyl v1', notes: '' } : null; return j; }
        function task(j, id, name, area, assignee, opts = {}) { const t = D.makeTask(w, { name, area, assignee, payer: opts.payer || (j.case ? 'insurance' : 'private'), kind: opts.kind, resource: opts.resource || '', date: D.day(opts.offset || 0), time: opts.time || '08:00', minutes: opts.minutes || 120, deps: opts.deps || [] }); t.id = id; t.status = opts.status || 'waiting'; t.problem = opts.problem || ''; if (t.status === 'running')
            t.started = D.now(); for (const k of opts.approved || []) {
            t.approvals[k] = { version: 1, decision: 'yes', date: D.day(-3), source: k === 'order' ? 'Beställaren' : j.case?.company || 'Beställaren', ref: 'Fiktivt underlag ' + id, terms: k === 'payment' ? 'Avtalad prisgrund för momentet (demo)' : '', actor: a.id, registered: D.now() };
        } j.tasks.push(t); return t; }
        const all = ['action', 'payment', 'order'], priv = ['payment', 'order'];
        let j = order('volvo', 'ABC 123', 'Volvo XC60', 'Anna Berg', 'Kollisionsskada vänster fram. Riktning, lackering och återmontering.', 1, 'arrived', 'Trygg-Hansa');
        j.case.followup = D.day(-2);
        j.case.requested = 32400;
        j.case.granted = 0;
        task(j, 'v-prep', 'Skadebedömning & foto', 'body', 'a-lina', { payer: 'private', kind: 'prep', approved: priv, status: 'done' });
        task(j, 'v-body', 'Rikta vänster framskärm', 'body', 'a-ahmed', { approved: ['action', 'order'], resource: 'r-body', minutes: 180 });
        task(j, 'v-paint', 'Lackera framskärm', 'paint', 'a-samir', { approved: ['action', 'order'], resource: 'r-paint', deps: ['v-body'], offset: 1, time: '10:00', minutes: 120 });
        task(j, 'v-reassemble', 'Återmontering', 'mechanic', 'a-omar', { approved: ['action', 'order'], deps: ['v-paint'], offset: 1, time: '13:00', minutes: 90 });
        j = order('bmw', 'DEF 456', 'BMW 320d', 'Johan Holm', 'Bakre stötfångare. Delgodkänd skada.', 2, 'arrived', 'Länsförsäkringar');
        j.case.followup = D.day(1);
        j.case.granted = 12600;
        task(j, 'b-body', 'Byt stötfångare', 'body', 'a-ahmed', { approved: all, resource: 'r-body', time: '13:00', minutes: 90 });
        task(j, 'b-paint', 'Lackera stötfångare', 'paint', 'a-samir', { approved: ['action', 'payment'], resource: 'r-paint', deps: ['b-body'], offset: 1 });
        j.messages.push({ id: 'msg-bmw-1', from: 'customer', text: 'Hej! Behöver jag betala självrisken när jag hämtar bilen?', at: at(-1, 18, 12) }, { id: 'msg-bmw-2', from: 'workshop', text: 'Hej Johan! Ja, självrisken betalar du när du hämtar bilen. Vi hör av oss när den är klar.', at: at(-1, 18, 40), by: 'owner-a', notified: at(-1, 18, 41) });
        j = order('audi', 'GHI 789', 'Audi A4', 'Mikael Lind', 'Parkeringsskada. Reservdel saknas.', 0, 'arrived', 'Folksam');
        j.case.followup = D.day(2);
        j.case.granted = 18000;
        task(j, 'au-part', 'Montera ny stötfångare', 'mechanic', 'a-omar', { approved: all, resource: 'r-lift', time: '10:00' });
        j.parts.push({ id: 'part-a', name: 'Stötfångare bak', status: 'ordered', taskId: 'au-part' });
        j.followup = D.day(-1);
        j = order('kia', 'JKL 321', 'Kia Ceed', 'Emma Lund', 'Lackskada höger bakdörr.', 0);
        task(j, 'k-paint', 'Lackera höger bakdörr', 'paint', 'a-samir', { approved: priv, resource: 'r-paint', status: 'running', time: '08:00' });
        j.price = { form: 'fixed', base: 8200, forecast: 8200, percent: 0, cap: 0, terms: 'Fast pris (demo)' };
        j.messages.push({ id: 'msg-kia-1', from: 'customer', text: 'Hej! Blir bilen klar idag? Jag kan hämta efter 16.', at: new Date(Date.now() - 50 * 60000).toISOString() });
        j = order('toyota', 'MNO 654', 'Toyota Corolla', 'Oskar Nilsson', 'Service och bromskontroll.', 0);
        task(j, 't-mech', 'Service och bromskontroll', 'mechanic', 'a-omar', { approved: priv, status: 'done', resource: 'r-lift' });
        j.qc = true;
        j.labor = 2400;
        j.material = 1600;
        j.price.base = 4000;
        j.price.forecast = 4000;
        j = order('skoda', 'PQR 987', 'Škoda Octavia', 'Sara Ek', 'Mindre plåtskada, klar för fakturering.', -2, 'delivered');
        task(j, 's-body', 'Plåtarbete', 'body', 'a-ahmed', { approved: priv, status: 'done' });
        j.qc = true;
        j.delivered = D.day(-2);
        j.labor = 5700;
        j.material = 1800;
        /* Invoiced over two weeks ago and not paid: shows "Fråga om betalningen" on Idag. */
        j = order('mazda3', 'KLM 777', 'Mazda 3', 'Jonas Lind', 'Repa i stötfångaren. Lackerad.', -19, 'invoiced');
        task(j, 'mz-paint', 'Lackera stötfångare', 'paint', 'a-samir', { approved: priv, status: 'done', offset: -20 });
        j.created = D.day(-22);
        j.originalDue = j.due;
        j.followup = j.due;
        j.qc = true;
        j.delivered = D.day(-19);
        j.labor = 2400;
        j.material = 700;
        j.invoice = { ref: 'Faktura 1187 (demo)', date: D.day(-18) };
        j = order('vw', 'STU 111', 'Volkswagen Golf', 'Elin Svensson', 'Godkänd reparation; dold tilläggsskada upptäckt.', 3, 'arrived', 'If');
        j.case.granted = 18200;
        j.case.followup = D.day(1);
        task(j, 'vw-body', 'Rikta bakskärm', 'body', 'a-ahmed', { approved: all, status: 'done' });
        task(j, 'vw-paint', 'Lackera bakskärm', 'paint', 'a-samir', { approved: all, resource: 'r-paint', offset: 1, time: '14:00' });
        task(j, 'vw-extra', 'Tillägg: inre plåtskada', 'body', 'a-lina', { approved: [], offset: 2 });
        j = order('ford', 'VWX 222', 'Ford Focus', 'David Håkansson', 'Ändrat besked från försäkringsbolaget.', 3, 'arrived', 'Trygg-Hansa');
        j.case.status = 'Återtaget besked';
        j.case.followup = D.day(1);
        let t = task(j, 'f-body', 'Rikta bakre sidopanel', 'body', 'a-lina', { approved: all, status: 'paused', problem: 'Besked återtaget – bedöm säker återstart.' });
        t.approvals.payment.decision = 'withdrawn';
        j = order('seat', 'YZA 333', 'SEAT Leon', 'Nina Olsson', 'Privatjobb med tillägg och prisrisk.', 2);
        task(j, 'se-service', 'Felsökning', 'mechanic', 'a-omar', { approved: priv, status: 'done' });
        task(j, 'se-extra', 'Tillägg: byt bromsok', 'mechanic', 'a-omar', { approved: [], offset: 1, time: '10:00' });
        j.price = { form: 'approx', base: 10000, forecast: 11400, percent: 15, cap: 2000, terms: 'Fiktivt ungefärligt pris' };
        j = order('mazda', 'BCD 444', 'Mazda CX-5', 'Robin Persson', 'Utredd som inlösen. Ingen reparation.', -1, 'closed', 'Folksam');
        task(j, 'm-body', 'Riktning', 'body', 'a-ahmed', { status: 'cancelled' });
        j.case.status = 'Inlösen – avslutat';
        j = order('hyundai', 'EFG 555', 'Hyundai i30', 'Louise Andersson', 'Ny förfrågan, behöver kompletteras.', 4, 'draft');
        j.share.sent = '';
        j = order('peugeot', 'HIJ 666', 'Peugeot 308', 'Alex Nyström', 'Mindre lackskada.', 1);
        j.share.sent = '';
        task(j, 'p-paint', 'Förbered och lackera', 'paint', 'a-samir', { approved: priv, offset: 1, time: '14:00' });
        j.price.base = 6800;
        j.price.forecast = 6800;
        /* Anna Berg had her Volvo in last spring. It shows under Tidigare besök on today's job. */
        j = order('volvo-old', 'ABC 123', 'Volvo XC60', 'Anna Berg', 'Repa på bakluckan. Slipning och lackering.', -236, 'invoiced');
        task(j, 'vo-paint', 'Lackera bakluckan', 'paint', 'a-samir', { approved: priv, status: 'done', offset: -238 });
        j.created = D.day(-240);
        j.originalDue = j.due;
        j.followup = j.due;
        j.delivered = D.day(-236);
        j.qc = true;
        j.labor = 3900;
        j.material = 1100;
        j.invoice = { ref: 'Faktura 1043 (demo)', date: D.day(-235) };
        j.paid = { date: D.day(-220), how: 'invoice' };
        j.share.sent = at(-240, 10, 5);
        j.history[0].at = at(-240, 10, 0);
        /* David had the Ford in during the summer. It was late, and he asked twice when it would be ready. */
        j = order('ford-old', 'VWX 222', 'Ford Focus', 'David Håkansson', 'Byte av backspegel och lackering.', -196, 'invoiced');
        task(j, 'fo-paint', 'Lackera backspegeln', 'paint', 'a-samir', { approved: priv, status: 'done', offset: -193 });
        j.created = D.day(-200);
        j.originalDue = j.due;
        j.followup = j.due;
        j.delivered = D.day(-192);
        j.qc = true;
        j.labor = 1800;
        j.material = 900;
        j.invoice = { ref: 'Faktura 1051 (demo)', date: D.day(-192) };
        j.paid = { date: D.day(-185), how: 'invoice' };
        j.share.sent = at(-200, 9, 30);
        j.history[0].at = at(-200, 9, 0);
        j.messages = [['customer', 'Hej! När blir bilen klar?', -197, 8], ['workshop', 'Vi räknar med torsdag.', -197, 9], ['customer', 'Blir den klar idag?', -195, 14], ['workshop', 'Tyvärr inte, den blir försenad några dagar.', -195, 15]].map(([from, text, d, h], i) => ({ id: 'fo-m' + i, from, text, at: at(d, h, 0), ...(from === 'workshop' ? { by: 'owner-a' } : {}) }));
        w.jobs.reverse();
        /* What the workshop wants to remember about a customer or a car. Written in a matter-of-fact way, since a customer may ask to see it. */
        w.notes = [
            { id: 'note-anna', kind: 'customer', key: D.nameKey('Anna Berg'), label: 'Anna Berg', text: 'Noga med lacken. Vill se bilder på arbetet innan bilen lämnas ut.', important: true, at: at(-236, 15, 20), by: 'owner-a' },
            { id: 'note-abc', kind: 'car', key: D.regKey('ABC 123'), label: 'ABC 123', text: 'Låsbulten till fälgarna ligger i handskfacket.', important: false, at: at(-239, 9, 10), by: 'owner-a' },
            { id: 'note-david', kind: 'customer', key: D.nameKey('David Håkansson'), label: 'David Håkansson', text: 'Har varit missnöjd med väntetider tidigare. Håll honom uppdaterad, gärna med sms.', important: true, at: at(-30, 11, 45), by: 'owner-a' },
            { id: 'note-johan', kind: 'customer', key: D.nameKey('Johan Holm'), label: 'Johan Holm', text: 'Jobbar skift. Ring efter klockan 16.', important: false, at: at(-3, 8, 30), by: 'owner-a' },
        ];
        const d = D.createWorkspace('Öresunds däckservice', 'Johan', ['tyres']);
        d.id = 'demo-tyres';
        d.contact = 'Exempelverkstad · Skåne';
        d.members = [{ id: 'owner-b', name: 'Johan', role: 'admin', owner: true }, { id: 'b-maria', name: 'Maria', role: 'employee' }, { id: 'b-ali', name: 'Ali', role: 'employee' }];
        d.resources = [{ id: 'r-tyre', name: 'Däckmaskin 1', area: 'tyres' }];
        const da = { id: 'owner-b', role: 'admin' };
        [['TDE 101', 'Volvo V60', 'Hjulskifte', 0, true], ['TDE 202', 'Tesla Model 3', 'Balansering', 0, true], ['TDE 303', 'Toyota Yaris', 'Däckreparation', 1, false], ['TDE 404', 'Kia Niro', 'Hjulskifte', -1, true]].forEach(([reg, car, name, offset, ok], i) => { const j = D.createJob(d, da, { reg, car, customer: 'Demokund ' + (i + 1), description: name, due: D.day(offset) }); j.stage = i === 3 ? 'delivered' : 'arrived'; j.id = 'tyre-' + i; j.created = D.day(-2); j.price = { form: 'fixed', base: 800, forecast: 800, percent: 0, cap: 0, terms: 'Exempel på fast pris' }; const t = D.makeTask(d, { name, area: 'tyres', payer: 'private', assignee: i % 2 ? 'b-ali' : 'b-maria', date: D.day(offset), time: i ? '10:00' : '08:00', resource: 'r-tyre', minutes: 45 }); t.id = 'tyre-task-' + i; if (ok)
            for (const k of priv)
                t.approvals[k] = { version: 1, decision: 'yes', date: D.day(-1), source: 'Beställaren', ref: 'Demobokning', terms: 'Fast pris 800 kr', actor: da.id, registered: D.now() }; if (i === 3) {
            t.status = 'done';
            j.delivered = D.day(-1);
            j.qc = true;
        } j.tasks.push(t); });
        return { version: 1, active: w.id, workspaces: [w, d].map(D.catchUpNotices) };
    }
    if (typeof module !== 'undefined' && module.exports)
        module.exports = seed;
    else
        root.TarTekSeed = seed;
})(globalThis);
