/* ── PPC · Datos privados del coach · v1 ──
   Separa los datos que solo debe ver el coach (anamnesis, nota interna, WhatsApp,
   edad, estatura, pagos, etc.) del documento público del atleta:
     athletes/{id}   → lo que necesita la app del atleta (plan, registros, progreso)
     privado/{id}    → { anamnesis, anamnesisRevisada, anamnesisRevisadaEl, contacto:{…privados} }
   Las reglas de Firestore dejan leer privado/* solo al coach con sesión iniciada.

   Funciona como capa debajo del panel: parcha DocumentReference/Query de Firestore
   (compat) para que el resto del código siga leyendo y escribiendo "athletes/{id}"
   como siempre:
     - lecturas de athletes/{id}  → mezcla privado/{id} (privado manda)
     - escrituras a athletes/{id} → lo privado va a privado/{id}, el resto al doc público
   Sin sesión (o antes de migrar) privado/{id} no se puede leer o está vacío y todo sigue
   funcionando con lo que haya en el doc público.

   Debe cargarse JUSTO DESPUÉS de firebase-firestore-compat.js y ANTES del script del panel. */
(function(){
 'use strict';
 if(window.__ppcPrivado) return; window.__ppcPrivado = 1;
 if(!window.firebase || !firebase.firestore || !firebase.firestore.DocumentReference) return;

 var COL = 'athletes', PRIV = 'privado';
 var TOP_PRIV = ['anamnesis','anamnesisRevisada','anamnesisRevisadaEl'];
 /* contacto: SOLO estas claves quedan en el doc público (las usan la app del atleta y
    scripts/recordatorios.js). Todo lo demás de contacto se guarda en privado. */
 var C_PUB = ['nombre','objetivoHeader','dietaTipo','sinGluten','zonaHoraria'];

 var F = firebase.firestore, DR = F.DocumentReference.prototype, Q = F.Query.prototype;
 var o = { get:DR.get, set:DR.set, update:DR.update, snap:DR.onSnapshot, qget:Q.get, where:Q.where, orderBy:Q.orderBy, limit:Q.limit };

 function esAtleta(ref){ try{ var p = ref.path.split('/'); return p.length===2 && p[0]===COL && p[1].charAt(0)!=='_'; }catch(e){ return false; } }
 function privRef(ref){ return ref.firestore.collection(PRIV).doc(ref.id); }
 function esObj(v){ return v && typeof v==='object' && !Array.isArray(v) && Object.getPrototypeOf(v)===Object.prototype; }
 function vacio(o){ for(var k in o) return false; return true; }

 /* ── separar una escritura ── */
 function separar(data){
  var pub = {}, priv = {};
  Object.keys(data||{}).forEach(function(k){
   if(TOP_PRIV.indexOf(k)>=0){ priv[k] = data[k]; return; }
   if(k==='contacto' && esObj(data[k])){
    var cp = {}, cv = {};
    Object.keys(data[k]).forEach(function(s){ (C_PUB.indexOf(s)>=0 ? cp : cv)[s] = data[k][s]; });
    if(!vacio(cp)) pub.contacto = cp;
    if(!vacio(cv)) priv.contacto = cv;
    return;
   }
   if(k.indexOf('contacto.')===0){ var s = k.slice(9).split('.')[0]; if(C_PUB.indexOf(s)<0){ priv[k] = data[k]; return; } }
   pub[k] = data[k];
  });
  return {pub:pub, priv:priv};
 }
 /* "a.b.c": v  →  {a:{b:{c:v}}} (para escribir en privado con set+merge aunque el doc no exista) */
 function anidar(obj){
  var out = {};
  Object.keys(obj).forEach(function(k){
   var parts = k.split('.'), cur = out;
   for(var i=0;i<parts.length-1;i++){ cur[parts[i]] = esObj(cur[parts[i]]) ? cur[parts[i]] : {}; cur = cur[parts[i]]; }
   cur[parts[parts.length-1]] = obj[k];
  });
  return out;
 }

 /* ── mezclar lectura ── */
 function mezclar(pub, priv){
  if(!priv) return pub;
  var d = Object.assign({}, pub||{});
  TOP_PRIV.forEach(function(k){ if(priv[k]!==undefined) d[k] = priv[k]; });
  if(esObj(priv.contacto)) d.contacto = Object.assign({}, esObj(d.contacto)?d.contacto:{}, priv.contacto);
  return d;
 }
 function envolver(snap, priv){
  if(!priv) return snap;
  return {
   id: snap.id, ref: snap.ref, metadata: snap.metadata, exists: snap.exists,
   data: function(){ return mezclar(snap.exists ? snap.data.apply(snap, arguments) : {}, priv); },
   get: function(f){ var d = this.data(); return String(f).split('.').reduce(function(x,k){ return x==null?undefined:x[k]; }, d); },
   isEqual: function(x){ return snap.isEqual ? snap.isEqual(x && x.__orig || x) : false; },
   __orig: snap
  };
 }
 function leerPriv(ref){
  return o.get.call(privRef(ref)).then(function(s){ return s.exists ? s.data() : null; }, function(){ return null; });
 }

 /* ── DocumentReference ── */
 DR.get = function(){
  var ref = this, args = arguments;
  if(!esAtleta(ref)) return o.get.apply(ref, args);
  return Promise.all([o.get.apply(ref, args), leerPriv(ref)]).then(function(r){ return envolver(r[0], r[1]); });
 };
 DR.set = function(data, opts){
  var ref = this;
  if(!esAtleta(ref) || !esObj(data)) return o.set.apply(ref, arguments);
  var sp = separar(data);
  if(vacio(sp.priv)) return o.set.apply(ref, arguments);
  var jobs = [o.set.call(privRef(ref), anidar(sp.priv), {merge:true})];
  if(!vacio(sp.pub) || !(opts && (opts.merge || opts.mergeFields))) jobs.push(o.set.call(ref, sp.pub, opts||{}));
  return Promise.all(jobs).then(function(){});
 };
 DR.update = function(a){
  var ref = this;
  if(!esAtleta(ref) || !esObj(a) || arguments.length>1) return o.update.apply(ref, arguments);
  var sp = separar(a);
  if(vacio(sp.priv)) return o.update.apply(ref, arguments);
  var jobs = [o.set.call(privRef(ref), anidar(sp.priv), {merge:true})];
  if(!vacio(sp.pub)) jobs.push(o.update.call(ref, sp.pub));
  return Promise.all(jobs).then(function(){});
 };
 DR.onSnapshot = function(){
  var ref = this, args = Array.prototype.slice.call(arguments);
  var iCb = args.findIndex(function(x){ return typeof x==='function'; });
  if(!esAtleta(ref) || iCb<0) return o.snap.apply(ref, args);
  var cb = args[iCb], ultimo = null, priv = null, u2 = null;
  function emitir(){ if(ultimo) cb(envolver(ultimo, priv)); }
  args[iCb] = function(s){ ultimo = s; emitir(); };
  var u1 = o.snap.apply(ref, args);
  try{ u2 = o.snap.call(privRef(ref), function(s){ priv = s.exists ? s.data() : null; emitir(); }, function(){ priv = null; }); }catch(e){}
  return function(){ try{ u1(); }catch(e){} try{ u2 && u2(); }catch(e){} };
 };

 /* ── Query sobre la colección athletes (p. ej. prospectos) ── */
 function marcar(q, base){ try{ var col = base.__ppcCol || (base.path===COL ? COL : null); if(col) q.__ppcCol = col; }catch(e){} return q; }
 Q.where = function(){ return marcar(o.where.apply(this, arguments), this); };
 Q.orderBy = function(){ return marcar(o.orderBy.apply(this, arguments), this); };
 Q.limit = function(){ return marcar(o.limit.apply(this, arguments), this); };
 Q.get = function(){
  var q = this, args = arguments, col = q.__ppcCol || (q.path===COL ? COL : null);
  if(col!==COL) return o.qget.apply(q, args);
  var fs = q.firestore;
  return Promise.all([o.qget.apply(q, args), o.qget.call(fs.collection(PRIV)).catch(function(){ return null; })]).then(function(r){
   var snap = r[0], P = {};
   if(r[1]) r[1].forEach(function(d){ P[d.id] = d.data(); });
   var docs = snap.docs.map(function(d){ return d.id.charAt(0)==='_' ? d : envolver(d, P[d.id]||null); });
   return { docs:docs, size:docs.length, empty:!docs.length, metadata:snap.metadata, query:snap.query,
            forEach:function(fn, th){ docs.forEach(fn, th); }, docChanges:function(){ return snap.docChanges.apply(snap, arguments); } };
  });
 };

 /* ── Panel: los datos privados ya no vienen escritos en ATLETAS; se rellenan desde la nube ── */
 var MAPA = {wa:'whatsapp', nota:'nota', edad:'edad', sexo:'sexo', est:'estatura', nivel:'nivel'};
 function rellenar(a, d){
  if(!a || !d) return false;
  var c = esObj(d.contacto) ? d.contacto : {}, cambio = false;
  Object.keys(MAPA).forEach(function(k){ var v = c[MAPA[k]]; if(v!==undefined && v!=='' && (a[k]===undefined || a[k]==='' || a[k]===null)){ a[k] = v; cambio = true; } });
  try{
   var pl = Array.isArray(d.progressLog) ? d.progressLog : [], ya = {};
   a.hist = Array.isArray(a.hist) ? a.hist : [];
   a.hist.forEach(function(h){ ya[h[0]] = 1; });
   pl.forEach(function(e){ if(e && /^\d{4}-\d{2}-\d{2}$/.test(e.date||'') && typeof e.weight==='number' && !ya[e.date]){ a.hist.push([e.date, e.weight, e.bodyFatPct!=null?e.bodyFatPct:'', e.skinfolds?'sí':'', e.notes||'']); ya[e.date] = 1; cambio = true; } });
   if(cambio) a.hist.sort(function(x,y){ return String(y[0]).localeCompare(String(x[0])); });
  }catch(e){}
  return cambio;
 }
 window.ppcPrivadoRellenar = rellenar;
 function engancharPanel(){
  if(typeof window.ppcMergeContacto==='function' && !window.ppcMergeContacto.__ppcPriv){
   var prev = window.ppcMergeContacto;
   window.ppcMergeContacto = function(a, datos){ try{ rellenar(a, datos); }catch(e){} return prev.apply(this, arguments); };
   window.ppcMergeContacto.__ppcPriv = 1;
  }
  try{
   firebase.auth && firebase.auth().onAuthStateChanged(function(u){
    if(!u) return;
    /* Al iniciar sesión, recargar el inicio para traer lo privado (antes solo se veía lo público). */
    setTimeout(function(){
     try{ if(typeof HOME!=='undefined' && HOME.cargado && !HOME.cargando && typeof cargarDatosHome==='function'){ HOME.cargado = false; HOME.datos = {}; cargarDatosHome(); } }catch(e){}
    }, 300);
   });
  }catch(e){}
 }
 if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', engancharPanel); else engancharPanel();
})();
