/* PPC · Entreno v2 (maqueta 5): acordeón de ejercicios + vistas Sesión · Tonelaje · Historial.
   Solo se activa cuando la barra de 5 botones (ppc-dock.js) está activa. Apagar: localStorage.setItem('ppc_entreno2','0').
   Firestore (todo dentro de athletes/{id}): sesiones/{fecha_dia}, historialEjercicios/{ejercicioId_fecha}, resumenes/entrenamiento. */
(function(){
  'use strict';
  try{ if(localStorage.getItem('ppc_entreno2')==='0') return; }catch(e){}
  var vista='sesion', abierto=null, log={}, cargadoPara=null, inicio=null, hist=null, histCargando=false, filtro='', recordsHoy=[], finMostrado={};
  var origRender=null, guardarT=null, diaAbierto=false;

  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function slug(s){ return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
  function fmt(n){ return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.'); }
  function activo(){ try{ return document.body.classList.contains('ppcDock5') && typeof currentDay==='function' && !!document.getElementById('card'); }catch(e){ return false; } }
  function docId(){ return todayStr()+'_'+activeDay; }
  function num(v){ var n=parseFloat(String(v==null?'':v).replace(',','.')); return isNaN(n)?0:n; }
  function nombreAtleta(){ var h=document.getElementById('headerName'); return h?h.textContent.trim().split(' ')[0]:''; }

  /* ---------- datos del ejercicio ---------- */
  function info(s,i){
    var day=currentDay(), sec=day.sections[s], it=sec.items[i], isLast=i===sec.items.length-1;
    var comp=computeReps(it,sec.name,isLast,activeWeek), total=seriesDeExercicio(it,sec.name,comp.text);
    var rest=it.restSec||(it.tier==='principal'?90:60);
    var piram=null, m=String(comp.text).match(/[×xX]\s*(\d+(?:-\d+)+)/);
    if(m) piram=m[1].split('-').map(Number);
    var base=(String(comp.text).match(/[×xX]\s*(\d+)/)||[])[1];
    return {s:s,i:i,it:it,sec:sec.name,text:comp.text,total:total,rest:rest,piram:piram,baseReps:num(base)||num((String(comp.text).match(/(\d+)/)||[])[1])||10,key:s+'-'+i,notes:comp.notes};
  }
  function kgBase(e){ return num(loads[loadKeyFor(e.s,e.i)]); }
  function hechas(e){ return e.total?(setProgress[setProgressKeyFor(e.s,e.i)]||0):0; }
  function setVal(e,n){
    var L=log[e.key]&&log[e.key].sets&&log[e.key].sets[n];
    var tr=e.piram?(e.piram[n]!=null?e.piram[n]:e.piram[e.piram.length-1]):e.baseReps;
    return {r:L&&L.r!=null?L.r:tr, k:L&&L.k!=null?L.k:kgBase(e)};
  }
  function tonEj(e,soloHechas){
    var t=0,n=soloHechas?hechas(e):e.total||0; for(var j=0;j<n;j++){var v=setVal(e,j); t+=v.r*v.k;} return t;
  }
  function recorrer(fn){
    var day=currentDay(); day.sections.forEach(function(sec,s){ sec.items.forEach(function(it,i){ var e=info(s,i); if(e.total) fn(e); }); });
  }
  function calc(){
    var ton=0,plan=0,ser=0,serP=0,reps=0,exs=0;
    recorrer(function(e){ var h=hechas(e); ton+=tonEj(e,true); plan+=tonEj(e,false); ser+=h; serP+=e.total; if(h>0) exs++; for(var j=0;j<h;j++) reps+=setVal(e,j).r; });
    return {ton:ton,plan:plan,ser:ser,serP:serP,reps:reps,exs:exs};
  }

  /* ---------- Firestore ---------- */
  function cargarHoy(){
    var id=docId(); if(cargadoPara===id) return; cargadoPara=id; log={}; inicio=null;
    try{
      athleteRef.collection('sesiones').doc(id).get().then(function(d){
        if(cargadoPara!==id||!d.exists) return; var x=d.data(); inicio=x.inicio||null;
        (x.ejercicios||[]).forEach(function(e){ if(!e.ref) return; log[e.ref]={sets:(e.series||[]).map(function(s){return {r:s.reps,k:s.kg};})}; });
        render();
      }).catch(function(){});
    }catch(e){}
  }
  function guardar(cerrada){
    clearTimeout(guardarT);
    guardarT=setTimeout(function(){ guardarYa(cerrada); },700);
  }
  function guardarYa(cerrada){
    try{
      var day=currentDay(), hoy=todayStr(), c=calc(), ejs=[];
      recorrer(function(e){
        var h=hechas(e); if(!h&&!(log[e.key]&&log[e.key].sets)) return;
        var series=[]; for(var j=0;j<e.total;j++){ var v=setVal(e,j); series.push({n:j+1,reps:v.r,kg:v.k,descansoSeg:e.rest,hecha:j<h,tonelajeKg:j<h?v.r*v.k:0}); }
        var t=series.reduce(function(a,s){return a+s.tonelajeKg;},0), rp=series.reduce(function(a,s){return a+(s.hecha?s.reps:0);},0);
        ejs.push({ref:e.key,ejercicioId:slug(e.it.name),nombre:e.it.name,tier:e.it.tier||'',series:series,seriesHechas:h,reps:rp,tonelajeKg:t,mejorKg:Math.max.apply(null,[0].concat(series.filter(function(s){return s.hecha;}).map(function(s){return s.kg;})))});
      });
      if(!inicio&&c.ser>0) inicio=Date.now();
      var ts=firebase.firestore.FieldValue.serverTimestamp();
      var doc={fecha:hoy,dia:activeDay,nombreDia:day.name,semana:activeWeek,estado:cerrada?'completada':'en_curso',tonelajeKg:c.ton,
        volumen:{series:c.ser,reps:c.reps,ejercicios:c.exs},inicio:inicio,ejercicios:ejs,actualizadoEn:ts};
      athleteRef.collection('sesiones').doc(docId()).set(doc).then(function(){
        if(hist){ hist=hist.filter(function(h){return h.id!==docId();}); hist.unshift(Object.assign({id:docId()},doc,{actualizadoEn:null})); }
      }).catch(function(){});
      ejs.forEach(function(e){
        if(!e.seriesHechas) return;
        athleteRef.collection('historialEjercicios').doc(e.ejercicioId+'_'+hoy).set({ejercicio:e.nombre,ejercicioId:e.ejercicioId,fecha:hoy,sesionId:docId(),mejorKg:e.mejorKg,series:e.seriesHechas,reps:e.reps,tonelajeKg:e.tonelajeKg,actualizadoEn:ts}).catch(function(){});
      });
      if(cerrada) resumen();
    }catch(e){}
  }
  function resumen(){
    cargarHist(function(){
      var porSem={},porMes={};
      (hist||[]).forEach(function(h){
        if(!h.fecha) return; var mes=h.fecha.slice(0,7), d=new Date(h.fecha+'T12:00:00'); var y=d.getFullYear(); var onejan=new Date(y,0,1); var w=Math.ceil((((d-onejan)/86400000)+onejan.getDay()+1)/7); var sem=y+'-W'+(w<10?'0':'')+w;
        [[porSem,sem],[porMes,mes]].forEach(function(p){ var o=p[0][p[1]]=p[0][p[1]]||{tonelajeKg:0,series:0,reps:0,sesiones:0}; o.tonelajeKg+=h.tonelajeKg||0; o.series+=(h.volumen&&h.volumen.series)||0; o.reps+=(h.volumen&&h.volumen.reps)||0; o.sesiones++; });
      });
      try{ athleteRef.collection('resumenes').doc('entrenamiento').set({porSemana:porSem,porMes:porMes,ultimaSesion:todayStr(),actualizadoEn:firebase.firestore.FieldValue.serverTimestamp()}); }catch(e){}
    },true);
  }
  function cargarHist(cb,fuerza){
    if(hist&&!fuerza){ if(cb) cb(); return; }
    if(histCargando) return; histCargando=true;
    try{
      athleteRef.collection('sesiones').orderBy('fecha','desc').limit(120).get().then(function(q){
        hist=[]; q.forEach(function(d){ hist.push(Object.assign({id:d.id},d.data())); }); histCargando=false; if(cb) cb(); render();
      }).catch(function(){ hist=hist||[]; histCargando=false; if(cb) cb(); });
    }catch(e){ hist=hist||[]; histCargando=false; }
  }
  function ultimaMismoDia(){ return (hist||[]).find(function(h){ return h.dia===activeDay && h.fecha<todayStr() && h.tonelajeKg>0; }); }

  /* ---------- acciones ---------- */
  function puedeEditar(){
    if(!isWeekEditable(activeWeek)){ var cur=computeCurrentWeek(); showToast(activeWeek<cur?'Semana cerrada — ya finalizó en el calendario':'Semana aún no disponible — se abre en su fecha'); return false; }
    if(isDayComplete()){ showToast('Día completado y bloqueado ✓'); return false; }
    return true;
  }
  function leerFila(e,n){
    var r=document.querySelector('.pe-set[data-key="'+e.key+'"][data-n="'+n+'"]'); if(!r) return;
    var ri=r.querySelector('.pe-r'), ki=r.querySelector('.pe-k'); var L=log[e.key]=log[e.key]||{sets:[]};
    L.sets[n]={r:num(ri.value)||0,k:num(ki.value)||0};
  }
  function marcar(e,n){
    if(!puedeEditar()) return;
    var h=hechas(e);
    if(n===h){
      for(var j=0;j<=n;j++) if(!(log[e.key]&&log[e.key].sets&&log[e.key].sets[j])) { log[e.key]=log[e.key]||{sets:[]}; var v=setVal(e,j); log[e.key].sets[j]={r:v.r,k:v.k}; }
      leerFila(e,n);
      var ks=[]; for(var q=0;q<e.total;q++) ks.push(setVal(e,q).k);
      var kk=(n===e.total-1)?Math.max.apply(null,ks):setVal(e,n).k;
      if(kk>0){ loads[loadKeyFor(e.s,e.i)]=String(kk); saveField('exerciseLoads',loads); }
      marcarSerie(e.s,e.i,e.total);
      if(e.rest!==(e.it.tier==='principal'?DESCANSO_PRINCIPAL_SEG:DESCANSO_ACCESORIO_SEG)) abrirTemporizadorDescanso(e.rest,e.it.name);
      if(!inicio) inicio=Date.now();
      guardar(false);
    } else if(n===h-1){ desmarcarUltimaSerie(e.s,e.i); guardar(false); }
  }
  function toggleCheck(s,i){
    if(!puedeEditar()) return;
    var day=currentDay(), ex=entradaExistente(day,s,i);
    if(ex) checks[ex]=false; else { checks[keyFor(s,i)]=true; var k=loadKeyFor(s,i); registrarCargaHoy(k,num(loads[k]),s,i); }
    saveField('trainingChecks',checks); updateMesocicloSummary(); render(); renderTrainHistory(); revisarEntrenoCompleto();
  }

  /* ---------- CSS ---------- */
  function css(){
    if(document.getElementById('peCSS')) return;
    var st=document.createElement('style'); st.id='peCSS';
    st.textContent=[
    '#card.pe{padding:12px!important}',
    /* día abierto = pantalla completa: solo la tarjeta del día (sin semanas, sin otros días, sin encabezado ni barra) */
    'body.ppcDock5.peDia .wrap>*:not(#trainingView){display:none!important}body.ppcDock5.peDia #trainingView>*:not(#card){display:none!important}body.ppcDock5.peDia #ppcDock{display:none!important}',
    'body.ppcDock5.peDia #card.pe{margin-top:0!important;min-height:calc(100vh - 24px);min-height:calc(100dvh - 24px)}',
    'body.ppcDock5.peLista #card,body.ppcDock5.peLista #trainHistoryCard{display:none!important}',
    'body.ppcDock5.peLista #tabs .tab{cursor:pointer}',
    '#debugToast{pointer-events:none}',
    '#card.pe.pe-full .pe-ejh{margin:2px 0 12px}#card.pe.pe-full .pe-ejh .d{font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:rgba(244,241,234,.55)}#card.pe.pe-full .pe-ejh .t{font-size:22px;font-weight:800;line-height:1.2;color:#F6D879;margin-top:4px}',
    '#card.pe.pe-full .pe-ejb .pe-b{padding:0}#card.pe.pe-full .pe-chip{font-size:12.5px;padding:7px 12px}#card.pe.pe-full .pe-tip{font-size:14px;line-height:1.5;color:rgba(244,241,234,.85);background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:10px 12px;margin:8px 0}',
    '#card.pe.pe-full td{font-size:15px;padding:9px 2px}#card.pe.pe-full .pe-i{font-size:15px}#card.pe.pe-full .pe-ck{width:32px;height:32px}',
    '#card.pe.pe-full .pe-nav{display:flex;gap:8px;margin-top:18px}#card.pe.pe-full .pe-nav>*{flex:1}#card.pe.pe-full .pe-nav button{text-align:left;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);color:#F4F1EA;border-radius:14px;padding:9px 11px;font-family:inherit;cursor:pointer;min-width:0}',
    '#card.pe.pe-full .pe-nav button span{display:block;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:rgba(244,241,234,.55)}#card.pe.pe-full .pe-nav button b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#card.pe.pe-full .pe-nav button.sig{text-align:right;border-color:rgba(246,216,121,.5)}#card.pe.pe-full .pe-nav button.sig span{color:#F6D879}',  /* el aviso queda invisible (opacity 0) pero seguía tapando la parte de arriba */
    '.pe .pe-back{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);color:#F4F1EA;border-radius:14px;padding:7px 12px;font:700 12px inherit;font-family:inherit;cursor:pointer;margin-bottom:10px}',
    '.pe .pe-seg{display:flex;gap:4px;padding:4px;border-radius:18px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);margin:10px 0}',
    '.pe .pe-seg b{flex:1;text-align:center;padding:9px 0;border-radius:14px;font-size:12px;font-weight:700;color:rgba(244,241,234,.7);cursor:pointer}',
    '.pe .pe-seg b.on{background:linear-gradient(135deg,#F6D879,#C9A24B);color:#1a1405}',
    '.pe .pe-top{display:flex;justify-content:space-between;align-items:center}.pe .pe-top .t{font-size:17px;font-weight:800}.pe .pe-top .d{font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#F6D879}',
    '.pe .pe-lab{font-size:9px;letter-spacing:1.5px;text-transform:uppercase;color:rgba(244,241,234,.55);margin:12px 2px 6px}',
    '.pe .pe-ex{border:1px solid rgba(255,255,255,.14);border-radius:16px;background:linear-gradient(135deg,rgba(255,255,255,.09),rgba(255,255,255,.03));margin-bottom:7px;overflow:hidden}',
    '.pe .pe-ex.open{border-color:rgba(246,216,121,.6)}.pe .pe-h{display:flex;justify-content:space-between;align-items:center;padding:12px 13px;cursor:pointer;gap:8px}',
    '.pe .pe-h .n{font-size:13px;font-weight:700}.pe .pe-ex.open .pe-h .n{color:#F6D879;font-size:14px}.pe .pe-h .s{font-size:10px;color:rgba(244,241,234,.6);white-space:nowrap}',
    '.pe .pe-b{padding:0 12px 12px}.pe .pe-chips{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 8px}.pe .pe-chip{padding:5px 10px;border-radius:12px;font-size:11px;font-weight:700;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06)}',
    '.pe .pe-tip{font-size:11px;color:rgba(244,241,234,.65);margin-bottom:8px;line-height:1.4}',
    '.pe table{width:100%;border-collapse:collapse}.pe th{font-size:8px;letter-spacing:1.2px;text-transform:uppercase;color:rgba(244,241,234,.5);font-weight:600;padding:5px 0}',
    '.pe td{text-align:center;padding:6px 2px;border-top:1px solid rgba(255,255,255,.09);font-weight:700;font-size:13px}.pe tr.done td{color:#F6D879}.pe tr.cur td{background:rgba(246,216,121,.12)}',
    '.pe input.pe-i{width:54px;text-align:center;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:10px;color:inherit;font:inherit;font-weight:700;padding:6px 2px}',
    '.pe .pe-ck{width:26px;height:26px;border-radius:50%;display:inline-grid;place-items:center;border:1.6px solid rgba(255,255,255,.35);font-size:13px;cursor:pointer}.pe .pe-ck.on{background:#F6D879;border-color:#F6D879;color:#1a1405}',
    '.pe .pe-bar{height:8px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden}.pe .pe-bar i{display:block;height:100%;background:linear-gradient(90deg,#C9A24B,#F6D879)}',
    '.pe .pe-box{border:1px solid rgba(255,255,255,.15);border-radius:18px;background:linear-gradient(135deg,rgba(255,255,255,.10),rgba(255,255,255,.04));padding:12px 14px;margin-top:10px}',
    '.pe .pe-big{font-size:34px;font-weight:800;color:#F6D879;line-height:1.05}.pe .pe-mu{font-size:11px;color:rgba(244,241,234,.62)}',
    '.pe .pe-row{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid rgba(255,255,255,.09);font-size:12px}.pe .pe-row:first-child{border-top:0}',
    '.pe .pe-btn{display:block;width:100%;text-align:center;padding:12px;border-radius:16px;font-weight:800;background:linear-gradient(135deg,#F6D879,#C9A24B);color:#1a1405;border:0;font-size:14px;margin-top:8px}',
    '.pe .pe-chipb{display:inline-block;padding:7px 12px;border-radius:14px;font-size:11px;font-weight:700;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);margin:0 6px 6px 0;cursor:pointer}.pe .pe-chipb.on{background:linear-gradient(135deg,#F6D879,#C9A24B);color:#1a1405;border-color:transparent}',
    '#peFin{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.72);backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center}',
    '#peFin .sh{width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:30px 30px 0 0;padding:20px 16px 26px;background:linear-gradient(160deg,rgba(60,52,32,.96),rgba(12,12,16,.98));border:1px solid rgba(255,255,255,.18);color:#f4f1ea}',
    '#peFin .big{font-size:26px;font-weight:800;text-align:center;margin:6px 0}#peFin .k{display:flex;gap:8px;margin:12px 0}#peFin .k div{flex:1;border:1px solid rgba(255,255,255,.15);border-radius:16px;padding:10px;background:rgba(255,255,255,.06)}',
    '#peFin .k b{display:block;font-size:22px;color:#F6D879}#peFin .k span{font-size:9px;letter-spacing:1.3px;text-transform:uppercase;color:rgba(244,241,234,.55)}',
    '#peRec{position:fixed;left:12px;right:12px;top:14px;z-index:99998;border-radius:18px;padding:12px 14px;background:linear-gradient(135deg,rgba(246,216,121,.95),rgba(201,162,75,.95));color:#1a1405;font-weight:800;box-shadow:0 10px 30px rgba(0,0,0,.5);animation:peIn .35s ease}@keyframes peIn{from{transform:translateY(-30px);opacity:0}to{transform:none;opacity:1}}'
    ].join('\n'); document.head.appendChild(st);
  }

  /* ---------- vistas ---------- */
  function seg(){ return '<div class="pe-seg">'+[['sesion','Sesión'],['tonelaje','Tonelaje'],['historial','Historial']].map(function(v){return '<b data-v="'+v[0]+'" class="'+(vista===v[0]?'on':'')+'">'+v[1]+'</b>';}).join('')+'</div>'; }
  function barraTon(){ var c=calc(); return '<div class="pe-box"><div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div class="pe-mu" style="font-size:9px;letter-spacing:1.4px;text-transform:uppercase">Tonelaje de hoy</div><div style="font-size:22px;font-weight:800;color:#F6D879">'+fmt(c.ton)+' <span style="font-size:11px">kg</span></div></div><div style="text-align:right"><div class="pe-mu" style="font-size:9px;letter-spacing:1.4px;text-transform:uppercase">Volumen</div><div style="font-size:14px;font-weight:800">'+c.ser+'/'+c.serP+' series · '+c.reps+' reps</div></div></div><div class="pe-bar" style="margin-top:8px"><i style="width:'+(c.plan?Math.min(100,c.ton/c.plan*100):0).toFixed(0)+'%"></i></div></div>'; }
  /* indicaciones + series de un ejercicio (se usa en la pantalla completa del ejercicio) */
  function cuerpoEj(e,it,ok,key){
    var h='';
    h+='<div class="pe-b"><div class="pe-chips">'+(e.total?'<div class="pe-chip">'+esc(e.text)+'</div><div class="pe-chip">⏱ '+e.rest+' s</div>':'<div class="pe-chip">'+esc(it.reps)+'</div>')+(it.tier?'<div class="pe-chip" style="color:#F6D879">'+esc(it.tier)+'</div>':'')+'</div>';
    if(it.tip) h+='<div class="pe-tip">'+esc(it.tip)+'</div>';
    (e.notes||[]).forEach(function(n){ h+='<div class="pe-tip" style="color:#F6D879">'+esc(n)+'</div>'; });
    if(e.total){
      var hh=hechas(e);
      h+='<table><tr><th>Serie</th><th>Reps</th><th>Carga kg</th><th>Tonelaje</th><th></th></tr>';
      for(var n=0;n<e.total;n++){ var v=setVal(e,n), d=n<hh, c=n===hh;
        h+='<tr class="pe-set '+(d?'done':(c?'cur':''))+'" data-key="'+key+'" data-n="'+n+'"><td>'+(n+1)+'</td><td><input class="pe-i pe-r" inputmode="numeric" value="'+v.r+'"></td><td><input class="pe-i pe-k" inputmode="decimal" placeholder="kg" value="'+(v.k||'')+'"></td><td>'+fmt(v.r*v.k)+'</td><td><span class="pe-ck '+(d?'on':'')+'" data-k="'+key+'" data-n="'+n+'">'+(d?'✓':'')+'</span></td></tr>'; }
      h+='</table>';
    } else { h+='<button class="pe-btn" data-chk="'+key+'">'+(ok?'Desmarcar':'Marcar como hecho ✓')+'</button>'; }
    h+='<div style="margin-top:6px"><a href="'+videoSearchUrl(it.name)+'" target="_blank" rel="noopener" style="color:#F6D879;font-size:11px">▶ técnica</a></div></div>';
    return h;
  }
  function vSesion(){
    var day=currentDay(), h='';
    day.sections.forEach(function(sec,s){
      h+='<div class="pe-lab">'+esc(sec.name)+'</div>';
      sec.items.forEach(function(it,i){
        var e=info(s,i), ok=checkedFor(day,s,i), key=e.key, op=abierto===key;
        var resumenTxt=e.total?(hechas(e)+'/'+e.total+' · '+esc(e.text.replace(/^\d+\s*[×xX]\s*/,''))+(kgBase(e)?' · '+kgBase(e)+' kg':'')):esc(it.reps);
        h+='<div class="pe-ex '+(op?'open':'')+'"><div class="pe-h" data-k="'+key+'"><div class="n">'+(ok?'✓ ':'○ ')+esc(it.name)+'</div><div class="s">'+resumenTxt+(op?' ▾':' ▸')+'</div></div>';
        h+='</div>';
      });
    });
    return h+barraTon();
  }
  function vTonelaje(){
    cargarHist(); var c=calc(), prev=ultimaMismoDia(), h='<div class="pe-box" style="text-align:center"><div class="pe-mu" style="letter-spacing:1.4px;text-transform:uppercase;font-size:9px">Tonelaje total del día</div><div class="pe-big">'+fmt(c.ton)+' kg</div><div class="pe-mu">Plan completo: '+fmt(c.plan)+' kg · '+c.serP+' series</div>';
    if(prev&&c.ser>=c.serP) h+='<div style="margin-top:6px;font-size:12px;font-weight:700;color:'+(c.ton>=prev.tonelajeKg?'#8be28b':'#f0a070')+'">'+(c.ton>=prev.tonelajeKg?'▲ +':'▼ ')+fmt(c.ton-prev.tonelajeKg)+' kg vs '+prev.fecha+'</div>'; else if(prev) h+='<div class="pe-mu" style="margin-top:6px">Sesión anterior ('+prev.fecha+'): '+fmt(prev.tonelajeKg)+' kg</div>';
    h+='</div><div class="pe-box"><div class="pe-lab" style="margin-top:0">Por ejercicio</div>';
    recorrer(function(e){ var t=tonEj(e,true), p=tonEj(e,false); h+='<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;font-size:12px"><span>'+esc(e.it.name)+'</span><b style="color:#F6D879">'+fmt(t)+' kg</b></div><div class="pe-bar" style="margin-top:4px"><i style="width:'+(p?Math.min(100,t/p*100):0).toFixed(0)+'%"></i></div></div>'; });
    h+='</div>'; var ult=(hist||[]).filter(function(x){return x.dia===activeDay;}).slice(0,5).reverse();
    if(ult.length){ var mx=Math.max.apply(null,ult.map(function(x){return x.tonelajeKg||0;}).concat([c.ton,1])); h+='<div class="pe-box"><div class="pe-lab" style="margin-top:0">Últimas sesiones de este día</div><div style="display:flex;gap:6px;align-items:flex-end;height:110px">'+ult.map(function(x){return '<div style="flex:1;text-align:center"><div style="height:'+((x.tonelajeKg||0)/mx*80).toFixed(0)+'px;border-radius:6px 6px 2px 2px;background:linear-gradient(#F6D879,#C9A24B)"></div><div class="pe-mu" style="font-size:9px;margin-top:3px">'+x.fecha.slice(5)+'</div><div style="font-size:10px;font-weight:700">'+((x.tonelajeKg||0)/1000).toFixed(1)+'k</div></div>';}).join('')+'</div></div>'; }
    return h;
  }
  function vHistorial(){
    cargarHist(); if(!hist) return '<div class="pe-box pe-mu">Cargando historial…</div>';
    if(!hist.length) return '<div class="pe-box pe-mu">Todavía no hay entrenamientos guardados. Al marcar tus series quedarán aquí con su tonelaje y volumen.</div>';
    var nombres={}; hist.forEach(function(x){ (x.ejercicios||[]).forEach(function(e){ nombres[e.nombre]=(nombres[e.nombre]||0)+1; }); });
    var top=Object.keys(nombres).sort(function(a,b){return nombres[b]-nombres[a];}).slice(0,6);
    var h='<div style="margin:10px 0 4px"><span class="pe-chipb '+(!filtro?'on':'')+'" data-f="">Todos</span>'+top.map(function(n){return '<span class="pe-chipb '+(filtro===n?'on':'')+'" data-f="'+esc(n)+'">'+esc(n.slice(0,18))+'</span>';}).join('')+'<span class="pe-chipb" data-exp="1">⬇ Excel (CSV)</span></div><div class="pe-box">';
    if(!filtro){
      var mx=Math.max.apply(null,hist.map(function(x){return x.tonelajeKg||0;}));
      hist.slice(0,30).forEach(function(x){ h+='<div class="pe-row"><div><b>'+x.fecha+(x.tonelajeKg===mx&&mx>0?' 🏆':'')+'</b><div class="pe-mu">'+esc(x.nombreDia||x.dia)+' · '+((x.volumen&&x.volumen.series)||0)+' series · '+((x.volumen&&x.volumen.reps)||0)+' reps'+(x.estado==='en_curso'?' · en curso':'')+'</div></div><b style="color:#F6D879;font-size:15px">'+fmt(x.tonelajeKg||0)+' kg</b></div>'; });
    } else {
      h+='<div class="pe-lab" style="margin-top:0">'+esc(filtro)+' · evolución</div><table><tr><th style="text-align:left">Fecha</th><th>Mejor kg</th><th>Reps</th><th>Ton. kg</th></tr>';
      hist.forEach(function(x){ (x.ejercicios||[]).forEach(function(e){ if(e.nombre===filtro&&e.seriesHechas) h+='<tr><td style="text-align:left">'+x.fecha+'</td><td>'+e.mejorKg+'</td><td>'+e.reps+'</td><td>'+fmt(e.tonelajeKg)+'</td></tr>'; }); });
      h+='</table>';
    }
    return h+'</div>';
  }
  function exportar(){
    var f=['fecha;dia;ejercicio;serie;reps;kg;tonelaje_kg;hecha'];
    (hist||[]).forEach(function(x){ (x.ejercicios||[]).forEach(function(e){ (e.series||[]).forEach(function(s){ f.push([x.fecha,x.nombreDia||x.dia,e.nombre,s.n,s.reps,s.kg,s.tonelajeKg,s.hecha?'si':'no'].join(';')); }); }); });
    var b=new Blob(['﻿'+f.join('\n')],{type:'text/csv'}), a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='mis-entrenamientos.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- pantalla completa del ejercicio ---------- */
  function ordenEj(){ var o=[]; currentDay().sections.forEach(function(sec,s){ sec.items.forEach(function(it,i){ o.push(s+'-'+i); }); }); return o; }
  function vEjercicio(){
    var day=currentDay(), p=abierto.split('-'), s=+p[0], i=+p[1], sec=day.sections[s], it=sec&&sec.items[i];
    if(!it){ abierto=null; return null; }
    var e=info(s,i), ok=checkedFor(day,s,i), o=ordenEj(), k=o.indexOf(abierto), ant=o[k-1], sig=o[k+1];
    var nom=function(key){ var q=key.split('-'); return day.sections[+q[0]].items[+q[1]].name; };
    var h='<button type="button" class="pe-back" id="peBackEj">← '+esc(day.dayTag)+'</button>'+
      '<div class="pe-ejh"><div class="d">'+esc(sec.name)+' · ejercicio '+(k+1)+' de '+o.length+'</div><div class="t">'+(ok?'✓ ':'')+esc(it.name)+'</div></div>'+
      '<div class="pe-ejb">'+cuerpoEj(e,it,ok,abierto)+'</div>'+
      '<div class="pe-nav">'+(ant?'<button type="button" data-nav="'+ant+'"><span>‹ Anterior</span><b>'+esc(nom(ant))+'</b></button>':'<i></i>')+
      (sig?'<button type="button" data-nav="'+sig+'" class="sig"><span>Siguiente ›</span><b>'+esc(nom(sig))+'</b></button>':'<button type="button" id="peFinDia" class="sig"><span>Listo</span><b>Volver al día</b></button>')+'</div>';
    return h;
  }
  function abrirEj(key){
    var nuevo=!abierto; abierto=key;
    if(nuevo){ try{ history.pushState({peDia:1,peEj:1},''); }catch(e){} }
    render(); try{ window.scrollTo(0,0); }catch(e){}
  }
  function cerrarEj(){
    if(!abierto) return;
    try{ if(history.state && history.state.peEj){ history.back(); return; } }catch(e){}
    var k=abierto; abierto=null; render(); alEjercicio(k);
  }
  function alEjercicio(k){
    setTimeout(function(){ try{ var x=document.querySelector('#card .pe-h[data-k="'+k+'"]'); if(x) x.scrollIntoView({block:'center'}); }catch(e){} }, 30);
  }

  /* ---------- render principal ---------- */
  function render(){
    if(!activo()){ if(origRender) return origRender(); return; }
    css(); cargarHoy();
    var card=document.getElementById('card'), day=currentDay(), ct=countProgress(day);
    card.classList.add('pe');
    var ej=(vista==='sesion' && abierto) ? vEjercicio() : null;
    card.classList.toggle('pe-full', !!ej);
    if(ej){ card.innerHTML=ej; } else {
    var cuerpo=vista==='sesion'?vSesion():(vista==='tonelaje'?vTonelaje():vHistorial());
    card.innerHTML='<button type="button" class="pe-back" id="peBack">← Días</button><div class="pe-top"><div><div class="d">'+esc(day.dayTag)+'</div><div class="t">'+esc(day.name)+'</div></div><div class="pe-chip" style="padding:6px 11px;border-radius:14px;border:1px solid rgba(255,255,255,.16);font-weight:800;color:#F6D879">'+ct.done+'/'+ct.total+'</div></div>'+seg()+cuerpo;
    }
    var bk=document.getElementById('peBack'); if(bk) bk.onclick=cerrarDia;
    var bkE=document.getElementById('peBackEj'); if(bkE) bkE.onclick=cerrarEj;
    var fd=document.getElementById('peFinDia'); if(fd) fd.onclick=cerrarEj;
    card.querySelectorAll('[data-nav]').forEach(function(x){ x.onclick=function(){ abierto=x.dataset.nav; render(); try{ window.scrollTo(0,0); }catch(e){} }; });
    card.querySelectorAll('.pe-seg b').forEach(function(b){ b.onclick=function(){ vista=b.dataset.v; render(); }; });
    card.querySelectorAll('.pe-h').forEach(function(x){ x.onclick=function(){ abrirEj(x.dataset.k); }; });
    card.querySelectorAll('.pe-ck').forEach(function(x){ x.onclick=function(){ var p=x.dataset.k.split('-'); marcar(info(p[0],p[1]),+x.dataset.n); }; });
    card.querySelectorAll('.pe-set input').forEach(function(inp){ inp.onchange=function(){ var tr=inp.closest('.pe-set'), p=tr.dataset.key.split('-'), e=info(p[0],p[1]); if(!puedeEditar()){render();return;} leerFila(e,+tr.dataset.n); guardar(false); render(); }; });
    card.querySelectorAll('[data-chk]').forEach(function(x){ x.onclick=function(){ var p=x.dataset.chk.split('-'); toggleCheck(p[0],p[1]); }; });
    card.querySelectorAll('[data-f]').forEach(function(x){ x.onclick=function(){ filtro=x.dataset.f; render(); }; });
    card.querySelectorAll('[data-exp]').forEach(function(x){ x.onclick=exportar; });
  }

  /* ---------- récord + sesión terminada ---------- */
  function bannerRecord(nombre,prev,nuevo){
    var o=document.getElementById('peRec'); if(o) o.remove();
    var d=document.createElement('div'); d.id='peRec'; d.innerHTML='🏆 ¡Nuevo récord!<div style="font-weight:600;font-size:12px">'+esc(nombre)+' · '+nuevo+' kg · +'+(nuevo-prev)+' kg</div>'; document.body.appendChild(d); setTimeout(function(){ d.remove(); },4200);
  }
  function mostrarFin(){
    var clave=docId(); if(finMostrado[clave]) return; finMostrado[clave]=1; guardarYa(true);
    var c=calc(), prev=ultimaMismoDia(), dur=inicio?Math.max(1,Math.round((Date.now()-inicio)/60000)):null, ct=countProgress(currentDay());
    var o=document.createElement('div'); o.id='peFin';
    o.innerHTML='<div class="sh"><div style="text-align:center;font-size:44px">💪</div><div class="big">¡Buen trabajo, '+esc(nombreAtleta())+'!</div><div class="pe-mu" style="text-align:center;color:rgba(244,241,234,.6);font-size:12px">'+(dur?dur+' min · ':'')+ct.done+' ejercicios completos</div>'+
      '<div class="k"><div><span>Tonelaje</span><b>'+fmt(c.ton)+' kg</b></div><div><span>Series</span><b>'+c.ser+'</b></div><div><span>Récords</span><b>'+recordsHoy.length+'</b></div></div>'+
      (prev?'<div style="text-align:center;font-weight:700;margin-bottom:8px;color:'+(c.ton>=prev.tonelajeKg?'#8be28b':'#f0a070')+'">'+(c.ton>=prev.tonelajeKg?'▲ +':'▼ ')+fmt(c.ton-prev.tonelajeKg)+' kg vs tu sesión anterior</div>':'')+
      (recordsHoy.length?'<div style="border:1px solid rgba(255,255,255,.15);border-radius:16px;padding:8px 12px;background:rgba(255,255,255,.05)">'+recordsHoy.map(function(r){return '<div class="pe-row" style="display:flex;justify-content:space-between;padding:7px 0"><span>🏆 '+esc(r.nombre)+'</span><b style="color:#F6D879">'+r.prev+' → '+r.nuevo+' kg</b></div>';}).join('')+'</div>':'')+
      '<button class="pe-btn" id="peVer" style="display:block;width:100%;padding:13px;border-radius:16px;font-weight:800;background:linear-gradient(135deg,#F6D879,#C9A24B);color:#1a1405;border:0;margin-top:12px">Ver mi progreso</button><button id="peCerrar" style="display:block;width:100%;padding:12px;margin-top:8px;border-radius:16px;background:rgba(255,255,255,.08);color:inherit;border:1px solid rgba(255,255,255,.16);font-weight:700">Cerrar</button></div>';
    document.body.appendChild(o);
    o.querySelector('#peCerrar').onclick=function(){ o.remove(); };
    o.querySelector('#peVer').onclick=function(){ o.remove(); try{ window.ppcDock&&window.ppcDock.ir('progress'); }catch(e){} };
  }

  /* ---------- día en pantalla completa ---------- */
  function sincronizarModo(){
    var b=document.body, en=activo() && typeof activeView!=='undefined' && activeView==='training';
    if(!en){ diaAbierto=false; abierto=null; }
    b.classList.toggle('peDia', en && diaAbierto);
    b.classList.toggle('peLista', en && !diaAbierto);
  }
  function abrirDia(){
    if(!diaAbierto){ diaAbierto=true; abierto=null; try{ history.pushState({peDia:1},''); }catch(e){} }
    try{ window.scrollTo(0,0); }catch(e){}
  }
  function cerrarDia(){
    if(!diaAbierto) return;
    try{ if(history.state && history.state.peDia){ history.back(); return; } }catch(e){}
    diaAbierto=false; abierto=null; sincronizarModo(); alListado();
  }
  /* al volver, deja a la vista la lista de días */
  function alListado(){
    setTimeout(function(){ try{ var t=document.getElementById('tabs'); if(t) t.scrollIntoView({block:'center'}); }catch(e){} }, 30);
  }
  window.addEventListener('popstate', function(){
    var st=history.state||{};
    if(abierto && !st.peEj){ var k=abierto; abierto=null; try{ render(); }catch(e){} alEjercicio(k); if(st.peDia) return; }
    if(diaAbierto && !st.peDia){ diaAbierto=false; abierto=null; sincronizarModo(); alListado(); }
  });
  /* tocar un día (en fase de captura, antes del manejador de la app) lo abre a pantalla completa */
  document.addEventListener('click', function(e){
    var t=e.target && e.target.closest && e.target.closest('#tabs .tab'); if(!t || !activo()) return;
    abrirDia(); setTimeout(function(){ sincronizarModo(); try{ window.scrollTo(0,0); }catch(x){} }, 0);
  }, true);

  /* ---------- enganche a la app ---------- */
  function iniciar(){
    if(typeof renderCard!=='function'||typeof marcarSerie!=='function'||typeof athleteRef==='undefined') return setTimeout(iniciar,400);
    origRender=window.renderCard; window.renderCard=render;
    var oAll=window.renderAll; if(typeof oAll==='function') window.renderAll=function(){ var r=oAll.apply(this,arguments); try{ sincronizarModo(); }catch(e){} return r; };
    var oReg=window.registrarCargaHoy; window.registrarCargaHoy=function(k,n,s,i){
      var prev=0; try{ prev=prevRecord(k); }catch(e){}
      oReg.apply(this,arguments);
      try{ if(activo()&&n>prev&&prev>0){ var it=currentDay().sections[s].items[i]; recordsHoy.push({nombre:it.name,prev:prev,nuevo:n}); bannerRecord(it.name,prev,n); } }catch(e){}
    };
    var oRev=window.revisarEntrenoCompleto; window.revisarEntrenoCompleto=function(){ oRev.apply(this,arguments); try{ if(activo()&&isDayComplete()) setTimeout(mostrarFin,500); }catch(e){} };
    window.ppcEntreno={abrirDia:function(){ abrirDia(); sincronizarModo(); },cerrarDia:cerrarDia,render:render,calc:calc,guardar:function(){guardarYa(false);},apagar:function(){ try{localStorage.setItem('ppc_entreno2','0');}catch(e){} location.reload(); }};
    try{ render(); sincronizarModo(); }catch(e){}
    setInterval(function(){ try{ sincronizarModo(); }catch(e){} }, 1500);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();
