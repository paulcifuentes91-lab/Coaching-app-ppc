/* ── PPC · Modo sesión presencial (coach) · v1 · MODO PRUEBA ──
   Pantalla dividida para dirigir el entreno de 2 alumnos a la vez desde el panel.
   - Lee en vivo athletes/<id> de cada alumno (onSnapshot) y escribe series/cargas con
     update() por campo (FieldPath): nunca reescribe mapas completos, no pisa datos del atleta.
   - Escribe lo mismo que la app del atleta: setProgress, exerciseLoads, trainingChecks,
     loadHistory, exercisePRs (+ coachSets: detalle kg×reps por serie).
   - "Terminar sesión" puede descontar 1 sesión presencial (sesiones.registro).
   Usa globals del panel: FB, ATLETAS, FB_ID. Se abre con el botón flotante "👥 Sesión". */
(function(){
 'use strict';
 if(window.__ppcSesionMod) return; window.__ppcSesionMod = 1;
 var TZ = 'America/Santiago', LS = 'ppc_ses_activa';
 var PRESENCIALES = ['maria-jose','magdalena','rosa'];
 var S = null, tick = null, wake = null, ac = null;

 function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
 function q(s,r){ return (r||document).querySelector(s); }
 function qa(s,r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }
 function fechaTz(tz, d){
  var p = new Intl.DateTimeFormat('en-CA',{timeZone:tz||TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d||new Date());
  function g(t){ return p.find(function(x){ return x.type===t; }).value; }
  return g('year')+'-'+g('month')+'-'+g('day');
 }
 function wdTz(tz){ var w = new Intl.DateTimeFormat('en-US',{timeZone:tz||TZ,weekday:'short'}).format(new Date()); return {Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[w]; }
 function diasEntre(a,b){ var x=a.split('-').map(Number), y=b.split('-').map(Number); return Math.round((Date.UTC(y[0],y[1]-1,y[2])-Date.UTC(x[0],x[1]-1,x[2]))/864e5); }
 function mmss(ms){ ms = Math.max(0, Math.round(ms/1000)); var m = Math.floor(ms/60), s = ms%60; return m+':'+(s<10?'0':'')+s; }
 function hms(ms){ var t = Math.floor(ms/1000), h = Math.floor(t/3600), m = Math.floor((t%3600)/60), s = t%60; return (h?h+':':'')+(h&&m<10?'0':'')+m+':'+(s<10?'0':'')+s; }
 function num(v){ var n = parseFloat(String(v==null?'':v).replace(',','.')); return isNaN(n)?0:n; }
 function fmtKg(n){ return String(Math.round(n*100)/100).replace('.',','); }
 function toast(m, err){
  var t = document.createElement('div'); t.textContent = m;
  t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:100002;background:'+(err?'#7a1f1f':'#1d2a1f')+';color:#fff;padding:10px 16px;border-radius:12px;font:600 13px system-ui;border:1px solid '+(err?'#e05b5b':'#3fbf7f');
  document.body.appendChild(t); setTimeout(function(){ t.remove(); }, err?4500:2200);
 }
 function beep(hi){
  try{
   ac = ac || new (window.AudioContext||window.webkitAudioContext)(); if(ac.state==='suspended') ac.resume();
   [0,0.25,0.5].forEach(function(d){ var o = ac.createOscillator(), g = ac.createGain(); o.type='square'; o.frequency.value = hi?1760:988; g.gain.value = 0.25; o.connect(g); g.connect(ac.destination); o.start(ac.currentTime+d); o.stop(ac.currentTime+d+0.18); });
  }catch(e){}
  try{ navigator.vibrate && navigator.vibrate([200,100,200]); }catch(e){}
 }

 /* ── modelo ── */
 function atl(id){ return (typeof ATLETAS!=='undefined' ? ATLETAS : []).find(function(a){ return a.id===id; }); }
 function planDe(P){ var p = P.data && P.data.plan; return (p && p.days && p.days.length) ? p : null; }
 function semana(P){
  var p = planDe(P); if(!p || !p.startDate) return 1;
  var N = Math.max(1, Math.min(8, (p.weekMeta && p.weekMeta.length) || 4)), d = diasEntre(p.startDate, P.hoy);
  if(d < 0) return 1; return Math.min(Math.max(Math.floor(d/7)+1,1), N);
 }
 function diaPorDefecto(P){
  var p = planDe(P); if(!p) return null;
  var wo = p.weeklyOrder, id = wo && wo[(wdTz(P.tz)+6)%7];
  if(id && p.days.find(function(d){ return d.id===id; })) return id;
  return p.days[0].id;
 }
 function ejercicios(P){
  var p = planDe(P); if(!p) return [];
  var day = p.days.find(function(d){ return d.id===P.dayId; }); if(!day) return [];
  var out = [], solo = day.sections.some(function(s){ return /^Entrenamiento/.test(s.name); });
  day.sections.forEach(function(sec, s){
   if(solo && !/^Entrenamiento/.test(sec.name)) return;
   sec.items.forEach(function(it, i){
    var m = String(it.reps||'').match(/^(\d+)\s*[×xX]\s*(.*)$/), k = s+'-'+i;
    out.push({s:s, i:i, k:k, name:it.name, tip:it.tip||'', tier:it.tier||'', serie:!!m, total:(m?+m[1]:1)+(P.extra[k]||0), meta:m?m[2]:String(it.reps||''), reps:String(it.reps||'')});
   });
  });
  return out;
 }
 function chequeado(P, ex){
  var suf = '-w'+semana(P)+'-'+P.dayId+'-'+ex.k, tc = (P.data&&P.data.trainingChecks)||{};
  return Object.keys(tc).some(function(k){ return tc[k] && k.slice(0,10)===P.hoy && k.slice(10)===suf; });
 }
 function hechas(P, ex){ var sp = (P.data&&P.data.setProgress)||{}; return sp[P.hoy+'-'+P.dayId+'-'+ex.k]||0; }
 function completo(P, ex){ return ex.serie ? (hechas(P,ex) >= ex.total || chequeado(P,ex)) : chequeado(P,ex); }
 function dk(P, ex){ return P.dayId+'-'+ex.k; }
 function setsHoy(P, ex){ var c = (P.data&&P.data.coachSets)||{}, a = c[dk(P,ex)]; return (a && a[P.hoy]) || []; }
 function ultimaVez(P, ex){
  var c = (P.data&&P.data.coachSets)||{}, m = c[dk(P,ex)]; if(!m) return null;
  var f = Object.keys(m).filter(function(d){ return d < P.hoy && m[d] && m[d].length; }).sort().pop(); if(!f) return null;
  var arr = m[f], mx = arr.reduce(function(a,b){ return (b.kg||0) > (a.kg||0) ? b : a; }, arr[0]);
  return {fecha:f, kg:mx.kg, reps:mx.reps, n:arr.length};
 }
 function actual(P){ var L = ejercicios(P); return L.find(function(e){ return e.k===P.cur; }) || null; }
 function elegir(P, ex){
  P.cur = ex ? ex.k : null; if(!ex){ P.kg=''; P.reps=''; return; }
  var hoySets = setsHoy(P, ex), last = hoySets[hoySets.length-1], uv = ultimaVez(P, ex), ld = P.data&&P.data.exerciseLoads&&P.data.exerciseLoads[dk(P,ex)];
  var kg = last ? last.kg : (ld ? num(ld) : (uv ? uv.kg : 0));
  P.kg = kg ? fmtKg(kg) : '';
  var rr = last ? last.reps : null; if(!rr){ var m = String(ex.meta).match(/(\d+)/); rr = m ? +m[1] : 10; }
  P.reps = String(rr);
 }
 function siguiente(P, desde){
  var L = ejercicios(P), i0 = Math.max(0, L.findIndex(function(e){ return e.k===desde; }));
  for(var d=1; d<=L.length; d++){ var e = L[(i0+d)%L.length]; if(!completo(P,e)) return e; }
  return null;
 }

 /* ── escritura ── */
 function upd(P, args){
  var ref = FB.db.collection('athletes').doc(P.fb);
  args.push('updatedAt', firebase.firestore.FieldValue.serverTimestamp());
  return ref.update.apply(ref, args);
 }
 function fp(){ var F = firebase.firestore.FieldPath; return new (Function.prototype.bind.apply(F, [null].concat(Array.prototype.slice.call(arguments))))(); }
 function serieHecha(P){
  var ex = actual(P); if(!ex || P.busy) return;
  var FV = firebase.firestore.FieldValue, kg = num(P.kg), reps = parseInt(P.reps,10)||0, hoy = P.hoy, key = dk(P,ex), spk = hoy+'-'+key;
  var D = P.data||{}, args = [];
  if(!ex.serie){
   args.push(fp('trainingChecks', hoy+'-w'+semana(P)+'-'+key), !chequeado(P,ex));
  } else {
   var n = hechas(P,ex); if(n >= ex.total) return;
   args.push(fp('setProgress', spk), n+1);
   if(kg > 0) args.push(fp('exerciseLoads', key), fmtKg(kg));
   args.push(fp('coachSets', key, hoy), FV.arrayUnion({n:n+1, kg:kg||null, reps:reps, ts:Date.now()}));
   if(n+1 >= ex.total){
    args.push(fp('trainingChecks', hoy+'-w'+semana(P)+'-'+key), true);
    if(kg > 0){
     var arr = ((D.loadHistory||{})[key]||[]).map(function(e){ return {date:e.date, kg:e.kg}; }), ix = arr.findIndex(function(e){ return e.date===hoy; });
     if(ix>=0) arr[ix].kg = kg; else arr.push({date:hoy, kg:kg});
     arr.sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0; });
     args.push(fp('loadHistory', key), arr);
     var prev = (D.exercisePRs||{})[key]||0; arr.forEach(function(e){ if(e.date!==hoy && e.kg>prev) prev = e.kg; });
     if(kg > prev) args.push(fp('exercisePRs', key), kg);
    }
   }
  }
  var llega = ex.serie ? (hechas(P,ex)+1 >= ex.total) : true;
  P.busy = true; pintar(P);
  upd(P, args).then(function(){
   P.busy = false;
   if(ex.serie){ P.restEnd = Date.now()+P.rest*1000; P.restTot = P.rest; P.beeped = false; }
   if((ex.serie && hechas(P,ex)+0 >= 0) ){ /* el snapshot ya refleja la serie */ }
   if(llega){ var nx = siguiente(P, ex.k); elegir(P, nx || ex); }
   pintar(P); resumen();
  }).catch(function(e){ P.busy = false; pintar(P); toast('No se guardó: '+(e && e.message || e), true); });
 }
 function deshacer(P){
  var ex = actual(P); if(!ex || !ex.serie || P.busy) return;
  var n = hechas(P,ex); if(n <= 0) return;
  var key = dk(P,ex), args = [fp('setProgress', P.hoy+'-'+key), n-1];
  if(chequeado(P,ex)) args.push(fp('trainingChecks', P.hoy+'-w'+semana(P)+'-'+key), false);
  var a = setsHoy(P,ex).slice(0,-1); args.push(fp('coachSets', key, P.hoy), a);
  P.busy = true; pintar(P);
  upd(P, args).then(function(){ P.busy = false; P.restEnd = 0; elegir(P, ex); pintar(P); }).catch(function(e){ P.busy = false; pintar(P); toast('No se pudo deshacer: '+e.message, true); });
 }

 /* ── UI ── */
 function css(){
  if(q('#ppcSesCss')) return;
  var st = document.createElement('style'); st.id = 'ppcSesCss';
  st.textContent = '\
#ppcSesFab{position:fixed;right:14px;bottom:84px;z-index:9000;background:#E8C15C;color:#14171B;border:0;border-radius:26px;padding:12px 18px;font:800 14px system-ui;box-shadow:0 6px 20px rgba(0,0,0,.45);cursor:pointer}\
#ppcSesOv{position:fixed;inset:0;z-index:100000;background:radial-gradient(120% 60% at 50% 0%,#2a2414 0%,#14171B 60%);color:#EDEBE4;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;overflow:hidden}\
#ppcSesOv *{box-sizing:border-box}\
#ppcSesOv .top{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #2c3138}\
#ppcSesOv .mono{font:600 11px ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#9BA1AA}\
#ppcSesOv .btn{background:#E8C15C;color:#14171B;border:0;border-radius:14px;padding:13px;font:800 16px system-ui;width:100%;cursor:pointer}\
#ppcSesOv .btn:disabled{opacity:.5}\
#ppcSesOv .b2{background:transparent;color:#EDEBE4;border:1px solid #3a4048;border-radius:12px;padding:8px 12px;font:600 13px system-ui;cursor:pointer}\
#ppcSesOv .grid{flex:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);align-items:stretch;gap:14px;padding:14px;min-height:0;overflow:hidden}\
#ppcSesOv .sc{height:100%;max-height:100%;background:#1d2127;border:1px solid #2c3138;border-radius:18px;padding:14px;display:flex;flex-direction:column;min-height:0;overflow:hidden}\
#ppcSesOv .sc.lista{border-color:#3fbf7f}\
#ppcSesOv .sc h2{font-size:20px;margin:0}\
#ppcSesOv .rest{font:800 22px ui-monospace,Menlo,monospace;color:#ff8a5c;min-width:70px;text-align:right}\
#ppcSesOv .rest.ok{color:#3fbf7f}\
#ppcSesOv select,#ppcSesOv input{background:#0f1215;color:#EDEBE4;border:1px solid #3a4048;border-radius:10px;padding:8px;font:600 14px system-ui}\
#ppcSesOv .ex{display:flex;align-items:center;gap:8px;padding:9px 8px;border-top:1px solid #2c3138;font-size:14px;cursor:pointer;border-radius:8px}\
#ppcSesOv .ex.d{color:#7b828c}#ppcSesOv .ex .c{margin-left:auto;font-weight:700;color:#9BA1AA}#ppcSesOv .ex.d .c{color:#3fbf7f}\
#ppcSesOv .cur{background:#262111;border:1px solid #E8C15C;border-radius:12px;padding:12px;margin:6px 0;cursor:default}\
#ppcSesOv .stp{display:flex;align-items:center;gap:6px;margin:8px 0}\
#ppcSesOv .stp button{width:44px;height:44px;border-radius:12px;border:1px solid #3a4048;background:#0f1215;color:#EDEBE4;font:800 20px system-ui;cursor:pointer}\
#ppcSesOv .stp input{width:88px;height:44px;text-align:center;font:800 20px system-ui}\
#ppcSesOv .stp small{font-size:11px;color:#9BA1AA;width:36px}\
#ppcSesOv .dots{display:flex;gap:6px;margin:6px 0}#ppcSesOv .dots i{width:16px;height:16px;border-radius:5px;border:1.5px solid #5a626c}#ppcSesOv .dots i.f{background:#E8C15C;border-color:#E8C15C}\
#ppcSesOv .lst{overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1 1 0;min-height:0;margin-top:8px}\
#ppcSesOv .tabs{display:none;gap:8px;padding:10px 14px 0}\
#ppcSesOv .tabs button{flex:1;background:#1d2127;color:#EDEBE4;border:1px solid #2c3138;border-radius:12px;padding:9px;font:700 13px system-ui}#ppcSesOv .tabs button.on{border-color:#E8C15C}\
#ppcSesOv .modal{position:absolute;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px}\
#ppcSesOv .box{background:#1d2127;border:1px solid #3a4048;border-radius:18px;padding:18px;max-width:520px;width:100%;max-height:90vh;overflow:auto}\
#ppcSesOv .grid.uno{grid-template-columns:minmax(0,1fr);max-width:640px;margin:0 auto;width:100%}\
@media(max-width:699px){#ppcSesOv .grid{grid-template-columns:minmax(0,1fr)}#ppcSesOv .tabs{display:flex}#ppcSesOv .sc.oculta{display:none}}';
  document.head.appendChild(st);
 }
 function ov(){ return q('#ppcSesOv'); }
 function cerrarOv(){
  if(tick){ clearInterval(tick); tick = null; }
  if(S){ S.P.forEach(function(P){ try{ P.unsub && P.unsub(); }catch(e){} }); }
  try{ wake && wake.release(); }catch(e){} wake = null;
  var o = ov(); if(o) o.remove(); S = null;
 }

 function setup(){
  css();
  if(!(typeof FB!=='undefined' && FB.db)){ toast('Firebase aún no está conectado. Inicia sesión en el panel.', true); return; }
  var o = ov(); if(o) o.remove();
  o = document.createElement('div'); o.id = 'ppcSesOv';
  var L = (typeof ATLETAS!=='undefined'?ATLETAS:[]).filter(function(a){ return typeof FB_ID!=='undefined' && FB_ID[a.id]; });
  var pres = L.filter(function(a){ return PRESENCIALES.indexOf(a.id)>=0; }), otros = L.filter(function(a){ return PRESENCIALES.indexOf(a.id)<0; });
  function opts(sel, solo){ return (solo?'<option value="">— Solo Alumno 1 (sesión individual) —</option>':'')+'<optgroup label="Presenciales">'+pres.map(function(a){ return '<option value="'+a.id+'"'+(a.id===sel?' selected':'')+'>'+esc(a.n)+'</option>'; }).join('')+'</optgroup><optgroup label="Otros">'+otros.map(function(a){ return '<option value="'+a.id+'">'+esc(a.n)+'</option>'; }).join('')+'</optgroup>'; }
  var prev = null; try{ prev = JSON.parse(localStorage.getItem(LS)||'null'); }catch(e){}
  if(prev && Date.now()-prev.start > 6*3600*1000) prev = null;
  o.innerHTML = '<div class="top"><div><div class="mono">Modo sesión presencial · prueba</div><b style="font-size:18px">¿Con quién(es) entrenas ahora?</b></div><button class="b2" id="sx">✕ Cerrar</button></div>'+
   '<div style="padding:20px;max-width:520px;margin:0 auto;width:100%"><div class="mono" style="margin-bottom:6px">Alumno 1</div><select id="sa" style="width:100%;margin-bottom:14px">'+opts('maria-jose')+'</select>'+
   '<div class="mono" style="margin-bottom:6px">Alumno 2 <span style="text-transform:none;letter-spacing:0">(opcional)</span></div><select id="sb" style="width:100%;margin-bottom:18px">'+opts('magdalena', true)+'</select>'+
   '<button class="btn" id="go">Iniciar sesión</button>'+
   (prev ? '<button class="b2" id="rs" style="width:100%;margin-top:10px">↻ Reanudar sesión de '+esc((atl(prev.a)||{}).n||prev.a)+(prev.b?' y '+esc((atl(prev.b)||{}).n||prev.b):'')+'</button>' : '')+
   '<p style="color:#9BA1AA;font-size:12px;margin-top:16px;line-height:1.5">Las series que marques aquí se guardan directo en la app de cada alumno (setProgress, carga y check del ejercicio). El atleta debe haber abierto su app al menos una vez.</p></div>';
  document.body.appendChild(o);
  q('#sx',o).onclick = cerrarOv;
  q('#go',o).onclick = function(){ var a = q('#sa',o).value, b = q('#sb',o).value; if(b && a===b){ toast('Elige dos alumnos distintos (o deja el Alumno 2 vacío para una sesión individual)', true); return; } iniciar(a, b, Date.now()); };
  if(prev) q('#rs',o).onclick = function(){ iniciar(prev.a, prev.b, prev.start); };
 }

 function iniciar(a, b, start){
  S = {start:start, P:[], activo:0};
  try{ localStorage.setItem(LS, JSON.stringify({a:a, b:b, start:start})); }catch(e){}
  [a,b].filter(Boolean).forEach(function(id, n){
   var A = atl(id) || {}, P = {slot:n, id:id, fb:FB_ID[id], name:A.n||id, tz:A.tz||TZ, data:null, dayId:null, cur:null, kg:'', reps:'', extra:{}, rest:60, restEnd:0, restTot:60, beeped:true, busy:false, err:null};
   P.hoy = fechaTz(P.tz); S.P.push(P);
   P.unsub = FB.db.collection('athletes').doc(P.fb).onSnapshot(function(doc){
    P.data = doc.exists ? doc.data() : null; P.err = doc.exists ? null : 'Este alumno aún no tiene su app abierta/sembrada en la nube.';
    if(P.data && !P.dayId && planDe(P)){ P.dayId = diaPorDefecto(P); var L = ejercicios(P); elegir(P, L.find(function(e){ return !completo(P,e); }) || L[0] || null); }
    var c = q('.sc[data-p="'+n+'"]'); if(c && c.contains(document.activeElement) && document.activeElement.tagName==='INPUT') return;
    pintar(P); resumen();
   }, function(e){ P.err = e.message; pintar(P); });
  });
  armar();
  pedirWake();
  try{ if(window.Notification && Notification.permission==='default') Notification.requestPermission(); }catch(e){}
  tick = setInterval(reloj, 250);
 }
 function pedirWake(){
  try{ if(!navigator.wakeLock || (wake && !wake.released)) return; navigator.wakeLock.request('screen').then(function(w){ wake = w; w.addEventListener('release', function(){ avisoWake(); }); avisoWake(); }).catch(function(){ wake = null; avisoWake(); }); }catch(e){}
 }
 function avisoWake(){ var e = q('#sesWake'); if(!e) return; var on = wake && !wake.released; e.textContent = on ? '🔆 Pantalla encendida' : '⚠️ Pantalla puede bloquearse'; e.style.color = on ? '#3fbf7f' : '#e0a03d'; }
 function avisar(P){
  try{ if(window.Notification && Notification.permission==='granted'){ var t = '⏱ '+P.name.split(' ')[0]+': ¡descanso listo!', o = {body:'Siguiente serie', tag:'ppc-ses-'+P.slot, renotify:true, vibrate:[200,100,200]}; if(navigator.serviceWorker && navigator.serviceWorker.getRegistration){ navigator.serviceWorker.getRegistration().then(function(r){ if(r) r.showNotification(t,o); else new Notification(t,o); }).catch(function(){ new Notification(t,o); }); } else new Notification(t,o); } }catch(e){}
 }
 function armar(){
  var o = ov(); o.innerHTML = '<div class="top"><div><div class="mono">Sesión presencial · <span id="sesHora"></span> · <span id="sesWake"></span></div><b style="font-size:17px">⏱ <span id="sesDur">0:00</span></b></div><div style="display:flex;gap:8px"><button class="b2" id="sm">Salir</button><button class="b2" id="sf" style="border-color:#E8C15C;color:#E8C15C">🏁 Terminar sesión</button></div></div>'+
   '<div class="tabs"'+(S.P.length===1?' style="display:none!important"':'')+'>'+S.P.map(function(P,n){ return '<button data-t="'+n+'" class="'+(n===S.activo?'on':'')+'">'+esc(P.name.split(' ')[0])+'</button>'; }).join('')+'</div>'+
   '<div class="grid'+(S.P.length===1?' uno':'')+'">'+S.P.map(function(P,n){ return '<div class="sc'+(n===S.activo?'':' oculta')+'" data-p="'+n+'"></div>'; }).join('')+'</div>';
  q('#sm',o).onclick = function(){ if(confirm('¿Salir? La sesión queda guardada y puedes reanudarla (no se descuenta nada).')) cerrarOv(); };
  q('#sf',o).onclick = terminar;
  qa('.tabs button',o).forEach(function(b){ b.onclick = function(){ S.activo = +b.dataset.t; qa('.tabs button',o).forEach(function(x){ x.classList.toggle('on', x===b); }); qa('.sc',o).forEach(function(c){ c.classList.toggle('oculta', +c.dataset.p!==S.activo); }); }; });
  S.P.forEach(pintar); avisoWake();
 }
 function resumen(){
  var o = ov(); if(!o) return;
  qa('.tabs button',o).forEach(function(b){ var P = S.P[+b.dataset.t], r = P.restEnd && Date.now()>=P.restEnd; b.style.color = r ? '#3fbf7f' : ''; });
 }
 function reloj(){
  var o = ov(); if(!o||!S) return;
  var d = q('#sesDur',o); if(d) d.textContent = hms(Date.now()-S.start);
  var h = q('#sesHora',o); if(h) h.textContent = new Intl.DateTimeFormat('es-CL',{timeZone:TZ,hour:'2-digit',minute:'2-digit'}).format(new Date());
  S.P.forEach(function(P){
   var c = q('.sc[data-p="'+P.slot+'"] .rest',o); if(!c) return;
   if(!P.restEnd){ c.textContent = '—'; c.className = 'rest'; return; }
   var rem = P.restEnd-Date.now();
   if(rem > 0){ c.textContent = mmss(rem); c.className = 'rest'; }
   else { c.textContent = '¡Lista!'; c.className = 'rest ok'; if(!P.beeped){ P.beeped = true; beep(P.slot===1); if(document.hidden) avisar(P); var cc = q('.sc[data-p="'+P.slot+'"]',o); if(cc) cc.classList.add('lista'); resumen(); } }
  });
 }
 function pintar(P){
  var o = ov(); if(!o) return; var c = q('.sc[data-p="'+P.slot+'"]', o); if(!c) return;
  if(!P.data || !planDe(P)){
   c.innerHTML = '<h2>'+esc(P.name)+'</h2><p style="color:#e0a03d;font-size:14px;line-height:1.5">'+esc(P.err || (P.data ? 'Este alumno no tiene el plan guardado en la nube todavía (abre su app una vez o guarda su plan desde el panel).' : 'Cargando…'))+'</p>';
   return;
  }
  var p = planDe(P), L = ejercicios(P), ex = actual(P);
  var totS = 0, hecS = 0, exOk = 0; L.forEach(function(e){ if(e.serie){ totS += e.total; hecS += Math.min(hechas(P,e), e.total); } if(completo(P,e)) exOk++; });
  var oldL = q('.lst', c), oldTop = oldL ? oldL.scrollTop : 0, hadList = !!oldL;
  var h = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div style="min-width:0"><h2>'+esc(P.name)+'</h2>'+
   '<select data-a="dia" style="margin-top:6px;max-width:100%">'+p.days.map(function(d){ return '<option value="'+esc(d.id)+'"'+(d.id===P.dayId?' selected':'')+'>'+esc(d.dayTag?d.dayTag+' · '+d.name:d.name)+'</option>'; }).join('')+'</select></div>'+
   '<div style="text-align:right"><div class="rest" data-rest>'+(P.restEnd?'':'—')+'</div><div style="margin-top:6px">'+[45,60,90,120].map(function(s){ return '<button class="b2" data-a="rest" data-v="'+s+'" style="padding:3px 7px;font-size:11px;margin-left:3px;'+(P.rest===s?'border-color:#E8C15C;color:#E8C15C':'')+'">'+s+'s</button>'; }).join('')+'</div></div></div>'+
   '<div class="mono" style="margin:8px 0 2px">'+exOk+'/'+L.length+' ejercicios · '+hecS+'/'+totS+' series</div><div class="lst">';
  L.forEach(function(e){
   var ok = completo(P,e), esC = ex && ex.k===e.k, n = hechas(P,e);
   if(!esC){ h += '<div class="ex'+(ok?' d':'')+'" data-a="sel" data-k="'+e.k+'"><span>'+(ok?'✓':'○')+'</span><span>'+esc(e.name)+'</span><span class="c">'+(e.serie?Math.min(n,e.total)+'/'+e.total:(ok?'✓':e.reps))+'</span></div>'; return; }
   var uv = ultimaVez(P,e), ld = P.data.exerciseLoads && P.data.exerciseLoads[dk(P,e)];
   h += '<div class="cur" id="cur'+P.slot+'"><b style="font-size:16px">'+esc(e.name)+'</b><div style="font-size:12px;color:#9BA1AA;margin-top:2px">'+esc(e.reps)+(e.tip?' · '+esc(e.tip):'')+'</div>'+
    '<div style="font-size:12px;color:#9BA1AA;margin-top:4px">'+(uv?'Última vez ('+uv.fecha.slice(8)+'-'+uv.fecha.slice(5,7)+'): '+fmtKg(uv.kg||0)+' kg × '+uv.reps:(ld?'Carga guardada: '+esc(ld)+' kg':'Sin registro previo'))+'</div>';
   if(e.serie){
    h += '<div class="dots">'+Array.apply(null,{length:e.total}).map(function(_,i){ return '<i class="'+(i<n?'f':'')+'"></i>'; }).join('')+'</div>'+
     '<div class="stp"><small>kg</small><button data-a="kg" data-v="-2.5">−</button><input data-a="kgi" inputmode="decimal" value="'+esc(P.kg)+'"><button data-a="kg" data-v="2.5">+</button></div>'+
     '<div class="stp"><small>reps</small><button data-a="rp" data-v="-1">−</button><input data-a="rpi" inputmode="numeric" value="'+esc(P.reps)+'"><button data-a="rp" data-v="1">+</button></div>'+
     '<button class="btn" data-a="hecha"'+(P.busy||n>=e.total?' disabled':'')+'>'+(n>=e.total?'Ejercicio completo':'✓ Serie '+(n+1)+' de '+e.total+' hecha')+'</button>'+
     '<div style="display:flex;gap:8px;margin-top:8px"><button class="b2" data-a="undo"'+(n?'':' disabled')+'>↶ Deshacer serie</button><button class="b2" data-a="mas">+ serie extra</button></div>';
   } else {
    h += '<button class="btn" style="margin-top:10px" data-a="hecha"'+(P.busy?' disabled':'')+'>'+(ok?'↶ Quitar check':'✓ Hecho')+'</button>';
   }
   h += '</div>';
  });
  h += '</div>'; c.innerHTML = h;
  c.classList.toggle('lista', !!P.restEnd && Date.now()>=P.restEnd);
  var nl = q('.lst', c), cu = q('#cur'+P.slot, c);
  if(nl){ nl.scrollTop = hadList ? oldTop : 0; if(cu){ var t = cu.offsetTop - nl.offsetTop; if(!hadList || t < nl.scrollTop || t+cu.offsetHeight > nl.scrollTop+nl.clientHeight) nl.scrollTop = Math.max(0, t-8); } }
  reloj();
 }
 function delegar(ev){
  var el = ev.target.closest && ev.target.closest('#ppcSesOv [data-a]'); if(!el || !S) return;
  var c = el.closest('.sc'); if(!c) return; var P = S.P[+c.dataset.p], a = el.dataset.a;
  if(a==='sel'){ var ex = ejercicios(P).find(function(e){ return e.k===el.dataset.k; }); elegir(P, ex); pintar(P); }
  else if(a==='kg'){ P.kg = fmtKg(Math.max(0, num(P.kg)+num(el.dataset.v))); pintar(P); }
  else if(a==='rp'){ P.reps = String(Math.max(0, (parseInt(P.reps,10)||0)+parseInt(el.dataset.v,10))); pintar(P); }
  else if(a==='hecha') serieHecha(P);
  else if(a==='undo') deshacer(P);
  else if(a==='mas'){ var e2 = actual(P); if(e2){ P.extra[e2.k] = (P.extra[e2.k]||0)+1; pintar(P); } }
  else if(a==='rest'){ P.rest = +el.dataset.v; pintar(P); }
 }
 function cambios(ev){
  var el = ev.target; if(!S || !el.dataset || !el.closest || !el.closest('#ppcSesOv')) return; var c = el.closest('.sc'); if(!c) return; var P = S.P[+c.dataset.p];
  if(el.dataset.a==='dia'){ P.dayId = el.value; P.restEnd = 0; var L = ejercicios(P); elegir(P, L.find(function(e){ return !completo(P,e); }) || L[0] || null); pintar(P); }
  else if(el.dataset.a==='kgi') P.kg = el.value;
  else if(el.dataset.a==='rpi') P.reps = el.value;
 }

 /* ── terminar ── */
 function saldoDe(P){ var r = (P.data&&P.data.sesiones&&P.data.sesiones.registro)||{}; var s = 0, n = 0, ya = false; Object.keys(r).forEach(function(k){ s += (r[k].q||0); n++; if(r[k].q<0 && r[k].d===P.hoy && /modo sesi/i.test(r[k].n||'')) ya = true; }); return {saldo:s, hay:n>0, ya:ya}; }
 function terminar(){
  var o = ov(), m = document.createElement('div'); m.className = 'modal';
  var rows = S.P.map(function(P,n){
   var L = ejercicios(P), ok = L.filter(function(e){ return completo(P,e); }).length, s = saldoDe(P), sets = 0;
   L.forEach(function(e){ if(e.serie) sets += Math.min(hechas(P,e), e.total); });
   return '<div style="padding:12px 0;border-top:1px solid #2c3138"><b>'+esc(P.name)+'</b><div style="font-size:13px;color:#9BA1AA;margin:3px 0 8px">'+ok+'/'+L.length+' ejercicios · '+sets+' series hoy'+(s.hay?' · saldo actual: '+s.saldo:' · sin paquete cargado')+'</div>'+
    '<label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" data-d="'+n+'"'+((s.hay && s.saldo>0 && !s.ya)?' checked':'')+(s.hay?'':' disabled')+' style="width:20px;height:20px"> Descontar 1 sesión presencial'+(s.ya?' <span style="color:#e0a03d">(ya descontada hoy)</span>':'')+'</label></div>';
  }).join('');
  m.innerHTML = '<div class="box"><b style="font-size:18px">Terminar sesión</b><div class="mono" style="margin:4px 0 10px">Duración '+hms(Date.now()-S.start)+'</div>'+rows+'<div style="display:flex;gap:8px;margin-top:14px"><button class="b2" id="mc" style="flex:1">Volver</button><button class="btn" id="mo" style="flex:2">Terminar</button></div></div>';
  o.appendChild(m); q('#mc',m).onclick = function(){ m.remove(); };
  q('#mo',m).onclick = function(){
   var jobs = [];
   S.P.forEach(function(P,n){
    var cb = q('[data-d="'+n+'"]',m);
    if(cb && cb.checked){
     var id = 's'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
     jobs.push(upd(P, [fp('sesiones','registro',id), {d:P.hoy, q:-1, n:'Sesión presencial · modo sesión', k:'uso', ts:Date.now()}]));
    }
   });
   q('#mo',m).disabled = true;
   Promise.all(jobs).then(function(){ toast(jobs.length ? 'Sesión terminada · '+jobs.length+' descontada'+(jobs.length>1?'s':'')+' ✓' : 'Sesión terminada ✓'); try{ localStorage.removeItem(LS); }catch(e){} cerrarOv(); })
    .catch(function(e){ q('#mo',m).disabled = false; toast('Error al descontar: '+e.message, true); });
  };
 }

 /* ── botón flotante ── */
 function fab(){
  if(q('#ppcSesFab')) return; css();
  var b = document.createElement('button'); b.id = 'ppcSesFab'; b.textContent = '👥 Sesión';
  b.onclick = function(){ ac = ac || null; try{ ac = ac || new (window.AudioContext||window.webkitAudioContext)(); ac.resume && ac.resume(); }catch(e){} if(!ov()) setup(); };
  document.body.appendChild(b);
 }
 document.addEventListener('visibilitychange', function(){ if(!S) return; if(!document.hidden){ pedirWake(); S.P.forEach(function(P){ if(P.restEnd && Date.now()>=P.restEnd && !P.beeped){ P.beeped = true; beep(P.slot===1); } }); reloj(); } });
 document.addEventListener('click', delegar); document.addEventListener('change', cambios); document.addEventListener('input', cambios);
 if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', fab); else fab();
 window.ppcSesionCoach = {abrir:setup};
})();
