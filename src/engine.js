/*
 * Nöbet Terazisi - çizelge motoru
 * Her günün bir puanı vardır (hafta içi, hafta sonu, tatil). Amaç: kimse izinliyken ya da dinlenmeden yazılmadan,
 * geçen aydan devreden puanla birlikte yükün karelerinin toplamını en küçük yapmak.
 * Mümkün değilse tahmin yürütmez: hangi günlerde kaç kişinin yetmediğini ispatıyla söyler.
 * Saf fonksiyonlar: DOM yok, ağ yok, bağımlılık yok. Aynı girdi hep aynı çizelgeyi verir.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Nobet = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX_PEOPLE = 40, FIXED = ['1-1', '4-23', '5-1', '5-19', '7-15', '8-30', '10-29']; // 2429 sayılı Kanun'daki tarihi sabit günler
  const length = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const weekday = (y, m, d) => (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 0 = pazartesi

  /** "3-7, 15" -> {3,4,5,6,7,15}; okunamayan parça null döndürür */
  function days(text, n) {
    const out = new Set();
    for (const part of String(text || '').split(/[,;\s]+/).filter(Boolean)) {
      const m = /^(\d{1,2})(?:[-–](\d{1,2}))?$/.exec(part); if (!m) return null;
      const a = Number(m[1]), b = Number(m[2] || m[1]); if (a < 1 || b < a || a > 31 || b > 31) return null;
      for (let d = a; d <= b && d <= n; d++) out.add(d);
    }
    return out;
  }
  /** Satır: Ad | izinli günler | devreden puan */
  function parse(text, n) {
    const people = [], errors = [], seen = new Set();
    String(text).split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      const [name, off, carry] = line.split('|').map((s) => s.trim()), o = days((off || '').replace(/\s*[-–]\s*/g, '-'), n), c = carry ? Number(carry.replace(',', '.')) : 0, key = name.toLocaleLowerCase('tr');
      if (!name || !o || !Number.isInteger(c) || c < 0 || c > 999) errors.push({ line: i + 1, why: !name ? 'ad yok' : !o ? 'izin günleri okunamadı' : 'devreden puan 0 ya da pozitif tam sayı olmalı' });
      else if (seen.has(key)) errors.push({ line: i + 1, why: 'aynı ad ikinci kez yazılmış' });
      else if (people.length >= MAX_PEOPLE) errors.push({ line: i + 1, why: `en fazla ${MAX_PEOPLE} kişi` });
      else { seen.add(key); people.push({ name: name.slice(0, 60), off: o, carry: c }); }
    });
    return { people, errors };
  }
  /** Ayın günleri: puan ve türüyle */
  function calendar(year, month, weights, holidays = new Set()) {
    return Array.from({ length: length(year, month) }, (_, i) => {
      const d = i + 1, w = weekday(year, month, d), kind = holidays.has(d) || FIXED.includes(month + '-' + d) ? 'holiday' : w > 4 ? 'end' : 'week';
      return { d, w, kind, pts: weights[kind] };
    });
  }

  /** Kısa pencerede kimse iki kez yazılamaz: slot-kişi eşlemesi eksikse Hall tanığını, uzun aralıkta kapasite açığını döndürür */
  function impossible(cal, people, need, rest) {
    const n = cal.length, free = people.map((p) => cal.map((c) => !p.off.has(c.d)));
    for (let L = 1; L <= Math.min(rest + 1, n); L++) for (let a = 0; a + L <= n; a++) {
      const slots = Array.from({ length: L * need }, (_, i) => a + Math.floor(i / need)), owner = new Array(people.length).fill(-1);
      for (let s = 0; s < slots.length; s++) {
        const seen = new Set(), used = new Set([s]);
        const go = (x) => { used.add(x); for (let p = 0; p < people.length; p++) if (free[p][slots[x]] && !seen.has(p)) { seen.add(p); if (owner[p] < 0 || go(owner[p])) { owner[p] = x; return true; } } return false; };
        if (!go(s)) { const ds = [...new Set([...used].map((x) => slots[x]))].sort((x, y) => x - y); return { type: 'kisi', days: ds.map((x) => cal[x].d), need: ds.length * need, who: people.map((_, p) => p).filter((p) => ds.some((d) => free[p][d])) }; }
      }
    }
    for (let L = 1; L <= n; L++) for (let a = 0; a + L <= n; a++) {
      let cap = 0; free.forEach((f) => { for (let d = a; d < a + L; d++) if (f[d]) { cap++; d += rest; } });
      if (cap < L * need) return { type: 'kapasite', from: cal[a].d, to: cal[a + L - 1].d, need: L * need, cap };
    }
    return null;
  }

  /** Puanlar tam sayıyken hiçbir çizelgenin altına inemeyeceği kareler toplamı: puanı hep en hafif kişiye dökmek */
  function floor(carry, total) { const a = carry.slice(); for (let i = 0; i < total; i++) { let k = 0; for (let j = 1; j < a.length; j++) if (a[j] < a[k]) k = j; a[k]++; } return a.reduce((s, x) => s + x * x, 0); }
  function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function summary(plan, cal, people) {
    const rows = people.map((p) => ({ carry: p.carry, week: 0, end: 0, holiday: 0, pts: 0, n: 0 })); let empty = 0;
    plan.forEach((day, i) => day.forEach((p) => { if (p < 0) { empty++; return; } const r = rows[p]; r[cal[i].kind]++; r.pts += cal[i].pts; r.n++; }));
    rows.forEach((r) => { r.load = r.carry + r.pts; });
    const l = rows.map((r) => r.load); return { rows, empty, gap: l.length ? Math.max(...l) - Math.min(...l) : 0, sq: l.reduce((s, x) => s + x * x, 0) };
  }
  /** Kural denetimi: çizelge elle değiştirildiğinde de kullanılır */
  function problems(plan, cal, people, rest) {
    const out = [], last = new Array(people.length).fill(-99);
    plan.forEach((day, i) => { new Set(day).size === day.length || day.filter((p) => p >= 0).length === new Set(day.filter((p) => p >= 0)).size || out.push({ d: i + 1, why: 'aynı kişi iki kez' }); day.forEach((p) => { if (p < 0) return; if (people[p].off.has(i + 1)) out.push({ d: i + 1, p, why: 'izinli' }); if (i - last[p] <= rest) out.push({ d: i + 1, p, why: 'dinlenmemiş' }); }); day.forEach((p) => { if (p >= 0) last[p] = i; }); });
    return out;
  }
  const canTake = (plan, cal, people, rest, p, i, skip = -1) => { if (people[p].off.has(i + 1)) return false; for (let e = Math.max(0, i - rest); e <= Math.min(plan.length - 1, i + rest); e++) if (e !== skip && plan[e].includes(p)) return false; return true; };

  /** Karşılaştırma: listeden sırayla yazmak, uygun olmayanı atlamak */
  function inTurn(cal, people, need, rest, locked = []) {
    const plan = cal.map((_, i) => (locked[i] || []).slice()); let k = 0;
    cal.forEach((_, i) => { if (i >= locked.length) for (let s = 0; s < need; s++) { let j = 0; while (j < people.length && !canTake(plan, cal, people, rest, (k + j) % people.length, i)) j++; if (j < people.length) { const p = (k + j) % people.length; plan[i].push(p); k = p + 1; } else plan[i].push(-1); } });
    return plan;
  }

  const optimal = (plan, cal, people) => { const s = summary(plan, cal, people); return !s.empty && s.sq === floor(people.map((p) => p.carry), s.rows.reduce((t, r) => t + r.pts, 0)); };
  /** Sabitlenen günlerden sonrası için imkânsızlık: sınırdaki nöbetçilerin dinlenmesi izin gibi sayılır */
  function impossibleAfter(cal, people, need, rest, locked) {
    const L = locked.length, tail = people.map((p, j) => { const off = new Set(p.off); locked.forEach((d, i) => { if (d.includes(j)) for (let e = i + 1; e <= i + rest; e++) off.add(e + 1); }); return { ...p, off }; });
    return impossible(cal.slice(L), tail, need, rest);
  }

  /** Benzetimli tavlama. Bedel sırası: boş kalan yer > yük karesi > ağır gün karesi > sık nöbet. */
  function solve(cal, people, need, rest, opts) {
    const { tries = 4, steps = 60000, locked = [] } = opts || {}, N = people.length, D = cal.length, F = locked.length, // ilk F gün duyurulmuştur, dokunulmaz
      heavy = cal.map((c) => (c.kind === 'week' ? 0 : 1));
    const blank = () => cal.map((_, i) => (i < F ? locked[i].slice() : new Array(need).fill(-1)));
    if (!N || F >= D) return { plan: blank(), proven: N > 0 && optimal(blank(), cal, people) };
    const E = 1e6, A = 60, B = 6, rnd = random(D * 7919 + N * 104729 + need * 31 + rest); let best = null;
    for (let t = 0; t < tries; t++) {
      const plan = t ? blank() : inTurn(cal, people, need, rest, locked), on = people.map(() => new Uint8Array(D)), load = people.map((p) => p.carry), h = new Array(N).fill(0); let empty = 0;
      plan.forEach((day, i) => day.forEach((p) => { if (p < 0) empty++; else { on[p][i] = 1; load[p] += cal[i].pts; h[p] += heavy[i]; } }));
      const near = (p, i) => { let c = 0; const a = i - rest - 1, b = i + rest + 1; if (a >= 0 && on[p][a]) c++; if (b < D && on[p][b]) c++; return c; };
      const put = (p, i, s) => { const d = A * (2 * load[p] * cal[i].pts + cal[i].pts ** 2) + B * heavy[i] * (2 * h[p] + 1) + near(p, i) - E; plan[i][s] = p; on[p][i] = 1; load[p] += cal[i].pts; h[p] += heavy[i]; empty--; return d; };
      const cut = (i, s) => { const p = plan[i][s]; plan[i][s] = -1; on[p][i] = 0; load[p] -= cal[i].pts; h[p] -= heavy[i]; empty++; return E - A * (2 * load[p] * cal[i].pts + cal[i].pts ** 2) - B * heavy[i] * (2 * h[p] + 1) - near(p, i); };
      let cost = empty * E + load.reduce((s, x) => s + A * x * x, 0) + h.reduce((s, x) => s + B * x * x, 0); on.forEach((o) => { for (let i = 0; i + rest + 1 < D; i++) if (o[i] && o[i + rest + 1]) cost++; });
      const keep = () => { if (!best || cost < best.cost - 1e-9) best = { cost, empty, plan: plan.map((x) => x.slice()) }; }; keep();
      for (let k = 0; k < steps; k++) {
        const T = 900 * (1 - k / steps) ** 2 + 0.3, i = F + Math.floor(rnd() * (D - F)), s = Math.floor(rnd() * need), p = Math.floor(rnd() * N); if (on[p][i] || people[p].off.has(i + 1)) continue;
        let held = false; for (let e = Math.max(0, i - rest); e < F; e++) if (on[p][e]) held = true; if (held) continue;
        const undo = []; let delta = 0; const old = plan[i][s];
        const take = (x, y) => { undo.push([x, y, plan[x][y]]); delta += cut(x, y); }, give = (q, x, y) => { undo.push([x, y, -1]); delta += put(q, x, y); };
        if (old >= 0) take(i, s);
        const freed = []; for (let e = Math.max(0, i - rest); e <= Math.min(D - 1, i + rest); e++) if (on[p][e]) { const y = plan[e].indexOf(p); take(e, y); freed.push([e, y]); }
        give(p, i, s);
        if (!freed.length && old >= 0 && rnd() < 0.5) { const mine = []; for (let e = F; e < D; e++) if (e !== i && on[p][e]) mine.push(e); if (mine.length) { const e = mine[Math.floor(rnd() * mine.length)], y = plan[e].indexOf(p); take(e, y); freed.push([e, y]); } }
        for (const [e, y] of freed) { // boşalan yere önce çıkan kişi, sonra en hafif uygun kişi
          let q = -1; if (old >= 0 && canTake(plan, cal, people, rest, old, e)) q = old; else for (let c = 0; c < N; c++) if (c !== p && canTake(plan, cal, people, rest, c, e) && (q < 0 || load[c] < load[q])) q = c;
          if (q >= 0) give(q, e, y);
        }
        if (delta <= 0 || rnd() < Math.exp(-delta / (delta >= E / 2 ? 2.5e5 * (1 - k / steps) + 1 : T))) { cost += delta; if (delta < 0) keep(); }
        else while (undo.length) { const [x, y, q] = undo.pop(); if (q < 0) cut(x, y); else put(q, x, y); }
      }
    }
    const plan = best.plan.map((x, i) => (i < F ? x : x.slice().sort((a, b) => (a < 0) - (b < 0) || a - b)));
    return { plan, proven: optimal(plan, cal, people) };
  }

  /** p kişisi i. gün gelemiyor: tek başına yerine geçebilecekler ve karşılıklı takaslar, en adil sonuçtan başlayarak */
  function cover(plan, cal, people, rest, i, p, locked = 0) {
    const now = summary(plan, cal, people).rows, give = [], swap = [], after = (ch) => { const l = now.map((r, j) => r.load + (ch[j] || 0)); return { gap: Math.max(...l) - Math.min(...l), sq: l.reduce((s, x) => s + x * x, 0) }; };
    people.forEach((_, q) => {
      if (q === p || plan[i].includes(q)) return;
      if (canTake(plan, cal, people, rest, q, i)) give.push({ q, ...after({ [p]: -cal[i].pts, [q]: cal[i].pts }) });
      plan.forEach((day, e) => { if (e === i || e < locked || !day.includes(q) || day.includes(p)) return; if (canTake(plan, cal, people, rest, q, i, e) && canTake(plan, cal, people, rest, p, e, i)) { const x = cal[i].pts - cal[e].pts; swap.push({ q, e, ...after({ [p]: -x, [q]: x }) }); } });
    });
    const by = (a, b) => a.sq - b.sq || (a.e === undefined ? 0 : Math.abs(a.e - i) - Math.abs(b.e - i)) || a.q - b.q; return { give: give.sort(by), swap: swap.sort(by) };
  }
  const apply = (plan, i, p, c) => plan.map((day, x) => day.map((q) => (x === i && q === p ? c.q : x === c.e && q === c.q ? p : q)));

  /** Sonraki ay: devreden puan (en az olan sıfırlanır) ve ay sonunda nöbet tutanların zorunlu dinlenme günleri */
  function carryOver(plan, cal, people, rest) {
    const { rows } = summary(plan, cal, people), low = Math.min(...rows.map((r) => r.load));
    return people.map((p, j) => { let last = -99; plan.forEach((d, i) => { if (d.includes(j)) last = i; }); const until = last + rest - cal.length + 1; return `${p.name} | ${until > 0 ? (until > 1 ? '1-' + until : '1') : ''} | ${rows[j].load - low}`; }).join('\n');
  }

  /** Kişinin satırına izin günü ekler: bir kez "gelemiyor" denen kişi o güne yeniden yazılmasın */
  function addOff(text, name, d) {
    const key = name.toLocaleLowerCase('tr');
    return text.split(/\r?\n/).map((line) => { const f = line.split('|').map((s) => s.trim()); if (f[0].slice(0, 60).toLocaleLowerCase('tr') !== key) return line; const o = days((f[1] || '').replace(/\s*[-–]\s*/g, '-'), 31); if (!o || o.has(d)) return line; return `${f[0]} | ${f[1] ? f[1] + ', ' : ''}${d} | ${f[2] || 0}`; }).join('\n');
  }

  const cell = (s) => { let x = String(s); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return /[";\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  const NAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'], two = (x) => String(x).padStart(2, '0');
  const csv = (plan, cal, people, year, month) => '\ufeff' + [['Tarih', 'Gün', 'Puan', ...Array.from({ length: Math.max(...plan.map((d) => d.length)) }, (_, i) => 'Nöbetçi ' + (i + 1))], ...plan.map((d, i) => [`${two(i + 1)}.${two(month)}.${year}`, NAMES[cal[i].w], cal[i].pts, ...d.map((p) => (p < 0 ? 'BOŞ' : people[p].name))])].map((r) => r.map(cell).join(';')).join('\r\n');
  /** RFC 5545: metin kaçışı ve 75 sekizlik satır katlama */
  function ics(plan, cal, people, year, month, only = -1) {
    const esc = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/[\r\n]+/g, ' '), enc = new TextEncoder(), date = (i) => { const d = new Date(Date.UTC(year, month - 1, i + 1)); return d.getUTCFullYear() + two(d.getUTCMonth() + 1) + two(d.getUTCDate()); };
    const fold = (s) => { let out = '', n = 0; for (const c of s) { const b = enc.encode(c).length; if (n + b > 75) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nobet Terazisi//TR', 'CALSCALE:GREGORIAN'];
    plan.forEach((day, i) => day.forEach((p, s) => { if (p < 0 || (only >= 0 && p !== only)) return; L.push('BEGIN:VEVENT', `UID:${date(i)}-${s}-${p}@nobet-terazisi`, `DTSTAMP:${date(0)}T000000Z`, `DTSTART;VALUE=DATE:${date(i)}`, `DTEND;VALUE=DATE:${date(i + 1)}`, 'SUMMARY:' + esc('Nöbet: ' + people[p].name), 'TRANSP:TRANSPARENT', 'END:VEVENT'); }));
    return L.concat('END:VCALENDAR').map(fold).join('\r\n') + '\r\n';
  }
  return { parse, days, calendar, impossible, impossibleAfter, optimal, addOff, solve, inTurn, summary, problems, cover, apply, carryOver, csv, ics, floor, length, NAMES, MAX_PEOPLE };
});
