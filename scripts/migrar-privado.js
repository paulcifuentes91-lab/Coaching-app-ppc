/* PPC · Migración única: datos privados del coach → privado/{id}
   Ver ppc-privado.js (panel) y auditoría de seguridad, Fase 0.

   Por defecto SOLO SIMULA (no escribe nada). Imprime solo IDs y nombres de campos,
   nunca valores (los logs de GitHub Actions de un repo público son públicos).

   Uso (con FIREBASE_KEY en el entorno, o firebase-key.json en la carpeta del repo):
     node scripts/migrar-privado.js                  # simulación
     node scripts/migrar-privado.js --aplicar        # mueve los datos
     node scripts/migrar-privado.js --aplicar --basura
         # además borra los documentos basura de init-athletes.js (sin plan, sin contacto, sin progreso)
     node scripts/migrar-privado.js --aplicar --historial=82c473d
         # además agrega a progressLog los chequeos que estaban SOLO en HISTORICAL_ENTRIES
         # de los plan-*.html en ese commit (antes de vaciarlos)

   Qué mueve, por cada athletes/{id} (excepto los que empiezan con "_"):
     - anamnesis, anamnesisRevisada, anamnesisRevisadaEl
     - contacto.* salvo nombre, objetivoHeader, dietaTipo, sinGluten, zonaHoraria
   a privado/{id} (merge; si privado ya tiene un valor, se conserva el de privado),
   y los borra del doc público. Cada atleta va en un batch (todo o nada). */

const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const fs = require('fs');
const { execFileSync } = require('child_process');

const TOP_PRIV = ['anamnesis', 'anamnesisRevisada', 'anamnesisRevisadaEl'];
const C_PUB = ['nombre', 'objetivoHeader', 'dietaTipo', 'sinGluten', 'zonaHoraria'];

const args = process.argv.slice(2);
const APLICAR = args.includes('--aplicar');
const BASURA = args.includes('--basura');
const HIST = (args.find(a => a.startsWith('--historial=')) || '').split('=')[1] || '';

const key = process.env.FIREBASE_KEY ? JSON.parse(process.env.FIREBASE_KEY)
  : JSON.parse(fs.readFileSync('firebase-key.json', 'utf8'));
initializeApp({ credential: cert(key) });
const db = getFirestore();

const esObj = v => v && typeof v === 'object' && !Array.isArray(v);

function historialDelCommit(commit) {
  // ATHLETE_ID -> entradas de HISTORICAL_ENTRIES en ese commit
  const out = {};
  const archivos = execFileSync('git', ['ls-tree', '--name-only', commit], { encoding: 'utf8' })
    .split('\n').filter(f => /^plan-.*\.html$/.test(f) && !/VIEJO|ARCHIVADO|vac/.test(f));
  for (const f of archivos) {
    const t = execFileSync('git', ['show', commit + ':' + f], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const id = (t.match(/const ATHLETE_ID = ['"]([^'"]+)['"]/) || [])[1];
    const linea = t.split('\n').find(l => l.startsWith('const HISTORICAL_ENTRIES = ['));
    if (!id || !linea) continue;
    try {
      const arr = JSON.parse(linea.replace(/^const HISTORICAL_ENTRIES = /, '').replace(/;.*$/, ''));
      if (arr.length) out[id] = arr;
    } catch (e) { console.log(`  (no pude leer HISTORICAL_ENTRIES de ${f})`); }
  }
  return out;
}

(async () => {
  console.log(APLICAR ? '== MODO APLICAR (escribe en Firestore) ==' : '== SIMULACIÓN (no escribe nada) ==');
  const snap = await db.collection('athletes').get();
  const hist = HIST ? historialDelCommit(HIST) : {};
  let movidos = 0, basura = 0, sembrados = 0, errores = 0;

  for (const doc of snap.docs) {
    const id = doc.id, d = doc.data();
    if (id.startsWith('_')) continue;

    // Documentos basura de init-athletes.js
    const esBasura = typeof d.nombre === 'string' && d.createdAt && !esObj(d.plan) && !d.contacto && !d.progressLog && !d.anamnesis;
    if (esBasura) {
      basura++;
      console.log(`[basura] ${id}${BASURA ? (APLICAR ? ' → borrado' : ' → se borraría') : ' (usa --basura para borrar)'}`);
      if (BASURA && APLICAR) { try { await doc.ref.delete(); } catch (e) { errores++; console.log(`  ERROR borrando ${id}: ${e.message}`); } }
      continue;
    }

    const priv = {}, borrar = {}, campos = [];
    TOP_PRIV.forEach(k => { if (d[k] !== undefined) { priv[k] = d[k]; borrar[k] = FieldValue.delete(); campos.push(k); } });
    if (esObj(d.contacto)) {
      Object.keys(d.contacto).forEach(s => {
        if (C_PUB.includes(s)) return;
        priv.contacto = priv.contacto || {};
        priv.contacto[s] = d.contacto[s];
        borrar['contacto.' + s] = FieldValue.delete();
        campos.push('contacto.' + s);
      });
    }

    // Chequeos que estaban solo en el HTML
    const fechas = new Set((Array.isArray(d.progressLog) ? d.progressLog : []).map(e => e && e.date));
    const faltan = (hist[id] || []).filter(e => e && e.date && !fechas.has(e.date));

    if (!campos.length && !faltan.length) continue;
    if (campos.length) console.log(`[privado] ${id}: ${campos.length} campo(s) → ${campos.join(', ')}`);
    if (faltan.length) console.log(`[historial] ${id}: ${faltan.length} chequeo(s) que solo estaban en el HTML → progressLog`);
    if (!APLICAR) { if (campos.length) movidos++; sembrados += faltan.length; continue; }

    try {
      const pref = db.collection('privado').doc(id);
      const actual = (await pref.get()).data() || {};
      // privado manda: no se pisa lo que ya exista ahí
      const nuevo = {};
      TOP_PRIV.forEach(k => { if (priv[k] !== undefined && actual[k] === undefined) nuevo[k] = priv[k]; });
      if (priv.contacto) {
        const ac = esObj(actual.contacto) ? actual.contacto : {}, nc = {};
        Object.keys(priv.contacto).forEach(s => { if (ac[s] === undefined) nc[s] = priv.contacto[s]; });
        if (Object.keys(nc).length) nuevo.contacto = nc;
      }
      const batch = db.batch();
      if (campos.length) {
        batch.set(pref, nuevo, { merge: true });
        batch.update(doc.ref, borrar);
      }
      if (faltan.length) batch.update(doc.ref, { progressLog: FieldValue.arrayUnion(...faltan) });
      await batch.commit();
      if (campos.length) movidos++;
      sembrados += faltan.length;
    } catch (e) {
      errores++;
      console.log(`  ERROR con ${id}: ${e.message}`);
    }
  }

  console.log('');
  console.log(`Resumen: ${movidos} atleta(s) con datos privados ${APLICAR ? 'movidos' : 'por mover'}, ` +
    `${sembrados} chequeo(s) de historial ${APLICAR ? 'agregados' : 'por agregar'}, ` +
    `${basura} documento(s) basura${BASURA && APLICAR ? ' borrados' : ''}, ${errores} error(es).`);
  if (errores) process.exit(1);
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
