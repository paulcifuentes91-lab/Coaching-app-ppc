/* Recordatorios push - corre por GitHub Actions (cron cada 30 min, ver
   .github/workflows/recordatorios.yml), no por Cloud Functions (evita
   depender del plan Blaze de Firebase - ver conversacion sobre
   notificaciones push).

   UN SOLO fetch de todos los atletas por corrida (db.collection('athletes')
   .get() una vez); para cada uno se evaluan las reglas de REGLAS sobre
   los mismos datos ya traidos - ninguna regla hace lecturas adicionales a
   Firestore, así que agregar reglas no multiplica las consultas.

   VENTANA DE TIEMPO, no hora exacta: diagnostico confirmado con datos
   reales (24-ago) - GitHub Actions NO respeta el cron "0,30 * * * *" con
   precision de minuto (corrio a las 02:49, 04:00, 05:20, 06:05... casi
   nunca en :00/:30, con huecos de 45 a 95 min). Exigir hora exacta daba
   CERO envios reales en 11 corridas seguidas, con hasta 5 atletas ya
   activados. Ahora cada regla dispara si la hora local del atleta cae
   dentro de VENTANA_MIN minutos de cualquiera de sus horas objetivo.

   Como la ventana puede coincidir en mas de una corrida del cron (ej. el
   cron pasa dos veces dentro de la misma ventana de ±20 min), se guarda
   en athletes/{id}.recordatoriosEnviados un registro de que YA se envio
   esa regla+hora+fecha, para no duplicar. La key incluye la fecha local
   del atleta, asi que se resetea sola al dia siguiente sin necesitar
   limpieza (mismo patron que otros campos de este proyecto, ej. checks).

   Cada regla define:
   - horas: horarios "HH:MM" objetivo (hora local del atleta,
     contacto.zonaHoraria) - VENTANA_MIN minutos de tolerancia alrededor.
   - condicion(data, tz, ahora): opcional. Si la regla depende de datos del
     atleta (ej. si hoy es dia de entreno), devuelve el contexto a pasar a
     armar(), o un valor falsy para saltarse esa regla. Sin condicion, la
     regla se dispara siempre que coincida la ventana.
   - armar(ctx): arma {title, body} del push.

   Reutiliza el MISMO mapeo dia-de-semana que usa el cliente
   (localWeekday() en cada plan-*.html) para la regla de entreno, asi
   coincide exactamente con lo que el atleta ve en su app. */

const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const SEG = require('./seguimiento-lib');
// privado/{id} (estado pausa/inactivo, etc.). Se llena solo cuando alguna regla lo necesita
// en esta corrida (ver cargarPrivadoSiHaceFalta), para no sumar lecturas cada 30 min.
let PRIV = null;
function enPausa(id) {
  const e = PRIV && PRIV[id] && PRIV[id].contacto && PRIV[id].contacto.estado;
  return e === 'pausa' || e === 'inactivo' || e === 'inactiva';
}

const DRY_RUN = process.env.DRY_RUN === 'true';
// Solo para pruebas manuales (workflow_dispatch) - salta el filtro de
// hora/condicion y envia de inmediato TODO lo que aplique a quien tenga
// token. El cron programado NUNCA pasa esta variable, asi que en
// produccion no tiene efecto.
const TEST_SEND = process.env.TEST_SEND === 'true';
// Opcional, solo junto con TEST_SEND: limita la prueba a un unico
// documento de Firestore (ej. "sandy-gaete-julio-2026") en vez de a
// todos los que tengan token.
const TEST_ATHLETE = process.env.TEST_ATHLETE || '';

const key = JSON.parse(process.env.FIREBASE_KEY);
initializeApp({ credential: cert(key) });
const db = getFirestore();
const messaging = getMessaging();

/* ═══════════ NOTIFICACIONES RICAS (imagen + acciones + deep link) ═══════
   Probado primero solo con Paul (imagen ancha, logo real, botones de
   accion, toast dorado en primer plano) - replicado a los 14 despues de
   confirmar que funciona en Android/Chrome real. Imagen ancha y botones
   de accion solo se ven en Chrome/Edge/Firefox (Android y desktop) -
   Safari (macOS e iOS, incluida PWA instalada) no soporta "image" ni
   "actions" en absoluto y los ignora sin fallar; ahi el atleta ve el push
   plano con icon+title+body igual, y el tap abre la app (notificationclick
   en service-worker.js). Mismo mapeo ID de Firestore -> archivo que usan
   FB_ID/APP_URL en panel-coach-ppc.html. */
const RICH_NOTIF_ATLETAS = new Set([
  'maria-jose-amezaga-julio-2026', 'ivan-de-la-cerda-julio-2026', 'elizabeth-ellmen-julio-2026',
  'francisca-perez-junio-2026', 'magdalena-pinto-julio-2026', 'rosa-perez-julio-2026',
  'sandy-gaete-julio-2026', 'nicole-jerez-julio-2026', 'nelson-diaz-julio-2026',
  'andrea-gonzalez-julio-2026', 'sebastian-guinart-julio-2026', 'diego-valdebenito-julio-2026',
  'paul-cifuentes-julio-2026', 'juan-andres-herrera-agosto-2026'
]);
const BASE_URL = 'https://paulcifuentes91-lab.github.io/Coaching-app-ppc';
const ARCHIVO_POR_ID = {
  'maria-jose-amezaga-julio-2026': 'plan-maria-jose-amezaga.html',
  'ivan-de-la-cerda-julio-2026': 'plan-ivan-de-la-cerda.html',
  'elizabeth-ellmen-julio-2026': 'plan-elizabeth-ellmen.html',
  'francisca-perez-junio-2026': 'plan-francisca-perez.html',
  'magdalena-pinto-julio-2026': 'plan-magdalena-pinto.html',
  'rosa-perez-julio-2026': 'plan-rosa-perez.html',
  'sandy-gaete-julio-2026': 'plan-sandy-gaete.html',
  'nicole-jerez-julio-2026': 'plan-nicole-jerez.html',
  'nelson-diaz-julio-2026': 'plan-nelson-diaz.html',
  'andrea-gonzalez-julio-2026': 'plan-andrea-gonzalez.html',
  'sebastian-guinart-julio-2026': 'plan-sebastian-guinart.html',
  'diego-valdebenito-julio-2026': 'plan-diego-valdebenito.html',
  'paul-cifuentes-julio-2026': 'plan-paul-cifuentes.html',
  'juan-andres-herrera-agosto-2026': 'plan-juan.html'
};
// Vista a la que abre "Ver plan" segun la regla - mismos ids que activeView
// en el cliente (feel/nutrition/training/progress).
const VISTA_POR_REGLA = {
  entreno: 'training',
  agua_comida: 'nutrition',
  motivacion: 'feel',
  como_te_sientes: 'feel',
  descanso: 'feel',
  chequeo_proximo: 'progress',
  saludo_am: 'feel'
};

// Tolerancia alrededor de cada hora objetivo, para absorber el drift real
// del cron de GitHub Actions (ver diagnostico arriba).
const VENTANA_MIN = 20;

function minutosDelDia(horaStr) {
  const [h, m] = horaStr.split(':').map(Number);
  return h * 60 + m;
}

// Hora objetivo (de regla.horas) mas cercana a la hora actual, si esta
// dentro de VENTANA_MIN minutos - null si ninguna cae en rango.
function horaObjetivoEnVentana(horaActualStr, horasObjetivo) {
  const actual = minutosDelDia(horaActualStr);
  return horasObjetivo.find(h => Math.abs(actual - minutosDelDia(h)) <= VENTANA_MIN) || null;
}

// Mismo mapeo que localWeekday() en el cliente: Dom=0..Sab=6
function localWeekday(tz, date) {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date);
  return { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[wd];
}

function localTimeStr(tz, date) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(date);
  return `${p.find(x => x.type === 'hour').value}:${p.find(x => x.type === 'minute').value}`;
}

// Mismo formato que localDateStr() en el cliente (en-CA da YYYY-MM-DD)
function localDateStr(tz, date) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  return `${p.find(x => x.type === 'year').value}-${p.find(x => x.type === 'month').value}-${p.find(x => x.type === 'day').value}`;
}

// Nombre del dia de entrenamiento de hoy segun plan.weeklyOrder, '' si hoy
// es descanso o no hay plan configurado (para distinguir de null = no aplica).
function diaDeEntrenoHoy(data, tz, ahora) {
  const weeklyOrder = data.plan && data.plan.weeklyOrder;
  if (!Array.isArray(weeklyOrder) || !weeklyOrder.length) return null;
  const jsDay = localWeekday(tz, ahora);
  const mondayIdx = (jsDay + 6) % 7;
  const dayId = weeklyOrder[mondayIdx];
  if (!dayId) return null;
  const days = (data.plan && data.plan.days) || [];
  const dayInfo = days.find(d => d.id === dayId);
  return dayInfo ? dayInfo.name : '';
}

const FRASES_MOTIVACION_GENERICAS = [
  'Cada día cuenta.',
  'El progreso no es lineal, pero es real si eres constante.',
  'Un paso más cerca de la meta.',
  'Tu esfuerzo de hoy es tu resultado de mañana.',
  'Pequeñas acciones, grandes cambios.'
];
function fraseMotivacionDelDia() {
  return FRASES_MOTIVACION_GENERICAS[new Date().getUTCDate() % FRASES_MOTIVACION_GENERICAS.length];
}


/* ═══════════ SALUDO DE LAS 6 AM (adherencia indirecta) ═══════════
   Pregunta por la persona en vez de recordar la tarea. Sin salud ni cifras
   sensibles (se lee en la pantalla bloqueada). Dia de descanso: siempre un
   saludo + mensaje de descanso. Dia de entreno: solo si hay algo real que
   decir (faltó, racha, lunes, miercoles, entreno ayer); si no, no se envia.
   Dias entrenados = fechas con checks de entrenamiento (claves
   "YYYY-MM-DD-wN-dia-X-s-i" = true), mismo criterio que trainHistoryByDay()
   del cliente. */
function nombrePila(data, id) {
  const n = ((data.contacto && data.contacto.nombre) || '').trim().split(/\s+/)[0];
  return n || 'campeón';
}
function diasEntrenados(data) {
  const out = new Set();
  const checks = data.trainingChecks || data.checks || {}; // la app guarda los checks de entreno en trainingChecks
  Object.keys(checks).forEach(k => {
    if (checks[k] && /^\d{4}-\d{2}-\d{2}-/.test(k) && k.includes('-dia-')) out.add(k.slice(0, 10));
  });
  return out;
}
// null = sin plan configurado; true/false = descanso / entrena
function esDiaDescanso(data, tz, fecha) {
  const wo = data.plan && data.plan.weeklyOrder;
  if (!Array.isArray(wo) || !wo.length) return null;
  const jsDay = localWeekday(tz, fecha);
  return !wo[(jsDay + 6) % 7];
}
function hashTxt(t) { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function numDia(tz, ahora) { return Math.floor(Date.parse(localDateStr(tz, ahora) + 'T00:00:00Z') / 86400000); }

const SALUDOS_DESCANSO = [
  (n) => `Buenos días, ${n}. Hoy toca descansar, y descansar bien también es parte del plan. ¿Cómo amaneciste?`,
  (n) => `${n}, hoy tu cuerpo recupera lo que construyó esta semana. Come bien, hidrátate y desconecta. ¿Cómo te sientes?`,
  (n) => `Buen día, ${n}. Hoy no hay entreno y está bien. Descansa sin culpa, que así llegas con más energía a la próxima sesión.`,
  (n) => `Hoy es día libre, ${n}. Camina un rato, duerme bien y date un gusto con calma. ¿Cómo estás?`
];
const CUERPOS_ANIMO = [
  (n) => `${n}, ¿cómo cerró tu día? Cuéntame tu ánimo y energía en la app.`,
  (n) => `${n}, ¿cómo te fue hoy? Registra tu ánimo y energía, que mañana ajustamos según cómo estés.`,
  (n) => `Antes de cerrar el día, ${n}: primero tú, después el entrenamiento. ¿Cómo estuvo tu energía?`
];

// Devuelve {body} o false (no enviar)
function armarSaludoAM(data, tz, ahora, id) {
  const desc = esDiaDescanso(data, tz, ahora);
  if (desc === null) return false;
  const n = nombrePila(data, id);
  const dia = numDia(tz, ahora), h = hashTxt(id);
  if (desc) return { body: SALUDOS_DESCANSO[(dia + h) % SALUDOS_DESCANSO.length](n) };

  const hechos = diasEntrenados(data);
  const fechaDe = k => localDateStr(tz, new Date(ahora.getTime() - k * 86400000));
  const programado = k => !esDiaDescanso(data, tz, new Date(ahora.getTime() - k * 86400000));
  const ayer = hechos.has(fechaDe(1));

  // Sesiones programadas consecutivas hacia atras (se saltan los descansos)
  // y sesiones programadas seguidas sin hacer desde la ultima hecha.
  let racha = 0, faltas = 0, seguirRacha = true, vioHecho = false;
  for (let k = 1; k <= 30; k++) {
    if (!programado(k)) continue;
    if (hechos.has(fechaDe(k))) { vioHecho = true; if (seguirRacha) racha++; else break; }
    else { if (!vioHecho) faltas++; seguirRacha = false; if (vioHecho) break; }
  }
  const sinHistorial = hechos.size === 0;
  if (!sinHistorial && faltas >= 2) return { body: `${n}, te eché de menos por acá. Sin presiones, retomemos con calma cuando quieras. ¿Todo bien?` };
  if (racha >= 3 && faltas === 0) return { body: `${n}, llevas ${racha} días seguidos. Me importa que sigas bien, no solo que sigas. ¿Cómo te sientes?` };
  const wd = localWeekday(tz, ahora);
  if (wd === 1) return { body: `Nueva semana, ${n}. ¿Cómo te sientes para empezar con calma?` };
  if (wd === 3) return { body: `Mitad de semana, ${n}. Cuida tu descanso y tu comida, que ahí también se gana. ¿Cómo vas?` };
  if (ayer) return { body: `Buenos días, ${n}. Ayer cumpliste tu sesión y eso suma más de lo que parece. ¿Vamos por otra hoy?` };
  return false;
}


/* ── Registro de macros (solo atletas con plan.nutModo = 'registro') ──
   Sin comida registrada hoy NI ayer ni antevisperas -> aviso a las 20:30.
   Sin peso (pesoLog o chequeos) en 4+ dias -> aviso a las 08:30.
   Se salta a quien nunca uso el registro (evita avisar a quien aun no empieza). */
function esRegistro(data) { return !!(data.plan && data.plan.nutModo === 'registro'); }
function diasSinComida(data, tz, ahora) {
  const fl = data.foodLog || {};
  for (let i = 0; i < 14; i++) {
    const f = localDateStr(tz, new Date(ahora.getTime() - i * 86400000));
    if ((fl[f] || []).length) return i;
  }
  return null;
}
function diasSinPeso(data, tz, ahora) {
  const fechas = Object.keys(data.pesoLog || {});
  (data.progressLog || []).forEach(e => { if (e && e.date && typeof e.weight === 'number') fechas.push(e.date); });
  if (!fechas.length) return null;
  const ult = fechas.sort().pop();
  return Math.round((Date.parse(localDateStr(tz, ahora) + 'T12:00:00Z') - Date.parse(ult + 'T12:00:00Z')) / 86400000);
}

const REGLAS = [
  {
    id: 'saludo_am',
    horas: ['06:00'],
    condicion: (data, tz, ahora, id) => armarSaludoAM(data, tz, ahora, id),
    armar: (ctx) => ({ title: 'Pro Performance Coach', body: (ctx && ctx.body) || 'Buenos días. ¿Cómo amaneciste hoy?' })
  },
  {
    id: 'entreno',
    horas: ['08:00'],
    condicion: (data, tz, ahora) => diaDeEntrenoHoy(data, tz, ahora),
    armar: (dayName) => ({
      title: 'Hoy toca entrenar 💪',
      body: dayName ? `Día: ${dayName}` : 'Tu plan te espera'
    })
  },
  {
    id: 'agua_comida',
    horas: ['13:00', '19:00'],
    armar: () => ({
      title: 'Recordatorio 💧🍽️',
      body: 'Hidrátate y no olvides tu próxima comida'
    })
  },
  {
    id: 'motivacion',
    horas: ['20:00'],
    condicion: (data) => (data.contacto && data.contacto.objetivoHeader) || true, // nunca se salta - true si no hay meta propia
    armar: (objetivoHeader) => ({
      title: '🎯 Tu meta',
      body: (typeof objetivoHeader === 'string' && objetivoHeader)
        ? `Recuerda tu meta: ${objetivoHeader}. Cada día cuenta.`
        : fraseMotivacionDelDia()
    })
  },
  {
    id: 'como_te_sientes',
    horas: ['21:30'],
    condicion: (data, tz, ahora, id) => ({ n: nombrePila(data, id), dia: numDia(tz, ahora), h: hashTxt(id) }),
    armar: (c) => ({
      title: '🧠 ¿Cómo te sientes hoy?',
      body: c && c.n ? CUERPOS_ANIMO[(c.dia + c.h) % CUERPOS_ANIMO.length](c.n) : 'Registra tu ánimo, energía y estrés del día en tu app'
    })
  },
  {
    id: 'descanso',
    horas: ['22:30'],
    armar: () => ({
      title: '😴 Hora de descansar',
      body: 'Prepárate para dormir bien - tu recuperación también es entrenamiento'
    })
  },
  {
    id: 'registro_comida',
    horas: ['20:30'],
    condicion: (data, tz, ahora) => {
      if (!esRegistro(data)) return false;
      const d = diasSinComida(data, tz, ahora);
      return d !== null && d >= 2 ? { dias: d } : false;
    },
    armar: (c) => ({
      title: '🍽 Registra tus comidas',
      body: `Llevas ${c.dias} días sin registrar lo que comes. Anótalo hoy (aunque sea aproximado) para que tu coach pueda ajustar tus calorías`
    })
  },
  {
    id: 'registro_peso',
    horas: ['08:30'],
    condicion: (data, tz, ahora) => {
      if (!esRegistro(data)) return false;
      const d = diasSinPeso(data, tz, ahora);
      return d !== null && d >= 4 ? { dias: d } : false;
    },
    armar: (c) => ({
      title: '⚖ Pésate hoy',
      body: `Hace ${c.dias} días que no registras tu peso. Pésate en ayunas y anótalo en Nutrición > Diario`
    })
  },
  {
    id: 'chequeo_proximo',
    horas: ['18:00'],
    condicion: (data, tz, ahora) => {
      const checkDate = data.plan && data.plan.checkDate;
      if (!checkDate) return false;
      const manana = new Date(ahora.getTime() + 24 * 60 * 60 * 1000);
      return localDateStr(tz, manana) === checkDate;
    },
    armar: () => ({
      title: '📅 Chequeo mañana',
      body: 'No olvides tus fotos y medidas para tu chequeo de mañana'
    })
  },
  {
    /* Aviso de renovacion al atleta: 7, 3, 1 dias antes del vencimiento y el mismo dia (plan.accessExpiresAt).
       Lleva a la pagina de precios (alli van los botones de pago). Una vez por dia y por hora gracias a recordatoriosEnviados. */
    id: 'renovacion',
    horas: ['10:00'],
    urlFija: `${BASE_URL}/precios.html`,
    condicion: (data, tz, ahora, id) => {
      if (enPausa(id)) return false; // atleta en pausa/inactivo (estado en privado/{id}): no se le cobra
      const d = SEG.diasParaVencer(data, tz, ahora);
      return (d === 7 || d === 3 || d === 1 || d === 0) ? { dias: d } : false;
    },
    armar: (ctx) => {
      if (!ctx || ctx.dias === undefined) return { title: '⏰ Tu plan vence pronto', body: 'Renueva para seguir entrenando sin interrupciones. Toca para ver las opciones.' };
      const d = ctx.dias;
      return {
        title: d === 0 ? '⏰ Tu plan vence hoy' : `⏰ Tu plan vence en ${d} día${d === 1 ? '' : 's'}`,
        body: 'Renueva para seguir entrenando sin interrupciones. Toca para ver las opciones.'
      };
    }
  }
];

(async () => {
  const ahora = new Date();
  const snap = await db.collection('athletes').get(); // UNICA lectura de Firestore de toda la corrida
  let conToken = 0, enviados = 0;

  /* ── Aviso al coach: chequeos ingresados por los atletas ──
     Estado en cada documento: avisoChequeo {ultimaFecha, visto}. La primera vez solo se inicializa
     (sin avisar de lo antiguo). Si hay un chequeo mas nuevo que ultimaFecha -> push al/los telefonos
     del coach (athletes/_coach.fcmTokens, los registra el panel) y visto:false para la campana. */
  if (!TEST_ATHLETE) {
    const nuevos = [];
    for (const doc of snap.docs) {
      if (doc.id.startsWith('_')) continue;
      const d = doc.data();
      const log = (d.progressLog || []).filter(e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date || '')).sort((a, b) => a.date < b.date ? -1 : 1);
      if (!log.length) continue;
      const e = log[log.length - 1], av = d.avisoChequeo;
      const nombre = (d.contacto && d.contacto.nombre) || doc.id;
      if (!av) { if (!DRY_RUN) await doc.ref.set({ avisoChequeo: { ultimaFecha: e.date, fecha: e.date, visto: true } }, { merge: true }); continue; }
      if (e.date > (av.ultimaFecha || '')) {
        nuevos.push({ ref: doc.ref, nombre, e });
      }
    }
    if (nuevos.length) {
      const coachDoc = snap.docs.find(x => x.id === '_coach');
      const coachTokens = (coachDoc && coachDoc.data().fcmTokens) || [];
      const resumen = nuevos.map(n => `${n.nombre.split(' ')[0]}${typeof n.e.weight === 'number' ? ' ' + String(n.e.weight).replace('.', ',') + ' kg' : ''}`);
      const title = nuevos.length === 1 ? '✅ Chequeo ingresado' : `✅ ${nuevos.length} chequeos ingresados`;
      const body = nuevos.length === 1 ? `${nuevos[0].nombre} ingresó su chequeo (${resumen[0].split(' ').slice(1).join(' ') || 'sin peso'}). Revísalo en el panel` : `${resumen.join(' · ')}. Revísalos en el panel`;
      if (DRY_RUN) console.log(`[DRY RUN] COACH: "${title}" (${nuevos.length} chequeo(s)) a ${coachTokens.length} token(s) - el detalle no se imprime: el log de Actions es publico`);
      else {
        if (coachTokens.length) {
          try {
            const resp = await messaging.sendEachForMulticast({ tokens: coachTokens, data: { title, body, icon: `${BASE_URL}/icons/icon-192.png`, url: `${BASE_URL}/panel-coach-ppc.html` } });
            const malos = []; resp.responses.forEach((r, i) => { if (!r.success) malos.push(coachTokens[i]); });
            if (malos.length) await coachDoc.ref.set({ fcmTokens: FieldValue.arrayRemove(...malos) }, { merge: true });
            console.log(`COACH: ${nuevos.length} chequeo(s) nuevo(s) - push a ${resp.successCount}/${coachTokens.length} dispositivo(s)`);
          } catch (err) { console.error('COACH: ERROR al enviar -', err.message); }
        } else console.log(`COACH: ${nuevos.length} chequeo(s) nuevo(s) - sin telefono registrado (activalo en la campana del panel)`);
        for (const n of nuevos) await n.ref.set({ avisoChequeo: { ultimaFecha: n.e.date, fecha: n.e.date, peso: typeof n.e.weight === 'number' ? n.e.weight : null, grasa: typeof n.e.bodyFatPct === 'number' ? n.e.bodyFatPct : null, visto: false } }, { merge: true });
      }
    }
  }

  /* ── Resumen diario al coach: "a quien escribirle hoy" ──
     A las 08:30 (hora de Chile) un solo push con los atletas que necesitan seguimiento (sin actividad, plan por vencer,
     chequeo cercano, senales de cuidado). Los lunes agrega el cumplimiento de la semana. Solo cuenta, no escribe nada
     en los atletas; deduplica con athletes/_coach.resumenEnviado. Si no hay nada que avisar, no manda push. */
  if (!TEST_ATHLETE) {
    try {
      const TZ_COACH = 'America/Santiago';
      const horaC = localTimeStr(TZ_COACH, ahora), fechaC = localDateStr(TZ_COACH, ahora);
      const objetivo = TEST_SEND ? '08:30' : horaObjetivoEnVentana(horaC, ['08:30']);
      const coachDoc = snap.docs.find(x => x.id === '_coach');
      const yaEnviado = coachDoc && coachDoc.data().resumenEnviado === fechaC;
      if (objetivo && !yaEnviado) {
        const evaluados = [];
        let cumplen = 0, total = 0;
        // estado (pausa/inactivo) vive en privado/{id}: se lee solo aqui, una vez al dia
        try { if (!PRIV) { PRIV = {}; (await db.collection('privado').get()).forEach(x => { PRIV[x.id] = x.data(); }); } } catch (e) { console.error('COACH resumen: no pude leer privado -', e.message); }
        for (const doc of snap.docs) {
          if (doc.id.startsWith('_')) continue;
          const d = doc.data();
          if (!d.plan) continue;
          const ev = SEG.evaluarAtleta(doc.id, d, PRIV[doc.id] || null, ahora);
          if (!ev) continue;
          evaluados.push(ev);
          const c = SEG.cumplimientoSemana(d, ahora);
          if (c) { total++; if (c.entrenos / c.objetivo >= 0.7) cumplen++; }
        }
        const msg = SEG.armarResumenCoach(evaluados, { lunes: SEG.esLunes(TZ_COACH, ahora), semana: { cumplen, total } });
        const tokens = (coachDoc && coachDoc.data().fcmTokens) || [];
        if (!msg) console.log('COACH resumen: nada que avisar hoy');
        else if (DRY_RUN) console.log(`[DRY RUN] COACH resumen: "${msg.title}" a ${tokens.length} token(s) (el detalle no se imprime: el log de Actions es publico)`);
        else if (!tokens.length) console.log('COACH resumen: sin telefono registrado');
        else {
          const resp = await messaging.sendEachForMulticast({ tokens, data: { title: msg.title, body: msg.body, icon: `${BASE_URL}/icons/icon-192.png`, url: `${BASE_URL}/panel-coach-ppc.html#seguimiento` } });
          await coachDoc.ref.set({ resumenEnviado: fechaC }, { merge: true });
          console.log(`COACH resumen: push a ${resp.successCount}/${tokens.length} dispositivo(s)`);
        }
      }
    } catch (err) { console.error('COACH resumen: ERROR -', err.message); }
  }

  // Aviso de renovacion: si a alguien le toca ahora (10:00 local, a 7/3/1/0 dias), leer privado una vez
  // para saber quien esta en pausa.
  try {
    const toca = snap.docs.some(doc => {
      if (doc.id.startsWith('_')) return false;
      const d = doc.data(), tz = (d.contacto && d.contacto.zonaHoraria) || 'America/Santiago';
      if (!TEST_SEND && !horaObjetivoEnVentana(localTimeStr(tz, ahora), ['10:00'])) return false;
      return [7, 3, 1, 0].includes(SEG.diasParaVencer(d, tz, ahora));
    });
    if (toca && !PRIV) { PRIV = {}; (await db.collection('privado').get()).forEach(x => { PRIV[x.id] = x.data(); }); }
  } catch (e) { console.error('renovacion: no pude leer privado -', e.message); }

  for (const doc of snap.docs) {
    if (doc.id.startsWith('_')) continue;
    if (TEST_ATHLETE && doc.id !== TEST_ATHLETE) continue;
    const data = doc.data();
    const tokens = data.fcmTokens;
    if (!Array.isArray(tokens) || !tokens.length) continue;
    conToken++;

    const tz = (data.contacto && data.contacto.zonaHoraria) || 'America/Santiago';
    const nombre = (data.contacto && data.contacto.nombre) || doc.id;
    const hora = localTimeStr(tz, ahora);
    const fechaLocal = localDateStr(tz, ahora);
    const enviadosPrevios = data.recordatoriosEnviados || {};

    for (const regla of REGLAS) {
      const horaObjetivo = TEST_SEND ? regla.horas[0] : horaObjetivoEnVentana(hora, regla.horas);
      if (!horaObjetivo) continue;

      const dedupKey = `${fechaLocal}-${regla.id}-${horaObjetivo}`;
      if (!TEST_SEND && enviadosPrevios[dedupKey]) {
        console.log(`${nombre} [${regla.id}]: ya se envió hoy en la ventana de ${horaObjetivo} - se salta`);
        continue;
      }

      const ctx = regla.condicion ? regla.condicion(data, tz, ahora, doc.id) : true;
      if (!ctx && !TEST_SEND) {
        console.log(`${nombre} [${regla.id}]: condición no se cumple - se salta`);
        continue;
      }

      const { title, body } = regla.armar(ctx);

      if (DRY_RUN) {
        console.log(`[DRY RUN] ${nombre} [${regla.id}] (${tz}, ${hora}, objetivo ${horaObjetivo}): "${title}" / "${body}" a ${tokens.length} token(s)`);
        continue;
      }

      // data-only (NO "notification"): un payload "notification" hace que
      // FCM muestre el push automaticamente en el service worker, ADEMAS de
      // que nuestro propio onBackgroundMessage/onMessage tambien lo
      // muestra - resultado: cada push llegaba duplicado. Con data-only FCM
      // no muestra nada por su cuenta; el cliente es el unico que decide
      // como y cuando mostrarlo. Todos los valores de "data" deben ser
      // string (requisito de FCM) - actions va serializado como JSON.
      const payloadData = { title, body };
      if (RICH_NOTIF_ATLETAS.has(doc.id) && ARCHIVO_POR_ID[doc.id]) {
        const archivo = ARCHIVO_POR_ID[doc.id];
        const vista = VISTA_POR_REGLA[regla.id] || 'feel';
        payloadData.image = `${BASE_URL}/icons/recordatorio-${regla.id === 'saludo_am' ? 'como_te_sientes' : regla.id}.png`; // el saludo reutiliza la imagen de 'como_te_sientes'
        payloadData.icon = `${BASE_URL}/icons/icon-192.png`; // logo real de la marca (P con alas), no el "P" simple generado
        payloadData.url = `${BASE_URL}/${archivo}?vista=${vista}`;
        payloadData.athleteId = doc.id;
        payloadData.dedupKey = dedupKey;
        payloadData.actions = JSON.stringify([
          { action: 'marcar_hecho', title: '✓ Marcar hecho' },
          { action: 'ver_plan', title: 'Ver plan' }
        ]);
      }

      if (regla.urlFija) { payloadData.url = regla.urlFija; payloadData.icon = `${BASE_URL}/icons/icon-192.png`; }
      try {
        const resp = await messaging.sendEachForMulticast({ tokens, data: payloadData });
        enviados++;
        const malos = [];
        resp.responses.forEach((r, i) => { if (!r.success) malos.push(tokens[i]); });
        const actualizacion = { recordatoriosEnviados: { [dedupKey]: true } };
        if (malos.length) actualizacion.fcmTokens = FieldValue.arrayRemove(...malos);
        await doc.ref.set(actualizacion, { merge: true });
        console.log(`${nombre} [${regla.id}]: enviado a ${resp.successCount}/${tokens.length} dispositivo(s)${malos.length ? `, ${malos.length} token(s) invalido(s) removido(s)` : ''}`);
      } catch (e) {
        console.error(`${nombre} [${regla.id}]: ERROR al enviar -`, e.message);
      }
    }
  }

  console.log(`\nResumen: ${snap.size} atleta(s) totales, ${conToken} con notificaciones activadas, ${enviados} envio(s) realizados.`);
  process.exit(0);
})().catch(e => { console.error('ERROR FATAL:', e.message); process.exit(1); });
