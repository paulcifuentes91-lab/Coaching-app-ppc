/* node scripts/seguimiento-lib.test.js  → prueba la lógica con datos inventados (sin Firebase). */
const assert = require('assert');
const L = require('./seguimiento-lib');
const ahora = new Date('2026-12-14T12:00:00Z'); // lunes 14-12-2026, 09:00 en Chile
const base = (extra) => Object.assign({ contacto: { nombre: 'Ana Prueba', zonaHoraria: 'America/Santiago' }, plan: { startDate: '2026-11-01', days: [{}, {}, {}, {}] } }, extra);

assert.strictEqual(L.esLunes('America/Santiago', ahora), true);
assert.strictEqual(L.diasEntre('2026-12-01', '2026-12-14'), 13);

// inactividad
let d = base({ trainingChecks: { '2026-12-06-w1-d1-0-0': true } });
let r = L.evaluarAtleta('a', d, null, ahora); assert.ok(r.motivos.some(m => /sin actividad hace 8 días/.test(m.txt) && m.p === 0));
d = base({ trainingChecks: { '2026-12-12-w1-d1-0-0': true } });
r = L.evaluarAtleta('a', d, null, ahora); assert.strictEqual(r.motivos.length, 0);
// aún no empieza → se ignora
r = L.evaluarAtleta('a', base({ plan: { startDate: '2026-12-20' } }), null, ahora); assert.strictEqual(r, null);
// pausa (dato privado) → se ignora
r = L.evaluarAtleta('a', base({}), { contacto: { estado: 'pausa' } }, ahora); assert.strictEqual(r, null);
// vencimiento
d = base({ trainingChecks: { '2026-12-13-x': true }, plan: { startDate: '2026-11-01', accessExpiresAt: '2026-12-17', days: [{}] } });
assert.strictEqual(L.diasParaVencer(d, 'America/Santiago', ahora), 3);
r = L.evaluarAtleta('a', d, null, ahora); assert.ok(r.motivos.some(m => m.txt === 'plan vence en 3 días'));
d.plan.accessExpiresAt = '2026-12-10'; r = L.evaluarAtleta('a', d, null, ahora); assert.ok(r.motivos.some(m => /vencido hace 4 días/.test(m.txt)));
d.plan.accessExpiresAt = ''; assert.strictEqual(L.diasParaVencer(d, 'America/Santiago', ahora), null);
// chequeo
d = base({ trainingChecks: { '2026-12-13-x': true }, plan: { startDate: '2026-11-01', checkDate: '2026-12-15', days: [{}] } });
r = L.evaluarAtleta('a', d, null, ahora); assert.ok(r.motivos.some(m => m.txt === 'chequeo en 1 día'));
d.plan.checkDate = '2026-12-10'; r = L.evaluarAtleta('a', d, null, ahora); assert.ok(r.motivos.some(m => /chequeo sin ingresar hace 4 días/.test(m.txt)));
d.progressLog = [{ date: '2026-12-10', weight: 70 }]; r = L.evaluarAtleta('a', d, null, ahora); assert.ok(!r.motivos.some(m => /chequeo sin ingresar/.test(m.txt)));
// cumplimiento semanal
d = base({ trainingChecks: { '2026-12-09-a': true, '2026-12-10-a': true, '2026-12-12-a': true, '2026-12-01-a': true } });
assert.deepStrictEqual(L.cumplimientoSemana(d, ahora), { entrenos: 3, objetivo: 4 });
// resumen
const ev = [{ id: 'a', nombre: 'Ana Prueba', motivos: [{ p: 1, txt: 'plan vence en 3 días' }] }, { id: 'b', nombre: 'Beto X', motivos: [{ p: 0, txt: 'sin actividad hace 9 días' }] }, { id: 'c', nombre: 'Cami', motivos: [] }];
let m = L.armarResumenCoach(ev, { lunes: false }); assert.ok(m.title.includes('2 atletas') && m.body.startsWith('Beto (sin actividad hace 9 días)'));
m = L.armarResumenCoach(ev, { lunes: true, semana: { cumplen: 5, total: 8 } }); assert.ok(m.body.startsWith('Semana: 5 de 8'));
assert.strictEqual(L.armarResumenCoach([{ id: 'c', nombre: 'Cami', motivos: [] }], { lunes: false }), null);
console.log('OK · todas las pruebas pasaron');
