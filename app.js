'use strict';
// Covers: add one entry here and one data file per cover. Positions, sizes and styles live in the data files.
const PLAIN = ['code', 'title', 'semester', 'year', 'level', 'section', 'by', 'id', 'to', 'date'];
const COVERS = [
  { key: 'lab', name: 'CEA and Lab Report (Sessional)', file: 'CEA Lab Report Topsheet', form: PLAIN },
  { key: 'cep', name: 'CEP (Sessional)', file: 'CEP Topsheet', form: PLAIN },
  { key: 'theory', name: 'CEP and CEA (Theory)', file: 'CEP-CEA Topsheet', form: PLAIN },
  { key: 'assignment', name: 'Assignment and Presentation', file: 'Assignment Cover', dept: 'Dept. of Textile Engineering,',
    form: ['code', 'title', 'topic', 'semester', 'year', 'level', 'section', 'by', 'id', 'to', 'post', 'date'] },
  { key: 'labreport', name: 'Lab Report', file: 'Lab Report Cover', dept: 'Dept. of TE, DIU',
    form: ['code', 'title', 'expno', 'exptitle', 'semester', 'year', 'level', 'section', 'by', 'id', 'to', 'post', 'dateexp', 'date'] },
].filter(c => window['COVER_' + c.key]);

const INPUTS = {
  code: { label: 'Course Code', hint: 'e.g. TE 101', cls: 'third' },
  title: { label: 'Course Title', hint: 'Full course name', cls: 'two' },
  topic: { label: 'Title/Topic', hint: 'Assignment topic' },
  expno: { label: 'Exp. No', hint: 'e.g. 1', cls: 'third' },
  exptitle: { label: 'Experiment Title', hint: 'Name of the experiment', cls: 'two' },
  semester: { label: 'Semester', hint: 'e.g. Spring', cls: 'half', quick: () => ['Spring', 'Summer', 'Fall'] },
  year: { label: 'Year', hint: 'e.g. 2026', cls: 'half', quick: () => [today().slice(0, 4)] },
  level: { label: 'Level-Term', hint: 'e.g. L2-T1', cls: 'half' },
  section: { label: 'Section', hint: 'e.g. A', cls: 'half', save: true },
  by: { label: 'Submitted by', hint: 'Your full name', save: true },
  id: { label: 'ID', hint: 'Your student ID', save: true },
  to: { label: 'Submitted to', hint: "Teacher's name" },
  post: { label: 'Designation', hint: 'e.g. Lecturer' },
  dateexp: { label: 'Date of Experiment', type: 'date', quick: () => ['Today'] },
  date: { label: 'Date of Submission', type: 'date', quick: () => ['Today'] },
};
const MIN_ONE = 8, MAX_TWO = 7.5, MIN_TWO = 6;
const STORE = 'cover-page-details';
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const $ = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

let cover = COVERS[0];
const values = {};

/* ---------- Fitting: the one place that decides size and position ---------- */
const data = () => window['COVER_' + cover.key];
const width = (s, size, style) => [...s].reduce((w, c) => w + COVER_FONT[style].widths[c][1], 0) * size / 1000;

// Splits at the word that leaves the two lines most equal.
function twoLines(text, size, room, style) {
  const words = text.split(' ');
  let best = null, least = room;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const w = Math.max(...pair.map(p => width(p, size, style)));
    if (w <= least) { least = w; best = pair; }
  }
  return best;
}

// What goes in one place on the cover. Some covers have a single "Semester and Year" blank.
function valueOf(key) {
  // The department is fixed. Without a designation, dots leave room to write it by hand.
  if (key === 'post') return `${(values.post || '').replace(/\s+/g, ' ').replace(/[ ,]+$/, '').trim() || '.'.repeat(38)}, ${cover.dept}`;
  const both = key === 'semester' && !data().fields.year;
  const v = both ? `${values.semester || ''} ${values.year || ''}` : values[key] || '';
  return INPUTS[key].type === 'date' ? v.split('-').reverse().join(data().sep) : v.replace(/\s+/g, ' ').trim();
}

function fit(key) {
  const box = data().fields[key], { style, size: full } = box, text = valueOf(key);
  if (!text) return null;
  const x = box.x + (box.gap || 0), room = box.max - x;
  if ([...text].some(c => !COVER_FONT[style].widths[c])) return { error: 'Please use English letters and numbers only.' };
  const base = { x, room, style };
  const single = (from, to) => {
    for (let size = from; size >= to; size -= 0.5) {
      const w = width(text, size, style);
      if (w <= room) return { ...base, x: box.center ? box.center - w / 2 : x, size, lines: [{ text, y: box.y }] };
    }
  };
  const one = single(full, MIN_ONE);
  if (one) return one;
  for (let size = MAX_TWO; size >= MIN_TWO; size -= 0.5) {
    const l = twoLines(text, size, room, style);
    if (l) return { ...base, size, lines: [{ text: l[0], y: box.y - size * 0.68 }, { text: l[1], y: box.y + size * 0.32 }] };
  }
  const small = single(MAX_TWO, MIN_TWO);
  if (small) return small;
  return { error: 'This is too long for the space. Please shorten it.' };
}

/* ---------- Pages: pick a cover (no #), then fill it in (#key), so the Back button works ---------- */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const greet = () => {
  const first = (values.by || '').trim().replace(/^(md|mst|mr|mrs|ms|mohammad|muhammad)\b\.?\s*/i, '').split(/\s+/)[0];
  $('hello').textContent = first ? `Hi ${first}, which cover today?` : 'Which cover do you need?';
};
function show(c) {
  document.body.className = c ? 'make' : 'pick';
  document.title = (c ? c.name + ' | ' : '') + 'Cover Page Maker: Textile Engineering, DIU';
  if (c) { cover = c; $('h').textContent = c.name; paper(); draw(); look(); } else greet();
  scrollTo(0, 0);
}
function route() {
  const next = COVERS.find(c => '#' + c.key === location.hash), was = document.body.className;
  // The picked paper grows into the preview, and shrinks back into its place.
  const card = $('pick-' + (next || cover).key), name = v => { card.style.viewTransitionName = v; };
  const ready = () => { if (next && matchMedia('(hover: hover)').matches) (empty()[0] ? $('f-' + empty()[0]) : $('pdf')).focus({ preventScroll: true }); };
  if (!was || !document.startViewTransition || calm()) { show(next); return ready(); }
  if (next) name('paper');
  const t = document.startViewTransition(() => { name(next ? '' : 'paper'); show(next); });
  t.finished.finally(() => { name(''); ready(); });
}

/* ---------- Form ---------- */
const KEYS = Object.keys(INPUTS);
const empty = () => cover.form.filter(k => !(values[k] || '').trim());
function set(k, v) { $('f-' + k).value = values[k] = v; remember(); draw(); }
function buildForm() {
  $('form').innerHTML = KEYS.map(k => { const f = INPUTS[k]; return `<div class="f ${f.cls || ''}" id="w-${k}"><label for="f-${k}">${f.label}</label>
    <input id="f-${k}" type="${f.type || 'text'}" enterkeyhint="next" ${f.hint ? `placeholder="${f.hint}"` : ''} aria-describedby="n-${k}">${f.quick ? `<div class="quick">${f.quick().map(q => `<button type="button" data-key="${k}" data-value="${q}" aria-label="${f.label}: ${q}">${q}</button>`).join('')}</div>` : ''}<p class="note" id="n-${k}"></p></div>`; }).join('');
  KEYS.forEach(k => {
    const el = $('f-' + k);
    el.addEventListener('input', () => { values[k] = el.value; remember(); draw(); });
    el.addEventListener('focus', () => { mark(k, true); look(k); });
    el.addEventListener('blur', () => mark(k, false));
    el.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault(); const next = cover.form[cover.form.indexOf(k) + 1]; (next ? $('f-' + next) : $('pdf')).focus();
    });
  });
  $('form').addEventListener('submit', e => e.preventDefault());
  $('form').addEventListener('click', e => { const { key, value } = e.target.dataset; if (key && value) { set(key, value === 'Today' ? today() : value); look(key); } });
  $('covers').innerHTML = COVERS.map(c => `<li><a href="#${c.key}"><img id="pick-${c.key}" src="assets/${c.key}-small.webp" alt="" width="520" height="${c.key === 'labreport' ? 673 : 735}"><span>${c.name}</span></a></li>`).join('');
}
const place = k => k === 'year' && !data().fields.year ? 'semester' : k; // where an input lands on this cover
const mark = (k, on) => { const r = $('hit-' + place(k)); if (r) r.classList.toggle('on', on); };

const SAVED = KEYS.filter(k => INPUTS[k].save);
function remember() {
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(SAVED.map(k => [k, values[k] || ''])))); } catch { /* private mode */ }
}
function recall() {
  try {
    const old = JSON.parse(localStorage.getItem(STORE)) || {};
    SAVED.filter(k => old[k]).forEach(k => { $('f-' + k).value = values[k] = old[k]; });
  } catch { /* nothing saved */ }
}

/* ---------- Preview ---------- */
// The dots sit in a thin strip on the baseline, so only that strip is covered.
const strip = b => ({ x: b.x, y: b.y - 2.6, w: b.dots - b.x, h: 3.4 });
const LOOK = { '': '', b: ' font-weight="700"', i: ' font-style="italic"', bi: ' font-weight="700" font-style="italic"' };

// The sheet for the chosen cover. Typing only changes the ink on it.
function paper() {
  const d = data();
  $('sheet').innerHTML = `<svg viewBox="0 0 ${d.width} ${d.height}" role="img" aria-label="Preview of the ${esc(cover.name)} cover"><g id="page"><rect width="${d.width}" height="${d.height}" fill="#fff"/><image href="assets/${cover.key}.svg" width="${d.width}" height="${d.height}"/><g id="ink"></g></g></svg>`;
}

function draw() {
  const d = data(), active = document.activeElement;
  let out = '', bad = 0;
  for (const k of KEYS) $('w-' + k).hidden = !cover.form.includes(k);
  for (const [k, b] of Object.entries(d.fields)) {
    const r = fit(k), s = strip(b), error = r && r.error || '';
    $('n-' + k).textContent = error;
    $('w-' + k).classList.toggle('bad', !!error);
    if (error) bad++;
    if (r && !error) out += (b.dots ? `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="#fff"/>` : '') +
      r.lines.map(l => `<text class="ink" x="${r.x}" y="${l.y}" font-size="${r.size}"${LOOK[r.style]}>${esc(l.text)}</text>`).join('');
    const on = active && active.id && place(active.id.slice(2)) === k ? ' on' : '';
    out += `<rect class="hit${on}" id="hit-${k}" data-key="${k}" x="${b.x - 1}" y="${b.y - b.size * 0.92}" width="${b.max - b.x + 1}" height="${b.size * 1.2}" rx="2"/>`;
  }
  $('ink').innerHTML = out;
  $('pdf').disabled = $('word').disabled = bad > 0;
  say(bad ? 'Fix the marked box to download.' : '', bad > 0);
  stitches();
}

// One stitch per box: sewn when it is filled.
function stitches() {
  const left = empty(), all = cover.form;
  if ($('seam').children.length !== all.length) $('seam').innerHTML = all.map(() => '<i></i>').join('');
  all.forEach((k, i) => { const s = $('seam').children[i]; s.dataset.key = k; s.className = left.includes(k) ? '' : 'sewn'; });
  $('seam').classList.toggle('done', !left.length);
  $('count').textContent = left.length ? `${all.length - left.length} of ${all.length} filled` : 'All filled, ready to print';
  $('next').hidden = !left.length;
  if (left.length) { $('next').textContent = 'Next: ' + INPUTS[left[0]].label; $('next').dataset.key = left[0]; }
}

// On a phone, a strip above the form shows the part of the cover being filled in.
let eye = null, moving = 0;
function look(key) {
  const d = data(), b = d.fields[place(key || cover.form[0])], w = 300, h = 66;
  const to = [Math.max(0, Math.min((b.label || b.x) - 14, d.width - w)), Math.max(0, b.y - h * 0.6)];
  const put = p => { eye = p; $('peek').setAttribute('viewBox', `${p[0]} ${p[1]} ${w} ${h}`); };
  cancelAnimationFrame(moving);
  if (!eye || !key || calm()) return put(to);
  const from = eye, start = performance.now();
  const step = now => { const t = Math.min(1, (now - start) / 260), e = 1 - (1 - t) ** 3; put(from.map((v, i) => v + (to[i] - v) * e)); if (t < 1) moving = requestAnimationFrame(step); };
  moving = requestAnimationFrame(step);
}
const say = (t, bad) => { $('again').hidden = true; $('status').textContent = t; $('status').classList.toggle('bad', !!bad); };

/* ---------- PDF ---------- */
async function makePdf() {
  const { PDFDocument, PDFOperator, PDFHexString, PDFNumber, rgb } = PDFLib;
  const d = data(), doc = await PDFDocument.load(bytes(d.pdf)), page = doc.getPage(0), H = page.getHeight();
  const names = {};
  const fontFor = style => {
    if (names[style]) return names[style];
    const { widths, ttf } = COVER_FONT[style], byCode = Array(256).fill(0), ps = 'Tinos-' + ({ b: 'Bold', i: 'Italic', bi: 'BoldItalic' }[style] || 'Regular');
    Object.values(widths).forEach(([c, w]) => { byCode[c] = w; });
    const file = doc.context.register(doc.context.flateStream(bytes(ttf)));
    const desc = doc.context.register(doc.context.obj({ Type: 'FontDescriptor', FontName: ps, Flags: style.includes('i') ? 98 : 34, FontBBox: [-300, -300, 1200, 1050], ItalicAngle: style.includes('i') ? -16 : 0, Ascent: 891, Descent: -216, CapHeight: 662, StemV: style.includes('b') ? 140 : 80, FontFile2: file }));
    const font = doc.context.register(doc.context.obj({ Type: 'Font', Subtype: 'TrueType', BaseFont: ps, FirstChar: 32, LastChar: 255, Widths: byCode.slice(32), Encoding: 'WinAnsiEncoding', FontDescriptor: desc }));
    return names[style] = page.node.newFontDictionary(ps, font);
  };
  const op = (o, ...a) => PDFOperator.of(o, a), n = v => PDFNumber.of(Math.round(v * 1000) / 1000);
  for (const [k, b] of Object.entries(d.fields)) {
    const r = fit(k); if (!r) continue;
    const s = strip(b);
    if (b.dots) page.drawRectangle({ x: s.x, y: H - s.y - s.h, width: s.w, height: s.h, color: rgb(1, 1, 1) });
    for (const l of r.lines) {
      const hex = [...l.text].map(c => COVER_FONT[r.style].widths[c][0].toString(16).padStart(2, '0')).join('');
      page.pushOperators(op('BT'), op('rg', n(0), n(0), n(0)), op('Tf', fontFor(r.style), n(r.size)), op('Td', n(r.x), n(H - l.y)), op('Tj', PDFHexString.of(hex)), op('ET'));
    }
  }
  doc.setTitle(cover.file);
  return doc.save();
}

/* ---------- Word ---------- */
const run = (t, size, style = '') => `<w:r><w:rPr><w:b w:val="${+style.includes('b')}"/><w:i w:val="${+style.includes('i')}"/><w:spacing w:val="0"/><w:sz w:val="${size * 2}"/><w:u w:val="none"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
// Two small lines, and text above a rule, go in a floating box, so the line they belong to keeps its height.
function floating(r, id) {
  const E = 12700, step = r.size, high = step * (r.lines.length + 0.5), top = r.lines[0].y - step * 0.8, u = v => Math.round(v * E);
  const p = r.lines.map(l => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${Math.round(step * 20)}" w:lineRule="exact"/><w:ind w:left="0" w:right="0" w:firstLine="0"/><w:jc w:val="left"/></w:pPr>${run(l.text, r.size, r.style)}</w:p>`).join('');
  return `<w:r><mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" Requires="wps"><w:drawing><wp:anchor xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="25165${id}" behindDoc="0" locked="0" layoutInCell="0" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${u(r.x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${u(top)}</wp:posOffset></wp:positionV><wp:extent cx="${u(r.room + 2)}" cy="${u(high)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Text ${id}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${u(r.room + 2)}" cy="${u(high)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></wps:spPr><wps:txbx><w:txbxContent>${p}</w:txbxContent></wps:txbx><wps:bodyPr lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></wps:bodyPr></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice><mc:Fallback>${run(r.lines.map(l => l.text).join(' '), 6, r.style)}</mc:Fallback></mc:AlternateContent></w:r>`;
}
function makeWord() {
  const d = data(), zip = fflate.unzipSync(bytes(d.docx));
  let xml = fflate.strFromU8(zip['word/document.xml']);
  const part = (k, f) => { xml = xml.replace(new RegExp(`<!--${k}-->([\\s\\S]*?)<!--/${k}-->`), (_, old) => f(old)); };
  Object.entries(d.fields).forEach(([k, b], i) => {
    const r = fit(k), tab = b.tab ? '<w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:tab/></w:r>' : '';
    if (k === 'semester') part('T', old => r ? '' : old);
    // Right-aligned lines: hold the label where it was instead of letting it slide with the text.
    if (b.indent) part('J:' + k, old => r ? `<w:ind w:left="${b.indent}"/>` : old);
    // A shrunk value alone on its line also floats, or the line would get shorter and pull up what follows.
    const float = r && (r.lines.length > 1 || b.float || (b.label === b.x && r.size < b.size));
    part('F:' + k, old => !r ? old : (float ? floating(r, 100 + i) : (b.gap ? run(' ', b.size) : '') + run(r.lines[0].text, r.size, r.style) ) + tab);
  });
  zip['word/document.xml'] = fflate.strToU8(xml);
  return fflate.zipSync(zip);
}

/* ---------- Download ---------- */
async function download(kind) {
  const [make, type, ext] = kind === 'pdf' ? [makePdf, 'application/pdf', 'pdf']
    : [makeWord, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'];
  say('Preparing your file…');
  try {
    const url = URL.createObjectURL(new Blob([await make()], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = [cover.file, values.id].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]/g, '-') + '.' + ext;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    say(`Downloaded. Print ${data().width < 600 ? 'on A4 ' : ''}at 100% size.`);
    $('again').hidden = false;
  } catch (e) { console.error(e); say('Could not make the file. Please reload the page and try again.', true); }
}

$('pdf').onclick = () => download('pdf');
$('word').onclick = () => download('word');
$('forget').onclick = () => {
  if (!confirm('Clear every box and the details saved on this device?')) return;
  try { localStorage.removeItem(STORE); } catch { /* private mode */ }
  KEYS.forEach(k => { $('f-' + k).value = values[k] = ''; });
  draw();
};
const jump = e => { const k = e.target.dataset && e.target.dataset.key; if (k) $('f-' + k).focus(); };
$('sheet').onclick = $('seam').onclick = $('next').onclick = jump;

buildForm(); recall(); route();
addEventListener('hashchange', route);
