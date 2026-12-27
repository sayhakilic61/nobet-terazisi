'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const N = require('../src/engine.js');

const W = { week: 1, end: 2, holiday: 3 };
let seed = 5; const r = (n) => (seed = (seed * 48271) % 2147483647) % n;
const team = (n, days, offs) => Array.from({ length: n }, (_, i) => ({ name: 'K' + i, carry: r(4), off: new Set(Array.from({ length: r(offs + 1) }, () => 1 + r(days))) }));
/** Bütün çizelgeleri dener: önce en az boş yer, sonra en küçük kareler toplamı */
function brute(cal, people, need, rest) {
  let best = [Infinity, Infinity]; const load = people.map((p) => p.carry), last = people.map(() => -99);
  const go = (i, s, from, empty) => {
    if (empty > best[0]) return;
    if (i === cal.length) { const sq = load.reduce((a, x) => a + x * x, 0); if (empty < best[0] || sq < best[1]) best = [empty, sq]; return; }
    const next = s + 1 === need ? [i + 1, 0, 0] : [i, s + 1];
    for (let p = from; p < people.length; p++) { if (people[p].off.has(i + 1) || i - last[p] <= rest) continue; const l = last[p]; last[p] = i; load[p] += cal[i].pts; go(next[0], next[1], next.length === 3 ? 0 : p + 1, empty); last[p] = l; load[p] -= cal[i].pts; }
    go(next[0], next[1], next.length === 3 ? 0 : people.length, empty + 1);
  };
  go(0, 0, 0, 0); return best;
}

test('takvim: gün adları, sabit tatiller ve 29 Şubat', () => {
  const j = N.calendar(2027, 1, W); assert.equal(j.length, 31); assert.equal(N.NAMES[j[0].w], 'Cuma'); assert.equal(j[0].kind, 'holiday'); assert.equal(j[1].kind, 'end'); assert.equal(j[3].kind, 'week');
  assert.equal(N.length(2028, 2), 29); assert.equal(N.length(2027, 2), 28); assert.equal(N.calendar(2027, 3, W, new Set([9]))[8].pts, 3);
});
test('okuma: aralık, boşluk ve devreden puan; hatalı satır nedeniyle bildirilir', () => {
  const { people, errors } = N.parse('Elif | 3 - 5, 9 | 2\nMert\n| 3\nCan | mart\nelif\nSu | | -1\nAda | 30-31', 28);
  assert.deepEqual([...people[0].off], [3, 4, 5, 9]); assert.equal(people[0].carry, 2); assert.deepEqual(people.map((p) => p.name), ['Elif', 'Mert', 'Ada']); assert.deepEqual(errors.map((e) => e.line), [3, 4, 5, 6]); assert.equal(people[2].off.size, 0);
});
test('en iyi çözüm: 250 küçük örnekte kaba kuvvetle aynı (boş yer ve kareler toplamı)', () => {
  for (let k = 0; k < 250; k++) {
    const D = 4 + r(4), need = 1 + r(2), rest = r(3), people = team(2 + r(4), D, 3), cal = N.calendar(2027, 1 + r(12), W).slice(r(7)).slice(0, D).map((c, i) => ({ ...c, d: i + 1 }));
    const s = N.solve(cal, people, need, rest, { tries: 3, steps: 6000 }), got = N.summary(s.plan, cal, people), b = brute(cal, people, need, rest);
    assert.deepEqual(N.problems(s.plan, cal, people, rest), []); assert.deepEqual([got.empty, got.sq], b, `örnek ${k}`); if (s.proven) assert.equal(got.sq, b[1]);
  }
});
test('imkânsızlık ispatı: "olmaz" dediği 0 yanlış alarm; gösterdiği açık elle sayılınca doğru', () => {
  let said = 0, real = 0;
  for (let k = 0; k < 400; k++) {
    const D = 4 + r(4), need = 1 + r(2), rest = r(3), people = team(2 + r(4), D, 4), cal = N.calendar(2027, 2, W).slice(0, D), x = N.impossible(cal, people, need, rest), empty = brute(cal, people, need, rest)[0] > 0;
    if (empty) real++; if (!x) continue; said++; assert.ok(empty, 'yanlış alarm');
    if (x.type === 'kisi') { assert.equal(x.need, x.days.length * need); assert.ok(x.who.length < x.need); people.forEach((p, i) => assert.equal(x.who.includes(i), x.days.some((d) => !p.off.has(d)))); assert.ok(x.days.at(-1) - x.days[0] <= rest); } else assert.ok(x.cap < x.need);
  }
  assert.ok(said > 50); assert.ok(said / real > 0.9, `imkânsız ${real} örnekten ${said} tanesi açıklandı`);
});
test('tam ay: 60 rastgele ekipte kurallar çiğnenmez, sırayla yazmaktan hiç kötü olmaz', () => {
  for (let k = 0; k < 60; k++) {
    const m = 1 + r(12), need = 1 + r(2), rest = 1 + r(2), people = team(7 + r(8), 28, 5), cal = N.calendar(2027, m, W), s = N.solve(cal, people, need, rest, { tries: 1, steps: 20000 }), a = N.summary(s.plan, cal, people), b = N.summary(N.inTurn(cal, people, need, rest), cal, people);
    assert.deepEqual(N.problems(s.plan, cal, people, rest), []); assert.ok(a.empty < b.empty || (a.empty === b.empty && a.sq <= b.sq)); assert.equal(s.plan.length, cal.length);
  }
});
test('sabit günler: 80 örnekte duyurulan günlere dokunulmaz, kalanı kaba kuvvetle aynı iyilikte', () => {
  for (let k = 0; k < 80; k++) {
    const D = 5 + r(3), need = 1 + r(2), rest = r(3), F = 1 + r(3), people = team(3 + r(3), D, 1), cal = N.calendar(2027, 3, W).slice(0, D), first = N.solve(cal, people, need, rest, { tries: 1, steps: 3000 }).plan.slice(0, F);
    people[0].off.add(F + 1); first.forEach((d, i) => d.forEach((p) => p >= 0 && people[p].off.delete(i + 1)));
    const s = N.solve(cal, people, need, rest, { tries: 3, steps: 6000, locked: first }), got = N.summary(s.plan, cal, people); assert.deepEqual(s.plan.slice(0, F), first); assert.deepEqual(N.problems(s.plan, cal, people, rest), []);
    const tail = people.map((p, j) => { const off = new Set(); let carry = p.carry; first.forEach((d, i) => { if (d.includes(j)) { carry += cal[i].pts; for (let e = i + 1; e <= i + rest; e++) off.add(e + 1 - F); } }); p.off.forEach((d) => off.add(d - F)); return { carry, off }; }), b = brute(cal.slice(F), tail, need, rest);
    const lost = first.flat().filter((p) => p < 0).length; assert.deepEqual([got.empty - lost, got.sq], b, `örnek ${k}`); if (N.impossibleAfter(cal, people, need, rest, first)) assert.ok(b[0] > 0);
  }
});
test('gelemeyen kişi: satırına izin eklenir, puanı ve öbür satırlar bozulmaz, ikinci kez eklenmez', () => {
  const t = N.addOff('Elif | 3 - 5 | 2\nMert', 'Elif', 9); assert.equal(t, 'Elif | 3 - 5, 9 | 2\nMert'); assert.equal(N.addOff(t, 'Elif', 4), t); assert.equal(N.addOff('Mert', 'Mert', 1), 'Mert | 1 | 0'); assert.deepEqual([...N.parse(t, 31).people[0].off], [3, 4, 5, 9]);
});
test('en büyük ekip: 40 kişi, günde 6 nöbetçi makul sürede ve kurallı', () => { const p = team(40, 28, 5), c = N.calendar(2027, 7, W), t = Date.now(), s = N.solve(c, p, 6, 2); assert.ok(Date.now() - t < 5000); assert.deepEqual(N.problems(s.plan, c, p, 2), []); assert.equal(N.summary(s.plan, c, p).empty, 0); });
test('aynı girdi aynı çizelgeyi verir', () => { const p = team(9, 28, 4), c = N.calendar(2027, 1, W); assert.deepEqual(N.solve(c, p, 2, 1), N.solve(c, p, 2, 1)); });
test('devreden puan: geçen ay çok tutan bu ay az tutar', () => {
  const people = [0, 0, 0, 12].map((carry, i) => ({ name: 'K' + i, carry, off: new Set() })), c = N.calendar(2027, 2, W), s = N.summary(N.solve(c, people, 1, 1).plan, c, people); assert.ok(s.rows[3].pts < s.rows[0].pts); assert.ok(s.gap <= 1);
});
test('yerine kim gelir: her öneri uygulanınca kural çiğnenmez, söylenen fark çıkan farkla aynı', () => {
  let n = 0;
  for (let k = 0; k < 20; k++) {
    const people = team(8, 28, 4), c = N.calendar(2027, 4, W), rest = 1 + r(2), plan = N.solve(c, people, 1, rest, { tries: 1, steps: 8000 }).plan, i = r(30), p = plan[i][0]; if (p < 0) continue;
    const { give, swap } = N.cover(plan, c, people, rest, i, p);
    for (const o of [...give, ...swap]) { n++; const next = N.apply(plan, i, p, o); assert.deepEqual(N.problems(next, c, people, rest), []); assert.ok(!next[i].includes(p)); assert.equal(N.summary(next, c, people).gap, o.gap); }
  }
  assert.ok(n > 100);
});
test('gelecek ay: puan devreder, ay sonunda nöbet tutan ilk günlerde dinlenir', () => {
  const people = ['A', 'B', 'C'].map((name) => ({ name, carry: 0, off: new Set() })), c = N.calendar(2027, 2, W), plan = c.map((_, i) => [i % 3]), next = N.parse(N.carryOver(plan, c, people, 2), 31);
  assert.deepEqual(next.errors, []); assert.deepEqual([...next.people[0].off], [1, 2]); assert.deepEqual([...next.people[2].off], [1]); assert.equal(next.people[1].off.size, 0); assert.equal(Math.min(...next.people.map((p) => p.carry)), 0);
});
test('CSV: formül enjeksiyonu etkisiz, noktalı virgül ve tırnak korunur', () => {
  const people = [{ name: '=HYPERLINK("x")', carry: 0, off: new Set() }, { name: 'Ali; Veli', carry: 0, off: new Set() }], c = N.calendar(2027, 2, W).slice(0, 2), t = N.csv([[0], [1]], c, people, 2027, 2); assert.ok(t.includes(`"'=HYPERLINK(""x"")"`)); assert.ok(t.includes('"Ali; Veli"')); assert.ok(t.includes('01.02.2027;Pazartesi;1'));
});
test('takvim dosyası: satırlar 75 sekizliği aşmaz, ad içindeki satır sonu yeni alan açamaz, ay sonu taşar', () => {
  const people = [{ name: 'Çiğdem, ' + 'ş'.repeat(50) + '\r\nBEGIN:VALARM', carry: 0, off: new Set() }], c = N.calendar(2027, 2, W), t = N.ics(c.map(() => [0]), c, people, 2027, 2);
  assert.ok(t.split('\r\n').every((l) => Buffer.byteLength(l) <= 75)); assert.doesNotMatch(t, /\r\nBEGIN:VALARM/); assert.match(t, /DTEND;VALUE=DATE:20270301/); assert.equal(t.match(/BEGIN:VEVENT/g).length, 28); assert.match(t, /Çiğdem\\,/);
});
test('kenar: kimse yokken ve tek kişiyle çökmez', () => { const c = N.calendar(2027, 2, W); assert.equal(N.summary(N.solve(c, [], 1, 1).plan, c, []).empty, 28); const one = [{ name: 'A', carry: 0, off: new Set() }]; assert.equal(N.summary(N.solve(c, one, 1, 1).plan, c, one).empty, 14); assert.equal(N.impossible(c, one, 1, 1).type, 'kisi'); });
test('güvenlik: ağ yok, dış kaynak yok, HTML enjeksiyon kapısı yok', () => {
  const at = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), html = at('index.html');
  assert.match(html, /default-src 'none'/); assert.match(html, /connect-src 'none'/); assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|(src|href)="(https?:)?\/\/|\son\w+=/);
  assert.doesNotMatch(at('src/app.js') + at('src/engine.js'), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
});
