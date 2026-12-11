/* PPC · Seguimiento automático (funciones puras, sin acceso a Firebase) · v1
   Lo usa scripts/recordatorios.js para:
     1) el resumen diario al coach ("a quién escribirle hoy")  → armarResumenCoach()
     2) el resumen semanal del coach (los lunes)                → estadisticaSemanal()
     3) el aviso de renovación al atleta (7, 3, 1 y 0 días)     → diasParaVencer()
   No lee ni escribe nada: recibe los datos ya traídos. Se prueba con scripts/seguimiento-lib.test.js. */

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function fechaLocal(tz, date) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const g = t => p.find(x => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}
function diasEntre(a, b) { // b - a, en días enteros
  const x = a.split('-').map(Number), y = b.split('-').map(Number);
  return Math.round((Date.UTC(y[0], y[1] - 1, y[2]) - Date.UTC(x[0], x[1] - 1, x[2])) / 86400000);
}
function esLunes(tz, date) { return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date) === 'Mon'; }

/* Todas las fechas (YYYY-MM-DD) en que el atleta registró algo en su app. */
function fechasActividad(d) {
  const out = new Set();
  ['trainingChecks', 'mealChecks', 'supplementChecks', 'setProgress', 'dailyFeel'].forEach(campo => {
    Object.keys((d && d[campo]) || {}).forEach(k => { const f = String(k).slice(0, 10); if (FECHA.test(f)) out.add(f); });
  });
  ((d && d.progressLog) || []).forEach(e => { if (e && FECHA.test(e.date || '')) out.add(e.date); });
  return [...out].sort();
}
function fechasEntreno(d) {
  const out = new Set();
  Object.keys((d && d.trainingChecks) || {}).forEach(k => { const f = String(k).slice(0, 10); if (FECHA.test(f) && d.trainingChecks[k]) out.add(f); });
  Object.keys((d && d.setProgress) || {}).forEach(k => { const f = String(k).slice(0, 10); if (FECHA.test(f) && d.setProgress[k] > 0) out.add(f); });
  return [...out].sort();
}

/* Días que faltan para el vencimiento del plan (negativo = ya venció). null si no hay fecha. */
function diasParaVencer(data, tz, ahora) {
  const v = data && data.plan && data.plan.accessExpiresAt;
  if (!v || !FECHA.test(v)) return null;
  return diasEntre(fechaLocal(tz, ahora), v);
}

/* Evalúa a un atleta. Devuelve null si no corresponde (pausa, aún no empieza) o {nombre, motivos:[{p,txt}]}.
   priv = documento privado/{id} (o null). p: 0 = urgente, 1 = atención. */
function evaluarAtleta(id, data, priv, ahora) {
  const tz = (data.contacto && data.contacto.zonaHoraria) || 'America/Santiago';
  const hoy = fechaLocal(tz, ahora);
  const estado = priv && priv.contacto && priv.contacto.estado;
  if (estado === 'pausa' || estado === 'inactivo' || estado === 'inactiva') return null;
  const inicio = data.plan && data.plan.startDate;
  if (inicio && FECHA.test(inicio) && inicio > hoy) return null;
  const nombre = (data.contacto && data.contacto.nombre) || id;
  const motivos = [];

  const act = fechasActividad(data).filter(f => f <= hoy);
  if (act.length) {
    const d = diasEntre(act[act.length - 1], hoy);
    if (d >= 4) motivos.push({ p: d >= 7 ? 0 : 1, txt: `sin actividad hace ${d} días` });
  } else if (inicio && FECHA.test(inicio) && diasEntre(inicio, hoy) >= 3) {
    motivos.push({ p: 1, txt: 'aún no usa su app' });
  }

  const dv = diasParaVencer(data, tz, ahora);
  if (dv !== null && dv <= 7 && dv >= -14) motivos.push({ p: dv <= 0 ? 0 : 1, txt: dv < 0 ? `plan vencido hace ${-dv} días` : dv === 0 ? 'plan vence hoy' : `plan vence en ${dv} día${dv === 1 ? '' : 's'}` });

  const chk = data.plan && data.plan.checkDate;
  if (chk && FECHA.test(chk)) {
    const dc = diasEntre(hoy, chk);
    if (dc >= 0 && dc <= 2) motivos.push({ p: 1, txt: dc === 0 ? 'chequeo hoy' : `chequeo en ${dc} día${dc === 1 ? '' : 's'}` });
    else if (dc < 0 && dc >= -7) {
      const ingreso = ((data.progressLog) || []).some(e => e && FECHA.test(e.date || '') && diasEntre(chk, e.date) >= -1);
      if (!ingreso) motivos.push({ p: 1, txt: `chequeo sin ingresar hace ${-dc} días` });
    }
  }

  const ac = data.alertaCuidado;
  if (ac && FECHA.test(ac.fecha || '') && diasEntre(ac.fecha, hoy) <= 3 && diasEntre(ac.fecha, hoy) >= 0) motivos.push({ p: 0, txt: 'señales de cuidado en su registro' });

  return motivos.length ? { id, nombre, motivos } : { id, nombre, motivos: [] };
}

/* Cumplimiento de la última semana (7 días) de un atleta: {entrenos, objetivo} o null. */
function cumplimientoSemana(data, ahora) {
  const tz = (data.contacto && data.contacto.zonaHoraria) || 'America/Santiago';
  const hoy = fechaLocal(tz, ahora);
  const dias = data.plan && Array.isArray(data.plan.days) ? data.plan.days.length : 0;
  if (!dias) return null;
  const entrenos = fechasEntreno(data).filter(f => diasEntre(f, hoy) >= 0 && diasEntre(f, hoy) < 7).length;
  return { entrenos, objetivo: Math.min(dias, 7) };
}

/* Arma {title, body} del resumen diario. evaluados = lista de evaluarAtleta() (sin nulls). null si no hay nada que avisar. */
function armarResumenCoach(evaluados, opts) {
  const o = opts || {};
  const con = evaluados.filter(e => e.motivos.length).sort((a, b) => Math.min(...a.motivos.map(m => m.p)) - Math.min(...b.motivos.map(m => m.p)));
  let semana = '';
  if (o.lunes && o.semana && o.semana.total) {
    semana = `Semana: ${o.semana.cumplen} de ${o.semana.total} atletas cumplieron ≥70 % de sus entrenos. `;
  }
  if (!con.length && !semana) return null;
  if (!con.length) return { title: '📋 Resumen semanal', body: semana.trim() + ' Sin pendientes de seguimiento hoy.' };
  const nom = e => e.nombre.split(' ')[0];
  const items = con.slice(0, 3).map(e => `${nom(e)} (${e.motivos[0].txt})`);
  const resto = con.length - items.length;
  return {
    title: `📋 Seguimiento de hoy · ${con.length} atleta${con.length === 1 ? '' : 's'}`,
    body: semana + items.join(' · ') + (resto > 0 ? ` y ${resto} más` : '') + '. Abre el panel.'
  };
}

module.exports = { fechaLocal, diasEntre, esLunes, fechasActividad, fechasEntreno, diasParaVencer, evaluarAtleta, cumplimientoSemana, armarResumenCoach };
