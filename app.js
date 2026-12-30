'use strict';
const KEY = 'gonhealth';
const MEALS = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Snack'];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmt = n => n.toLocaleString('es-UY', { maximumFractionDigits: 2 });
const isNum = n => typeof n === 'number' && Number.isFinite(n);

// ---------- fechas (siempre hora local) ----------
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());

// ---------- datos ----------
// values: { fecha: { idRegistro: número } }
const empty = () => ({ v: 1, meals: [], workouts: [], metrics: [{ id: 'peso', name: 'Peso', unit: 'kg' }], values: {} });
// plan opcional: { groups: [{ name, moments?, foods: [{ n, p?: porción, f?: 'si' | 'no' }] }], targets?: { momento: texto } }
const validPlan = p => p && Array.isArray(p.groups) && p.groups.every(g => g && g.name && Array.isArray(g.foods) && g.foods.every(f => f && f.n));
const valid = d => d && d.v === 1 && ['meals', 'workouts', 'metrics'].every(k => Array.isArray(d[k])) &&
  d.values && typeof d.values === 'object' &&
  [...d.meals, ...d.workouts].every(x => x && x.id && /^\d{4}-\d\d-\d\d$/.test(x.date)) &&
  d.meals.every(m => !m.items || (Array.isArray(m.items) && m.items.every(i => i && i.n))) &&
  d.workouts.every(w => w.name && Array.isArray(w.sets)) && (!d.plan || validPlan(d.plan)) && d.metrics.every(m => m && m.id && m.name);

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return empty();
  try { const d = JSON.parse(raw); if (valid(d)) return d; } catch {}
  localStorage.setItem(KEY + '-dañado-' + Date.now(), raw); // nunca pisar datos que no se pudieron leer
  return empty();
}
let db = load(), tab = 'home', day = today(), lastToday = day, sheet = null, undo = null, timer;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { toast('No se pudo guardar: exportá una copia ya'); render(); return false; }
  hideToast(); render(); return true;
}
function removeWithUndo(fn) {
  const before = JSON.stringify(db);
  fn();
  if (save()) toast('Eliminado', before);
}
function toast(msg, before) {
  clearTimeout(timer);
  undo = before || null;
  $('#toast').innerHTML = `<span>${esc(msg)}</span>${before ? '<button data-act="undo">Deshacer</button>' : ''}`;
  $('#toast').hidden = false;
  timer = setTimeout(hideToast, 6000);
}
function hideToast() { clearTimeout(timer); $('#toast').hidden = true; undo = null; }

// ---------- pantallas ----------
const of = (list, d) => list.filter(x => x.date === d);
const sum = (list, k) => list.reduce((a, x) => a + (x[k] || 0), 0);
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

function setsText(w) {
  const parts = w.sets.map(s => [isNum(s.reps) ? fmt(s.reps) + (isNum(s.kg) ? '' : ' reps') : '', isNum(s.kg) ? fmt(s.kg) + ' kg' : ''].filter(Boolean).join(' × '));
  if (isNum(w.min)) parts.push(fmt(w.min) + ' min');
  if (isNum(w.hours)) parts.push(fmt(w.hours) + ' h');
  return parts.join(' · ');
}
const timeText = min => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return [h && h + ' h', m && m + ' min'].filter(Boolean).join(' '); };
const portions = q => q === 0.5 ? '½ porción' : `${fmt(q)} ${q === 1 ? 'porción' : 'porciones'}`;
const itemText = i => i.q === 1 ? i.n : `${i.n} (${portions(i.q)})`;
const mealText = m => [(m.items || []).map(itemText).join(' + '), m.text].filter(Boolean).join('\n');
const macros = m => [isNum(m.kcal) && fmt(m.kcal) + ' kcal', isNum(m.prot) && fmt(m.prot) + ' g prot'].filter(Boolean).join(' · ');

const views = {
  home() {
    const meals = of(db.meals, day), work = of(db.workouts, day), vals = db.values[day] || {};
    const nSets = work.reduce((a, w) => a + w.sets.length, 0), min = sum(work, 'min') + sum(work, 'hours') * 60;
    const workInfo = [nSets && plural(nSets, 'serie', 'series'), min && timeText(min)].filter(Boolean).join(' · ');
    const week = Array.from({ length: 7 }, (_, i) => shift(day > shift(today(), -7) ? today() : day, i - 6));
    return `<div class="duo">
      <button data-tab="comidas"><small>Comidas</small><b>${meals.length}</b><small>${macros({ kcal: sum(meals, 'kcal') || null, prot: sum(meals, 'prot') || null }) || '&nbsp;'}</small></button>
      <button data-tab="ejercicio"><small>Ejercicios</small><b>${work.length}</b><small>${workInfo || '&nbsp;'}</small></button>
    </div>
    <h2>Registros</h2>
    <div class="card">${db.metrics.map(m => `<button class="row" data-act="metric" data-id="${esc(m.id)}"><span>${esc(m.name)}</span>
      ${isNum(vals[m.id]) ? `<span class="val">${fmt(vals[m.id])} ${esc(m.unit)}</span>` : '<span class="val none">Anotar</span>'}</button>`).join('')}
      <button class="row link" data-act="newMetric"><span>+ Nuevo registro</span></button></div>
    <h2>7 días</h2>
    <div class="card week">${week.map(d => `<button data-act="go" data-id="${d}" class="${d === day ? 'sel' : ''}" aria-label="${parse(d).toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric' })}">
      ${parse(d).toLocaleDateString('es-UY', { weekday: 'narrow' })}<span>${parse(d).getDate()}</span>
      <i class="${of(db.meals, d).length ? 'on' : ''}"></i><i class="${of(db.workouts, d).length ? 'on' : ''}"></i></button>`).join('')}</div>
    <p class="legend">Barra de arriba: comidas. Barra de abajo: ejercicio.</p>
    <h2>Copia de seguridad</h2>
    <div class="card"><button class="row link" data-act="export"><span>Exportar mis datos</span></button>
      <button class="row link" data-act="import"><span>Importar una copia o mi plan</span></button></div>`;
  },
  comidas() {
    const list = of(db.meals, day).sort((a, b) => MEALS.indexOf(a.type) - MEALS.indexOf(b.type));
    const total = macros({ kcal: sum(list, 'kcal') || null, prot: sum(list, 'prot') || null });
    return `<div class="card">${list.map(m => `<button class="row" data-act="meal" data-id="${esc(m.id)}"><span><small>${esc(m.type)}</small>${esc(mealText(m))}${macros(m) ? `<small>${macros(m)}</small>` : ''}</span></button>`).join('') || '<div class="empty">Sin comidas anotadas.</div>'}</div>
    ${total ? `<p class="legend">Total anotado: ${total}</p>` : ''}
    <button class="main" data-act="meal">Agregar comida</button>`;
  },
  ejercicio() {
    return `<div class="card">${of(db.workouts, day).map(w => `<button class="row" data-act="workout" data-id="${esc(w.id)}"><span>${esc(w.name)}${setsText(w) ? `<small>${setsText(w)}</small>` : ''}${w.note ? `<small>${esc(w.note)}</small>` : ''}</span></button>`).join('') || '<div class="empty">Sin ejercicios anotados.</div>'}</div>
    <button class="main" data-act="workout">Agregar ejercicio</button>`;
  },
};
function render() {
  const t = today();
  $('#day').textContent = day === t ? 'Hoy' : day === shift(t, -1) ? 'Ayer' : parse(day).toLocaleDateString('es-UY', { weekday: 'short', day: 'numeric', month: 'short', ...(day.slice(0, 4) !== t.slice(0, 4) && { year: 'numeric' }) });
  $('#next').disabled = day >= t;
  $('#view').innerHTML = views[tab]();
  document.querySelectorAll('nav button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}

// ---------- formularios ----------
const val = v => isNum(v) ? String(v).replace('.', ',') : '';
const numField = (name, label, v) => `<label>${label}<input name="${name}" inputmode="decimal" value="${val(v)}"></label>`;
function open(title, body, onSave, onDelete) {
  sheet = { onSave, onDelete };
  $('#form').innerHTML = `<div class="top"><button type="button" class="link" data-act="close">Cancelar</button><strong>${esc(title)}</strong><button class="link"><b>Guardar</b></button></div>
    ${body}<p id="err" role="alert" hidden></p>${onDelete ? '<button type="button" class="link danger" data-act="delete">Eliminar</button>' : ''}`;
  $('#sheet').showModal();
}
class Invalid extends Error {}
function num(v, label) {
  v = v.trim();
  if (!v) return null;
  if (!/^\d+([.,]\d+)?$/.test(v)) throw new Invalid(`Revisá "${label}": tiene que ser un número.`);
  return Number(v.replace(',', '.'));
}
const field = n => $('#form').elements[n].value;
const need = (n, msg) => { const v = field(n).trim(); if (!v) throw new Invalid(msg); return v; };
const upsert = (list, item) => { const i = list.findIndex(x => x.id === item.id); i < 0 ? list.push(item) : list[i] = item; };
const drop = (k, id) => () => { db[k] = db[k].filter(x => x.id !== id); };

function guessMeal() { const h = new Date().getHours(); return h < 5 ? 'Snack' : h < 11 ? 'Desayuno' : h < 16 ? 'Almuerzo' : h < 20 ? 'Merienda' : 'Cena'; }

function setRow(s = {}) {
  return `<div class="set"><span></span><input class="reps" inputmode="numeric" aria-label="Repeticiones" value="${val(s.reps)}"><input class="kg" inputmode="decimal" aria-label="Kilos" value="${val(s.kg)}"><button type="button" data-act="delSet" aria-label="Quitar serie">×</button></div>`;
}
const renumber = () => document.querySelectorAll('#sets .set').forEach((r, i) => { r.firstElementChild.textContent = i + 1; });
function previous(name, exceptId) {
  const n = name.trim().toLowerCase();
  return db.workouts.filter(w => w.id !== exceptId && w.date <= day && w.name.toLowerCase() === n).reduce((a, w) => !a || w.date >= a.date ? w : a, null);
}

// ---------- lista para elegir (alimentos, ejercicios y deportes) ----------
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function onSearch(name, then) {
  sheet.search = name;
  const input = $('#form').elements[name];
  input.addEventListener('input', () => { drawPicker(); then?.(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } }); // Enter no guarda
}
const clearSearch = () => { $('#form').elements[sheet.search].value = ''; };
function drawPicker() {
  const food = sheet.search === 'q', typed = field(sheet.search).trim(), q = norm(typed);
  const chip = (f, g, i) => {
    const on = food && sheet.items.some(x => x.n === f.n && x.g === sheet.groups[g].name);
    return `<button type="button" class="chip ${f.f === 'si' ? 'rec' : ''}" data-act="${food ? 'pickItem' : 'pickName'}" data-id="${g}:${i}"${food ? ` aria-pressed="${on}"` : ''}>${esc(f.n)}${f.f === 'no' ? '<small class="danger"> evitar</small>' : ''}</button>`;
  };
  const all = sheet.groups.map((g, gi) => ({ g, gi, chips: g.foods.map((f, i) => ({ f, html: chip(f, gi, i) })) }));
  let html;
  if (q) {
    const hits = all.flatMap(x => x.chips).filter(c => q.split(/\s+/).every(t => norm(c.f.n).includes(t)));
    const exact = hits.some(c => norm(c.f.n) === q);
    html = !food && exact ? '' : `<div class="chips">${hits.slice(0, 12).map(c => c.html).join('')}${food && !exact ? `<button type="button" class="chip" data-act="pickCustom">+ Agregar “${esc(typed)}”</button>` : ''}</div>`;
  } else {
    const was = new Map([...document.querySelectorAll('#picker details')].map(d => [d.dataset.name, d.open]));
    const isOpen = n => was.get(n) ?? (n === 'Favoritos' || sheet.groups.length === 1);
    html = all.map(({ g, chips }) => `<details data-name="${esc(g.name)}"${isOpen(g.name) ? ' open' : ''}><summary>${esc(g.name)}</summary><div class="chips">${chips.map(c => c.html).join('')}</div></details>`).join('');
  }
  $('#picker').innerHTML = html;
}
function drawItems() {
  $('#items').innerHTML = sheet.items.length ? `<div class="card">${sheet.items.map((x, i) => `<div class="row"><span>${esc(x.n)}<small>${portions(x.q)}${x.p ? (x.p === 'libre' ? ' · libre' : ` · 1 = ${esc(x.p)}`) : ''}</small></span>
    <span class="step"><button type="button" data-act="less" data-id="${i}" aria-label="${x.q <= 0.5 ? 'Quitar' : 'Menos'} ${esc(x.n)}">${x.q <= 0.5 ? '×' : '−'}</button><button type="button" data-act="more" data-id="${i}" aria-label="Más ${esc(x.n)}">+</button></span></div>`).join('')}</div>` : '';
}
function setKind(kind) {
  sheet.kind = kind;
  const gym = kind === 'gym', base = (gym ? GYM : SPORTS).groups;
  const known = new Set(base.flatMap(g => g.foods.map(f => norm(f.n))));
  const mine = [...new Map(db.workouts.filter(w => (w.kind || 'gym') === kind && !known.has(norm(w.name))).map(w => [norm(w.name), w.name])).values()].sort();
  sheet.groups = mine.length ? [{ name: 'Agregados por mí', foods: mine.map(n => ({ n })) }, ...base] : base;
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === kind));
  $('#nameLabel').textContent = gym ? 'Ejercicio' : 'Deporte';
  $('#gym').hidden = !gym; $('#sport').hidden = gym;
  drawPicker(); showLast();
}
function showLast() {
  const p = previous(field('name'), sheet.exceptId), text = p && setsText(p);
  $('#last').hidden = !text;
  if (text) $('#last').textContent = `Última vez (${parse(p.date).toLocaleDateString('es-UY', { day: 'numeric', month: 'short' })}): ${text}`;
}

const actions = {
  prev() { day = shift(day, -1); render(); },
  next() { if (day < today()) { day = shift(day, 1); render(); } },
  today() { day = today(); render(); },
  go(id) { day = id; render(); },
  close() { $('#sheet').close(); },
  delete() { const fn = sheet.onDelete; $('#sheet').close(); removeWithUndo(fn); },
  undo() { if (undo) { db = JSON.parse(undo); save(); } },

  meal(id) {
    const m = db.meals.find(x => x.id === id), type = m ? m.type : guessMeal(), date = m ? m.date : day;
    open(m ? 'Editar comida' : 'Nueva comida', `
      <label>Momento<select name="type">${MEALS.map(t => `<option${t === type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <p id="target" class="hint" hidden></p>
      <div id="items"></div>
      <label>Elegí de la lista<input name="q" type="search" placeholder="Buscar alimento" enterkeyhint="done"></label>
      <div id="picker"></div>
      <label>O escribilo a mano<textarea name="text" rows="2">${esc(m?.text)}</textarea></label>
      <div class="duo">${numField('kcal', 'Calorías (opcional)', m?.kcal)}${numField('prot', 'Proteína en g (opcional)', m?.prot)}</div>`,
    () => {
      const text = field('text').trim();
      if (!sheet.items.length && !text) throw new Invalid('Elegí algo de la lista o escribilo a mano.');
      upsert(db.meals, { id: m?.id || uid(), date, type: field('type'), items: sheet.items, text, kcal: num(field('kcal'), 'Calorías'), prot: num(field('prot'), 'Proteína') });
    }, m && drop('meals', m.id));
    sheet.items = (m?.items || []).map(i => ({ ...i }));
    const setMoment = () => {
      const plan = db.plan || FOODS, t = plan.targets?.[field('type')];
      sheet.groups = plan.groups.filter(g => !g.moments || g.moments.includes(field('type')));
      $('#target').hidden = !t; $('#target').textContent = t ? 'Tu plan: ' + t : '';
      drawPicker();
    };
    $('#form').elements.type.addEventListener('change', setMoment);
    onSearch('q');
    setMoment(); drawItems();
  },
  pickItem(id) {
    const [g, f] = id.split(':').map(Number), group = sheet.groups[g], food = group.foods[f];
    const i = sheet.items.findIndex(x => x.n === food.n && x.g === group.name);
    if (i < 0) sheet.items.push({ n: food.n, g: group.name, p: food.p || '', q: 1 }); else sheet.items.splice(i, 1);
    clearSearch(); drawItems(); drawPicker();
  },
  pickCustom() { sheet.items.push({ n: field('q').trim(), g: '', p: '', q: 1 }); clearSearch(); drawItems(); drawPicker(); },
  less(i) { const x = sheet.items[i]; if (x.q <= 0.5) sheet.items.splice(i, 1); else x.q -= 0.5; drawItems(); drawPicker(); },
  more(i) { sheet.items[i].q += 0.5; drawItems(); },

  workout(id) {
    const w = db.workouts.find(x => x.id === id), date = w ? w.date : day;
    open(w ? 'Editar ejercicio' : 'Nuevo ejercicio', `
      <div class="seg"><button type="button" data-act="kind" data-id="gym">Gym</button><button type="button" data-act="kind" data-id="deporte">Deporte</button></div>
      <label><span id="nameLabel"></span><input name="name" placeholder="Buscá en la lista o escribilo" enterkeyhint="done" value="${esc(w?.name)}"></label>
      <div id="picker"></div>
      <p id="last" hidden></p>
      <div id="gym"><div class="set head"><span></span><span>Reps</span><span>Kg</span><span></span></div>
        <div id="sets">${(w?.sets.length ? w.sets : [{}]).map(setRow).join('')}</div>
        <button type="button" class="link" data-act="addSet">+ Serie</button>
        ${numField('min', 'Duración en minutos (opcional)', w?.min)}</div>
      <div id="sport">${numField('hours', 'Horas (ej.: 1,5)', w?.hours)}</div>
      <label>Nota (opcional)<input name="note" value="${esc(w?.note)}"></label>`,
    () => {
      const name = need('name', sheet.kind === 'gym' ? 'Elegí o escribí el ejercicio.' : 'Elegí o escribí el deporte.');
      const item = { id: w?.id || uid(), date, kind: sheet.kind, name, sets: [], min: null, hours: null, note: field('note').trim() };
      if (sheet.kind === 'gym') {
        item.sets = [...document.querySelectorAll('#sets .set')].map(r => ({ reps: num(r.querySelector('.reps').value, 'Reps'), kg: num(r.querySelector('.kg').value, 'Kg') })).filter(s => s.reps !== null || s.kg !== null);
        item.min = num(field('min'), 'Duración');
      } else {
        item.hours = num(field('hours'), 'Horas');
        if (!item.hours) throw new Invalid('Poné cuántas horas fueron.');
      }
      upsert(db.workouts, item);
    }, w && drop('workouts', w.id));
    renumber();
    sheet.exceptId = w?.id;
    onSearch('name', showLast);
    setKind(w?.kind || 'gym');
  },
  kind(id) { if (id !== sheet.kind) { $('#form').elements.name.value = ''; setKind(id); } },
  pickName(id) {
    const [g, f] = id.split(':').map(Number);
    $('#form').elements.name.value = sheet.groups[g].foods[f].n;
    document.activeElement?.blur(); drawPicker(); showLast();
  },
  addSet() {
    const l = $('#sets').lastElementChild;
    $('#sets').insertAdjacentHTML('beforeend', setRow());
    if (l) for (const c of ['.reps', '.kg']) $('#sets').lastElementChild.querySelector(c).value = l.querySelector(c).value;
    renumber();
  },
  delSet(_, el) { el.closest('.set').remove(); renumber(); },

  metric(id) {
    const m = db.metrics.find(x => x.id === id), date = day;
    const hist = Object.keys(db.values).filter(d => d !== date && isNum(db.values[d][id])).sort().reverse().slice(0, 7);
    open(m.name, `${numField('value', m.unit ? `Valor (${esc(m.unit)})` : 'Valor', db.values[date]?.[id])}
      ${hist.length ? `<h2>Últimos</h2><div class="card">${hist.map(d => `<div class="row"><span>${parse(d).toLocaleDateString('es-UY', { day: 'numeric', month: 'short' })}</span><span class="val">${fmt(db.values[d][id])} ${esc(m.unit)}</span></div>`).join('')}</div>` : ''}`,
    () => {
      const v = num(field('value'), m.name);
      if (v === null) { if (db.values[date]) delete db.values[date][id]; }
      else (db.values[date] ||= {})[id] = v;
    }, () => { drop('metrics', id)(); for (const d in db.values) delete db.values[d][id]; });
    $('[data-act=delete]').textContent = 'Eliminar este registro y su historial';
  },
  newMetric() {
    open('Nuevo registro', `<label>Nombre<input name="name" placeholder="Sueño, agua, ánimo"></label><label>Unidad (opcional)<input name="unit" placeholder="horas, litros, 1 a 10"></label>`,
      () => db.metrics.push({ id: uid(), name: need('name', 'Escribí un nombre.'), unit: field('unit').trim() }));
  },

  async export() {
    const file = new File([JSON.stringify(db, null, 2)], `gonhealth-${today()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  import() { $('#file').click(); },
};

// Suma lo que falta; si algo ya existe, gana lo que está en el celu.
function merge(d) {
  if (d.plan && !db.plan) db.plan = d.plan;
  for (const k of ['meals', 'workouts', 'metrics']) {
    const ids = new Set(db[k].map(x => x.id));
    db[k].push(...d[k].filter(x => !ids.has(x.id)));
  }
  for (const f in d.values) db.values[f] = { ...d.values[f], ...db.values[f] };
}
$('#file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  let d;
  try { d = JSON.parse(await f.text()); } catch {}
  if (d && !d.meals && validPlan(d.plan)) { db.plan = d.plan; if (save()) toast('Plan cargado'); return; }
  if (!valid(d)) return toast('Ese archivo no es una copia de GonHealth');
  merge(d);
  if (save()) toast('Copia importada');
});

document.addEventListener('click', e => {
  const b = e.target.closest('[data-tab],[data-act]');
  if (!b) { if (e.target === $('#sheet') && e.clientY < $('#sheet').getBoundingClientRect().top) $('#sheet').close(); return; }
  if (b.dataset.tab) { tab = b.dataset.tab; render(); scrollTo(0, 0); }
  else actions[b.dataset.act](b.dataset.id, b);
});
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  try { sheet.onSave(); }
  catch (x) { if (!(x instanceof Invalid)) throw x; $('#err').textContent = x.message; $('#err').hidden = false; $('#err').scrollIntoView({ block: 'nearest' }); return; }
  $('#sheet').close(); save();
});
// Si la app quedó abierta de un día para el otro, pasar a hoy.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || today() === lastToday) return;
  if (day === lastToday && !$('#sheet').open) day = today();
  lastToday = today(); render();
});

// Si hay otra pestaña abierta, no pisar lo que guardó.
addEventListener('storage', e => { if (e.key === KEY || e.key === null) { db = load(); render(); } });

// Solo en la Mac: toma el plan del archivo local (no está en el repositorio).
async function loadLocalPlan() {
  if (!['127.0.0.1', 'localhost'].includes(location.hostname)) return;
  try {
    const d = await (await fetch('mi-plan.json', { cache: 'no-store' })).json();
    if (validPlan(d.plan) && JSON.stringify(d.plan) !== JSON.stringify(db.plan)) { db.plan = d.plan; save(); }
  } catch {}
}
loadLocalPlan();

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
