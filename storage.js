(function (root) {
    const KEY = 'tartek-demo-v1';
    let issue = '';
    function useMemory(message) { issue = message; }
    function read() { if (issue)
        return null; let raw; try {
        raw = localStorage.getItem(KEY);
    }
    catch {
        useMemory('Webbläsaren tillåter inte lokal lagring. Du kan prova demon, men ändringar sparas inte mellan besök.');
        return null;
    } if (!raw)
        return null; try {
        return JSON.parse(raw);
    }
    catch {
        useMemory('Tidigare lokala data kunde inte läsas. De har inte skrivits över. Du använder en tillfällig demo.');
        return null;
    } }
    function save(s) { if (!issue)
        localStorage.setItem(KEY, JSON.stringify(s)); }
    let dbPromise;
    function db() { if (!dbPromise)
        dbPromise = new Promise((resolve, reject) => { const r = indexedDB.open('tartek-demo-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(Error('Bildlagringen är inte tillgänglig. Öppna via localhost.')); }); return dbPromise; }
    async function tx(mode, fn) { const d = await db(); return new Promise((resolve, reject) => { const t = d.transaction('photos', mode), store = t.objectStore('photos'); let r; try {
        r = fn(store);
    }
    catch (e) {
        reject(e);
        return;
    } t.oncomplete = () => resolve(r?.result); t.onerror = () => reject(t.error || Error('Bildlagring misslyckades.')); t.onabort = () => reject(t.error || Error('Bildlagring avbröts.')); }); }
    const key = (wid, id) => `${wid}/${id}`;
    async function put(wid, id, file) { if (!file || !/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 6 * 1024 * 1024)
        throw Error('Välj en JPEG, PNG, GIF eller WebP på högst 6 MB.'); await tx('readwrite', s => s.put(file, key(wid, id))); }
    const get = (wid, id) => tx('readonly', s => s.get(key(wid, id)));
    const remove = (wid, id) => tx('readwrite', s => s.delete(key(wid, id)));
    const dataURL = blob => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });
    const ids = w => [...new Set(w.jobs.flatMap(j => j.photos.map(p => p.id)))];
    async function exportWorkspace(w) { const photos = {}; for (const id of ids(w)) {
        const blob = await get(w.id, id);
        if (!blob)
            throw Error('En bild saknas i den lokala lagringen.');
        photos[id] = await dataURL(blob);
    } const { notices, ...workspace } = w; /* Notices and messages are not part of a backup. */ return { format: 'TarTek-demo', version: 1, workspace, photos }; }
    function validate(bundle, current) {
        const D = root.TarTekDomain;
        const need = (b) => { if (!b)
            throw Error('Ogiltig eller inkompatibel säkerhetskopia. Ingen data har ersatts.'); };
        const text = x => typeof x === 'string';
        const arr = Array.isArray;
        const num = x => typeof x === 'number' && Number.isFinite(x);
        const date = x => text(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
        const uid = x => text(x) && x.length > 0 && x.length < 180 && !x.includes('/');
        const unique = x => new Set(x).size === x.length;
        const objects = x => arr(x) && x.every(y => y && typeof y === 'object');
        need(bundle?.format === 'TarTek-demo' && bundle.version === 1 && bundle.workspace?.id === current.id && bundle.photos && typeof bundle.photos === 'object');
        const w = bundle.workspace;
        need(text(w.name) && text(w.contact) && arr(w.modules) && unique(w.modules) && w.modules.every(x => x !== 'core' && Object.hasOwn(D.MODULES, x)) && objects(w.members) && w.members.length && w.members.some(x => x.role === 'admin') && unique(w.members.map(x => x.id)) && w.members.every(x => uid(x.id) && text(x.name) && (x.fullName === undefined || (text(x.fullName) && x.fullName.length <= D.FULL_NAME_MAX)) && ['admin', 'employee'].includes(x.role)) && objects(w.jobs) && unique(w.jobs.map(x => x.id)) && objects(w.resources) && unique(w.resources.map(x => x.id)) && w.resources.every(r => uid(r.id) && text(r.name) && Object.hasOwn(D.MODULES, r.area)) && objects(w.reminders) && objects(w.log) && w.settings && (w.settings.payDays === undefined || (Number.isInteger(w.settings.payDays) && w.settings.payDays >= 1 && w.settings.payDays <= D.PAY_DAYS_MAX)) && num(w.settings.percent) && num(w.settings.cap) && text(w.settings.terms) && w.templates && typeof w.templates === 'object');
        const member = id => w.members.some(m => m.id === id);
        for (const j of w.jobs) {
            need(uid(j.id) && text(j.reg) && text(j.car) && text(j.customer) && text(j.contact) && text(j.description) && member(j.ownerId) && date(j.created) && date(j.due) && date(j.originalDue) && date(j.followup) && ['draft', 'booked', 'arrived', 'delivered', 'invoiced', 'closed'].includes(j.stage) && objects(j.tasks) && unique(j.tasks.map(t => t.id)) && objects(j.photos) && unique(j.photos.map(p => p.id)) && objects(j.history) && objects(j.parts) && objects(j.supplements) && j.price && typeof j.qc === 'boolean' && num(j.labor) && num(j.material));
            need(['approx', 'fixed', 'ceiling', 'running'].includes(j.price.form) && ['base', 'forecast', 'percent', 'cap'].every(k => num(j.price[k]) && j.price[k] >= 0) && text(j.price.terms));
            if (j.case)
                need(['company', 'handler', 'contact', 'number', 'date', 'lastContact', 'followup', 'status', 'calc', 'notes'].every(k => text(j.case[k])) && ['requested', 'granted', 'deductible'].every(k => num(j.case[k]) && j.case[k] >= 0));
            if (!D.closed(j) && j.case)
                need(w.modules.includes('insurance'));
            for (const t of j.tasks) {
                need(uid(t.id) && text(t.name) && Object.hasOwn(D.MODULES, t.area) && t.area !== 'insurance' && ['private', 'insurance'].includes(t.payer) && ['repair', 'prep'].includes(t.kind) && Number.isInteger(t.version) && t.version > 0 && ['waiting', 'running', 'paused', 'done', 'cancelled'].includes(t.status) && member(t.assignee) && date(t.date) && /^\d\d:\d\d$/.test(t.time) && num(t.minutes) && t.minutes > 0 && t.minutes <= 720 && text(t.problem) && arr(t.deps) && t.deps.every(id => id !== t.id && j.tasks.some(x => x.id === id)) && t.approvals && typeof t.approvals === 'object' && (!t.resource || D.finished(t) || D.closed(j) || w.resources.some(r => r.id === t.resource && r.area === t.area)));
                for (const [k, v] of Object.entries(t.approvals))
                    need(Object.hasOwn(D.LABEL, k) && v && Number.isInteger(v.version) && v.version <= t.version && ['yes', 'no', 'withdrawn', 'pending'].includes(v.decision) && text(v.ref) && text(v.source) && date(v.date) && text(v.terms) && (v.actor === 'customer' || w.members.some(m => m.id === v.actor && m.role === 'admin')) && (v.decision !== 'yes' || (v.ref.trim() && v.source.trim() && v.date <= D.day() && (k !== 'payment' || v.terms.trim()))));
                if (!D.closed(j) && !D.finished(t)) {
                    need(t.area === 'core' || w.modules.includes(t.area));
                    need(t.payer !== 'insurance' || w.modules.includes('insurance'));
                }
                if (t.status === 'running')
                    need(D.approval(w, j, t).code === 'go' && !D.closed(j));
            }
            for (const p of j.photos)
                need(uid(p.id) && text(p.name) && (p.show === undefined || ['before', 'after'].includes(p.show)) && text(bundle.photos[p.id]) && /^data:image\/(jpeg|png|webp|gif);base64,/.test(bundle.photos[p.id]) && bundle.photos[p.id].length < 8500000);
            for (const s of j.supplements)
                need(uid(s.id) && text(s.text) && ['new', 'reviewed'].includes(s.status) && (!s.photoId || j.photos.some(p => p.id === s.photoId)));
            for (const p of j.parts)
                need(uid(p.id) && text(p.name) && ['ordered', 'waiting', 'received'].includes(p.status) && j.tasks.some(t => t.id === p.taskId));
            for (const h of j.history)
                need(text(h.text) && text(h.actor) && text(h.at));
            /* Customer contact came later. Older backups have neither field. */
            if (j.share !== undefined)
                need(j.share && uid(j.share.token) && text(j.share.sent));
            need(j.imported === undefined || date(j.imported));
            need(j.paid === undefined || (j.paid && date(j.paid.date) && Object.hasOwn(D.PAID_HOW, j.paid.how) && ['delivered', 'invoiced'].includes(j.stage)));
            if (j.messages !== undefined)
                need(objects(j.messages) && unique(j.messages.map(m => m.id)) && j.messages.every(m => uid(m.id) && ['customer', 'workshop'].includes(m.from) && text(m.text) && m.text.trim() && m.text.length <= D.MESSAGE_MAX && text(m.at) && (m.from === 'customer' || member(m.by)) && (m.kind === undefined || (m.kind === 'decision' && m.from === 'customer' && ['yes', 'no'].includes(m.decision))) && ['notified', 'handled'].every(k => m[k] === undefined || text(m[k]))));
        }
        need(unique(w.jobs.map(j => j.share?.token).filter(Boolean)));
        /* Notes about customers and cars came later. Older backups have none. */
        if (w.notes !== undefined)
            need(objects(w.notes) && unique(w.notes.map(n => n.id)) && w.notes.every(n => uid(n.id) && ['customer', 'car'].includes(n.kind) && text(n.key) && n.key && text(n.label) && text(n.text) && n.text.trim() && n.text.length <= D.NOTE_MAX && typeof n.important === 'boolean' && text(n.at) && member(n.by) && (n.edited === undefined || (text(n.edited) && member(n.editedBy)))));
        need(unique(w.jobs.flatMap(j => j.photos.map(p => p.id))) && w.reminders.every(r => uid(r.id) && text(r.text) && date(r.date) && member(r.assignee) && typeof r.done === 'boolean' && (r.time === undefined || r.time === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)) && (!r.jobId || w.jobs.some(j => j.id === r.jobId))));
        need(w.seenHints === undefined || (arr(w.seenHints) && w.seenHints.every(text)));
        need(w.presetsHidden === undefined || (arr(w.presetsHidden) && unique(w.presetsHidden) && w.presetsHidden.every(k => D.DEFAULT_PRESETS.some(p => p.key === k))));
        need(w.presetsCustom === undefined || (objects(w.presetsCustom) && unique(w.presetsCustom.map(c => c.id)) && w.presetsCustom.every(c => uid(c.id) && text(c.label) && c.label.trim() && c.label.length <= D.PRESET_LABEL_MAX && ['car', 'general'].includes(c.scope) && Object.hasOwn(D.PRESET_DAYS, c.days) && typeof c.days === 'number' && (c.time === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(c.time)))));
        need(Object.values(w.templates).every(v => arr(v) && v.every(text)));
        return w;
    }
    async function importWorkspace(bundle, current) { const w = structuredClone(validate(bundle, current)); delete w.notices; w.customerNotices = true; /* Notices are never restored from a backup. */ const photoIds = ids(w);
    if (!photoIds.length)
        return w;
    const map = new Map(photoIds.map(id => [id, root.TarTekDomain.uid()])); const blobs = await Promise.all([...map].map(async ([old, id]) => { const encoded = bundle.photos[old], head = encoded.slice(5, encoded.indexOf(';')), raw = atob(encoded.slice(encoded.indexOf(',') + 1)), bytes = Uint8Array.from(raw, c => c.charCodeAt(0)); return [id, new Blob([bytes], { type: head })]; })); for (const [id, b] of blobs)
        if (b.size > 6 * 1024 * 1024)
            throw Error('En bild är för stor.'); for (const j of w.jobs) {
        for (const p of j.photos)
            p.id = map.get(p.id);
        for (const s of j.supplements)
            if (s.photoId)
                s.photoId = map.get(s.photoId);
    } await tx('readwrite', s => { for (const [id, b] of blobs)
        s.put(b, key(w.id, id)); }); return w; }
    /* Reads the first sheet of an Excel file (.xlsx) or a CSV file into rows of text. No library: an .xlsx file is a zip archive of XML,
       which the browser can unpack itself. The old .xls format is not supported. */
    async function inflate(bytes) { const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); }
    async function unzip(buf, wanted) {
        const v = new DataView(buf), out = {};
        let end = -1;
        for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--)
            if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
        if (end < 0) throw Error('Filen går inte att läsa som Excel. Spara den som .xlsx eller .csv och försök igen.');
        let p = v.getUint32(end + 16, true);
        const count = v.getUint16(end + 10, true), dec = new TextDecoder();
        for (let n = 0; n < count; n++) {
            if (v.getUint32(p, true) !== 0x02014b50) break;
            const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nameLen = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), comment = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
            const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
            if (wanted(name)) {
                const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), raw = new Uint8Array(buf, start, size);
                out[name] = dec.decode(method === 8 ? await inflate(raw) : raw);
            }
            p += 46 + nameLen + extra + comment;
        }
        return out;
    }
    const colIndex = ref => { let n = 0; for (const c of String(ref).replace(/\d+$/, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
    async function readXlsx(buf) {
        const files = await unzip(buf, n => /^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(n)), xml = t => new DOMParser().parseFromString(t || '<x/>', 'application/xml');
        const shared = [...xml(files['xl/sharedStrings.xml']).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join(''));
        const firstSheet = xml(files['xl/workbook.xml']).getElementsByTagName('sheet')[0], rid = firstSheet?.getAttribute('r:id') || firstSheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        const rel = [...xml(files['xl/_rels/workbook.xml.rels']).getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === rid)?.getAttribute('Target') || '';
        const path = rel ? 'xl/' + rel.replace(/^\/?xl\//, '').replace(/^\.\//, '') : Object.keys(files).filter(n => n.startsWith('xl/worksheets/')).sort()[0];
        if (!files[path]) throw Error('Hittar inget blad i Excel-filen.');
        const rows = [];
        for (const r of xml(files[path]).getElementsByTagName('row')) {
            const row = [];
            for (const c of r.getElementsByTagName('c')) {
                const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? '', i = colIndex(c.getAttribute('r') || '') ;
                const value = t === 's' ? shared[Number(v)] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent).join('') : t === 'b' ? (v === '1' ? 'Ja' : 'Nej') : v;
                row[i >= 0 ? i : row.length] = String(value).trim();
            }
            rows.push(Array.from(row, x => x ?? ''));
        }
        return rows.filter(r => r.some(Boolean));
    }
    async function readTable(file) {
        const name = (file.name || '').toLowerCase(), buf = await file.arrayBuffer(), head = new Uint8Array(buf.slice(0, 4));
        if (name.endsWith('.xls') && !(head[0] === 0x50 && head[1] === 0x4b)) throw Error('Det gamla Excel-formatet .xls går inte att läsa. Spara filen som .xlsx eller .csv i Excel och försök igen.');
        if (head[0] === 0x50 && head[1] === 0x4b) return readXlsx(buf);
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
        catch { text = new TextDecoder('windows-1252').decode(buf); }
        return root.TarTekDomain.parseCSV(text);
    }
    root.TarTekStorage = { readTable, KEY, read, save, put, get, remove, exportWorkspace, importWorkspace, validate, useMemory, get issue() { return issue; } };
})(globalThis);
