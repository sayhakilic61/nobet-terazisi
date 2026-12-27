/* Nöbet Terazisi - arayüz. Metinler yalnızca textContent ile basılır; hiçbir şey cihazdan çıkmaz. */
(function () {
  'use strict';
  const N = window.Nobet, KEY = 'nobet-terazisi', $ = (id) => document.getElementById(id), W = ['week', 'end', 'holiday'];
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const SAMPLE = 'Elif | 4-8 | 0\nMert | | 3\nZeynep | 16, 17 | 1\nHasan | | 0\nDeniz | 22-26 | 2\nAyşe | 9, 10 | 0\nKerem | | 4\nSelin | 1, 2 | 1\nOkan | 12 | 0';
  const keyOf = (y, m) => y + '-' + String(m).padStart(2, '0'), page = (people) => ({ people, extra: '', lock: 0, plan: null, edited: false });
  const base = () => { const t = new Date(), m = t.getMonth() + 1, o = { year: t.getFullYear() + (m === 12 ? 1 : 0), month: (m % 12) + 1, need: 2, rest: 2, weights: { week: 1, end: 2, holiday: 3 }, months: {} }; o.months[keyOf(o.year, o.month)] = page(SAMPLE); return o; };
  const int = (v, a, b, d) => { const x = Math.round(Number(v)); return v !== '' && v !== null && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
  function read() { // bozuk kayıt sayfayı kırmasın
    const o = base(); let x; try { x = JSON.parse(localStorage.getItem(KEY)); } catch { x = null; } if (!x || typeof x !== 'object' || !x.months || typeof x.months !== 'object') return o;
    o.year = int(x.year, 2000, 2100, o.year); o.month = int(x.month, 1, 12, o.month); o.need = int(x.need, 1, 6, o.need); o.rest = int(x.rest, 0, 7, o.rest); W.forEach((k) => { o.weights[k] = int(x.weights && x.weights[k], 1, 20, o.weights[k]); });
    const months = {}; Object.keys(x.months).filter((k) => /^\d{4}-\d\d$/.test(k)).sort().slice(-KEEP).forEach((k) => {
      const v = x.months[k]; if (!v || typeof v.people !== 'string') return; const m = page(v.people.slice(0, 6000)); if (typeof v.extra === 'string') m.extra = v.extra.slice(0, 60); m.lock = int(v.lock, 0, 31, 0); m.edited = v.edited === true;
      if (Array.isArray(v.plan) && v.plan.every((d) => Array.isArray(d) && d.length <= 6 && d.every((n) => typeof n === 'string'))) m.plan = v.plan; months[k] = m; });
    if (Object.keys(months).length) o.months = months; return o;
  }
  const KEEP = 24; // saklanan ay sayısı
  let st = null, people = [], cal = [], plan = [], proven = false, trail = [], open = null, timer = 0;
  /** Görünen ayın sayfası; yoksa en yakın önceki aydan yalnız adlar ve puanlar gelir, izinler gelmez */
  function cur() {
    const k = keyOf(st.year, st.month); if (st.months[k]) return st.months[k];
    const near = Object.keys(st.months).sort().filter((x) => x < k).pop() || Object.keys(st.months).sort()[0], p = near ? N.parse(st.months[near].people, 31).people : []; st.months[k] = page(p.map((x) => `${x.name} | | ${x.carry}`).join('\n'));
    Object.keys(st.months).sort().filter((x) => x !== k).slice(0, -(KEEP - 1)).forEach((x) => { delete st.months[x]; }); return st.months[k];
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* depolama kapalı */ } }, snap = () => trail.push(JSON.stringify(st));
  const keepPlan = () => { cur().plan = plan.map((d) => d.map((p) => (p < 0 ? '' : people[p].name))); save(); }; // adla saklanır: liste sırası değişse de bozulmaz
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const dayName = (i) => `${i + 1} ${MONTHS[st.month - 1]} ${N.NAMES[cal[i].w]}`;

  /** keep: kayıtlı çizelge kurallara hâlâ uyuyorsa olduğu gibi kalır (duyurulan çizelge kendiliğinden değişmez) */
  function compute(keep) {
    const m = cur(), n = N.length(st.year, st.month), p = N.parse(m.people, n), extra = N.days(m.extra, n), notes = p.errors.map((e) => `${e.line}. satır alınmadı: ${e.why}.`).concat(extra ? [] : ['Ek tatil günleri okunamadı. Örnek: 9-11, 23']); people = p.people;
    cal = N.calendar(st.year, st.month, st.weights, extra || new Set()); open = null; m.lock = Math.min(m.lock, n);
    const at = new Map(people.map((x, i) => [x.name, i])), lost = new Set(), old = m.plan && m.plan.length === n ? m.plan.map((d) => d.map((x) => { if (x === '' || at.has(x)) return x === '' ? -1 : at.get(x); lost.add(x); return -1; })) : null;
    const fits = keep && old && !lost.size && old.every((d, i) => d.length === st.need || i < m.lock) && !N.problems(old, cal, people, st.rest).some((x) => x.d > m.lock);
    if (fits) { plan = old; proven = N.optimal(plan, cal, people); }
    else {
      const locked = old ? old.slice(0, m.lock) : [], gone = [...lost].filter((x) => m.plan.slice(0, m.lock).some((d) => d.includes(x))), s = N.solve(cal, people, st.need, st.rest, { locked }); plan = s.plan; proven = s.proven;
      if (gone.length) notes.push(`${gone.join(', ')} listede yok, sabit günlerdeki yeri boş göründü. Ayrılan kişiyi silme, kalan günlerine izin yaz.`);
      if (m.edited && m.lock < n) notes.push('Çizelge yeniden kuruldu; sabitlenmemiş günlerde elle yaptığın değişiklikler gitti.'); m.edited = m.edited && m.lock > 0;
    }
    $('msg').textContent = notes.join('\n'); keepPlan(); draw();
  }

  function draw() {
    const sum = N.summary(plan, cal, people), m = cur(), locked = plan.slice(0, m.lock), turn = N.summary(N.inTurn(cal, people, st.need, st.rest), cal, people), ok = people.length > 0;
    $('title').textContent = MONTHS[st.month - 1] + ' ' + st.year; $('undo').hidden = !trail.length;
    /* uyarı */
    $('alarm').hidden = ok && !sum.empty;
    if (!ok) { $('alarm-h').textContent = 'Ekip listesi boş'; $('alarm-p').textContent = 'Aşağıya en az bir kişi yaz.'; }
    else if (sum.empty) {
      const x = N.impossibleAfter(cal, people, st.need, st.rest, locked), M = MONTHS[st.month - 1]; $('alarm-h').textContent = `${sum.empty} nöbet boş kaldı`;
      $('alarm-p').textContent = !x ? 'Kurallara uyan bir dağıtım bulunamadı; imkânsız olduğu da ispatlanamadı. İzinleri ya da dinlenme gününü gevşetmeyi dene.'
        : x.type === 'kisi' ? `Bu kurallarla herkes yetişemez. ${M} ${x.days.join(', ')}: ${x.need} nöbet yazılmalı, ama uygun olan ${x.who.length ? 'yalnızca ' + x.who.length + ' kişi: ' + x.who.map((p) => people[p].name).join(', ') : 'kimse yok'}. ${x.days.length > 1 ? 'Dinlenme kuralı yüzünden bu günlerde kimse iki kez yazılamaz.' : ''}`
          : `Bu kurallarla herkes yetişemez. ${x.from}-${x.to} ${M} arasında ${x.need} nöbet var; izinler ve dinlenme günleriyle ekip en çok ${x.cap} nöbet tutabilir.`;
    }
    /* sayılar */
    $('s-us').textContent = sum.gap; $('s-turn').textContent = turn.gap; $('s-turn-t').textContent = turn.empty > sum.empty ? `puan olurdu, listeden sırayla yazılsa; ${turn.empty - sum.empty} nöbet de boş kalırdı` : 'puan olurdu, listeden sırayla yazılsa';
    $('proof').textContent = sum.empty ? 'Boş nöbetler dolmadan denge anlamlı değil.' : m.edited ? 'Çizelgeyi elle değiştirdin; izin ve dinlenme kuralları denetlendi.' : proven ? 'Bundan daha dengeli bir dağıtım yok: puanlar tam sayıyken inilebilecek en alt sınıra ulaşıldı.' : 'Bulunan en iyi dağıtım. Daha dengelisi olmadığı ispatlanamadı; izinler, sabitlenen günler ya da devreden puanlar tam eşitliği engelliyor olabilir.';
    /* takvim */
    const box = $('cal'), out = N.NAMES.map((x, i) => el('div', 'dow' + (i > 4 ? ' h' : ''), x)); for (let i = 0; i < cal[0].w; i++) out.push(el('div', 'pad'));
    cal.forEach((c, i) => {
      const d = el('div', 'day' + (c.kind === 'week' ? '' : ' h') + (c.kind === 'holiday' ? ' holiday' : '')), names = el('div'); d.append(el('b', '', i + 1), el('i', '', N.NAMES[c.w]));
      plan[i].forEach((p) => {
        if (p < 0) { names.append(el('span', 'none', 'BOŞ')); return; }
        const b = el('button', open && open.p === p ? (open.i === i ? 'sel' : 'same') : '', people[p].name); b.type = 'button'; b.setAttribute('aria-label', `${people[p].name}, ${dayName(i)}. Gelemiyorsa dokun.`); b.addEventListener('click', () => { open = open && open.i === i && open.p === p ? null : { i, p }; draw(); if (open) { $('cover-h').focus({ preventScroll: true }); $('cover').scrollIntoView({ block: 'nearest' }); } }); names.append(b);
      }); d.append(names); out.push(d);
    }); box.replaceChildren(...out); drawCover(); drawBars(sum);
    const who = $('who'), was = who.value; who.replaceChildren(...[['-1', 'Herkes']].concat(people.map((p, i) => [String(i), p.name])).map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); who.value = [...who.options].some((o) => o.value === was) ? was : '-1';
  }

  function drawCover() {
    $('cover').hidden = !open; if (!open) return;
    const { i, p } = open, c = N.cover(plan, cal, people, st.rest, i, p, cur().lock); $('cover-h').textContent = `${people[p].name}, ${dayName(i)} günü gelemiyor. Kim gelsin?`;
    const list = (title, items, name, none) => { const d = el('div'); d.append(el('h3', '', title)); if (!items.length) d.append(el('p', 'soft', none)); items.slice(0, 5).forEach((o) => { const b = el('button', '', name(o)); b.type = 'button'; b.append(el('span', '', `fark ${o.gap}`)); b.addEventListener('click', () => { const who = people[p].name, text = name(o); snap(); plan = N.apply(plan, i, p, o); cur().edited = true; cur().people = N.addOff(cur().people, who, i + 1); keepPlan(); fill(); compute(true); $('msg').textContent = `${text}. ${who}, ${i + 1} ${MONTHS[st.month - 1]} için izinli yazıldı.`; focusDay(i); }); d.append(b); }); return d; };
    $('cover-list').replaceChildren(list('Yerine tutsun', c.give, (o) => people[o.q].name, 'O gün izni ve dinlenmesi uygun kimse yok.'), list('Nöbetini değişsin', c.swap, (o) => `${people[o.q].name} ile ${o.e + 1} ${MONTHS[st.month - 1]} takası`, 'Kurala uyan takas yok.'));
  }

  function drawBars(sum) {
    const top = Math.max(1, ...sum.rows.map((r) => r.load)), NS = 'http://www.w3.org/2000/svg';
    $('bars').replaceChildren(...sum.rows.map((r, j) => {
      const d = el('div', 'bar'), svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${top} 1`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', `${people[j].name}: devreden ${r.carry}, hafta içi ${r.week} nöbet, hafta sonu ${r.end} nöbet, tatil ${r.holiday} nöbet, toplam ${r.load} puan`); let x = 0;
      [r.carry, r.week * st.weights.week, r.end * st.weights.end, r.holiday * st.weights.holiday].forEach((w, k) => { if (!w) return; const q = document.createElementNS(NS, 'rect'); q.setAttribute('class', 'k' + k); q.setAttribute('x', x); q.setAttribute('y', 0); q.setAttribute('width', w); q.setAttribute('height', 1); svg.append(q); x += w; });
      d.append(el('span', '', people[j].name), svg, el('b', '', r.load)); return d;
    }));
  }

  function fill() { const m = cur(); $('people').value = m.people; $('lock').value = m.lock; $('need').value = st.need; $('rest').value = st.rest; $('extra').value = m.extra; W.forEach((k) => { $('w-' + k).value = st.weights[k]; }); }
  const focusDay = (i) => { const b = $('cal').querySelectorAll('.day')[i].querySelector('button'); if (b) b.focus({ preventScroll: true }); };
  const later = () => { trail = []; clearTimeout(timer); timer = setTimeout(() => compute(), 350); };
  const move = (step) => { const m = st.month - 1 + step; st.year += Math.floor(m / 12); st.month = ((m % 12) + 12) % 12 + 1; };
  const turn = (step) => { move(step); if (st.year < 2000 || st.year > 2100) { move(-step); return; } fill(); compute(true); };
  const file = (name, type, text) => { const a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); $('done').textContent = name + ' hazırlandı.'; };
  const stamp = () => `nobet-${st.year}-${String(st.month).padStart(2, '0')}`;

  $('prev').addEventListener('click', () => turn(-1)); $('next').addEventListener('click', () => turn(1));
  $('people').addEventListener('input', () => { cur().people = $('people').value; later(); }); $('extra').addEventListener('input', () => { cur().extra = $('extra').value; later(); });
  $('need').addEventListener('change', () => { st.need = int($('need').value, 1, 6, st.need); trail = []; fill(); compute(); });
  $('lock').addEventListener('change', () => { const m = cur(), was = m.lock; m.lock = int($('lock').value, 0, cal.length, was); fill(); if (m.lock < was) compute(); else { save(); draw(); } }); $('rest').addEventListener('change', () => { st.rest = int($('rest').value, 0, 7, st.rest); trail = []; fill(); compute(); });
  W.forEach((k) => $('w-' + k).addEventListener('change', () => { st.weights[k] = int($('w-' + k).value, 1, 20, st.weights[k]); trail = []; fill(); compute(); }));
  $('cover-x').addEventListener('click', () => { const { i } = open; open = null; draw(); focusDay(i); }); $('undo').addEventListener('click', () => { st = JSON.parse(trail.pop()); fill(); compute(true); $('msg').textContent = ''; $('done').textContent = 'Son değişiklik geri alındı.'; });
  $('copy').addEventListener('click', () => { const t = $('title').textContent + ' nöbet çizelgesi\n' + plan.map((d, i) => `${i + 1} ${N.NAMES[cal[i].w]}: ${d.map((p) => (p < 0 ? 'BOŞ' : people[p].name)).join(', ')}`).join('\n'); Promise.resolve().then(() => navigator.clipboard.writeText(t)).then(() => { $('done').textContent = 'Çizelge kopyalandı.'; }, () => { $('done').textContent = 'Tarayıcı kopyalamaya izin vermedi; CSV olarak indirebilirsin.'; }); });
  $('print').addEventListener('click', () => { open = null; draw(); window.print(); });
  $('csv').addEventListener('click', () => file(stamp() + '.csv', 'text/csv;charset=utf-8', N.csv(plan, cal, people, st.year, st.month)));
  $('ics').addEventListener('click', () => file(stamp() + '.ics', 'text/calendar;charset=utf-8', N.ics(plan, cal, people, st.year, st.month, Number($('who').value))));
  $('carry').addEventListener('click', () => { if (!people.length || (st.year === 2100 && st.month === 12)) return; snap(); const lines = N.carryOver(plan, cal, people, st.rest); move(1); const m = cur(), had = new Map(N.parse(m.people, 31).people.map((p) => [p.name, p.off]));
    m.people = lines; people.forEach((p) => (had.get(p.name) || []).forEach((d) => { m.people = N.addOff(m.people, p.name, d); })); fill(); compute(true); $('done').textContent = 'Puanlar devredildi. Yeni ayın izinlerini ekip listesine yaz.'; });
  $('reset').addEventListener('click', () => { snap(); st = base(); fill(); compute(); $('done').textContent = 'Örnek ekip yüklendi, adlar uydurmadır. Kendi listene dönmek için Geri al.'; });
  st = read(); fill(); compute(true);
})();
