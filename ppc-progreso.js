/* PPC · «Mi progreso» (formato 3: progreso unificado) · v1
   Una sola pantalla con 4 pestañas: Peso · Medidas · Récords · Logros.
   Solo se activa con la barra de 5 botones (ppc-dock.js). Apagar: localStorage.setItem('ppc_progreso2','0') y recargar.
   No escribe datos nuevos: usa progressLog, loadHistory/exercisePRs, insignias y el historial de entrenos que ya existen.
   El formulario de registro, las fotos, el historial de pesos, todas las cargas y el cumplimiento se mueven
   (no se copian) dentro de las pestañas, así siguen funcionando igual. */
(function(){
  'use strict';
  try{ if(localStorage.getItem('ppc_progreso2')==='0') return; }catch(e){}
  var tab='peso', recSel=null, regAbierto=false, cargasAbierto=false;

  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function n1(v){ return (Math.round(v*10)/10).toLocaleString('es-CL',{minimumFractionDigits:1,maximumFractionDigits:1}); }
  function n0(v){ return Math.round(v).toLocaleString('es-CL'); }
  function fd(d){ return new Date(d+'T00:00:00'); }
  function hoy(){ try{ return todayStr(); }catch(e){ return new Date().toISOString().slice(0,10); } }
  function ddmm(d){ return d ? d.slice(8,10)+'-'+d.slice(5,7) : ''; }
  var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  function largo(d){ var x=fd(d); return x.getDate()+' de '+MESES[x.getMonth()]; }
  function hace(d){
    var n=Math.round((fd(hoy())-fd(d))/864e5);
    if(n<=0) return 'hoy'; if(n===1) return 'ayer'; if(n<7) return 'hace '+n+' días';
    if(n<14) return 'hace 1 semana'; if(n<60) return 'hace '+Math.floor(n/7)+' semanas';
    return 'hace '+Math.floor(n/30)+' meses';
  }
  var EMO={primer_paso:'👟',racha_hierro:'🔥',mes_acero:'🛡️',mesociclo_cumplido:'🏁',sin_excusas:'⚡',semana_objetivo:'🥗',viajero_consciente:'✈️',constancia_real:'📅',proteina_al_dia:'🥚',checkin_honesto:'💬',rebote:'🔄',mente_estable:'🧠',autoconocimiento:'🧭',primera_foto:'📸',seguimiento_fiel:'📷',medida_a_medida:'📏'};
  function emo(id){ return EMO[id]||'🏅'; }
  function activo(){ return document.body.classList.contains('ppcDock5') && !!$('progressView'); }
  function ver(){ try{ return activeView; }catch(e){ return ''; } }

  /* ---------- datos ---------- */
  function pesos(){
    try{ return progressLog.filter(function(e){ return e && e.weight!=null && !isNaN(e.weight); })
      .slice().sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0; }); }catch(e){ return []; }
  }
  function sesiones(){
    try{ return trainHistoryByDay(); }catch(e){ return []; }   /* más reciente primero */
  }
  function umbral(){ try{ return UMBRAL_DIA_CUMPLIDO; }catch(e){ return 80; } }
  function racha(){
    var s=sesiones(), u=umbral(), n=0;
    for(var i=0;i<s.length;i++){ if(s[i].pctEsencial>=u) n++; else break; }
    return n;
  }
  function nivel(){
    var u=umbral(), hechas=sesiones().filter(function(x){ return x.pctEsencial>=u; }).length;
    var nv=1+Math.floor(hechas/10), resto=hechas%10;
    return {nivel:nv, hechas:hechas, pct:resto*10, faltan:10-resto};
  }
  function records(){
    var out=[];
    try{
      days.forEach(function(d){ d.sections.forEach(function(sec,s){ sec.items.forEach(function(it,i){
        var k=d.id+'-'+s+'-'+i, serie=((loadHistory&&loadHistory[k])||[]).filter(function(p){ return p&&p.date&&+p.kg>0; })
          .map(function(p){ return {date:p.date, kg:+p.kg}; }).sort(function(a,b){ return a.date<b.date?-1:1; });
        var pr=+(exercisePRs&&exercisePRs[k])||0;
        serie.forEach(function(p){ if(p.kg>pr) pr=p.kg; });
        if(!pr) return;
        var prDate=null; serie.forEach(function(p){ if(!prDate && p.kg>=pr) prDate=p.date; });
        out.push({k:k, nombre:it.name, pr:pr, fecha:prDate, serie:serie});
      }); }); });
    }catch(e){}
    out.sort(function(a,b){ return (b.fecha||'')<(a.fecha||'')?-1:(b.fecha||'')>(a.fecha||'')?1:b.pr-a.pr; });
    return out;
  }

  /* ---------- gráfico ---------- */
  function grafico(vals, color, id){
    if(vals.length<2) return '<div class="mp-vacio">Necesitas al menos 2 registros para ver la curva.</div>';
    var w=320, h=120, px=6, py=14, mn=Math.min.apply(null,vals), mx=Math.max.apply(null,vals), r=(mx-mn)||1;
    var pts=vals.map(function(v,i){ return [px+i*(w-2*px)/(vals.length-1), h-py-(v-mn)/r*(h-2*py)]; });
    var line=pts.map(function(p,i){ return (i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1); }).join(' ');
    var area=line+' L'+pts[pts.length-1][0].toFixed(1)+','+h+' L'+pts[0][0].toFixed(1)+','+h+' Z';
    var ult=pts[pts.length-1];
    return '<svg class="mp-g" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1">'+
      '<stop offset="0" stop-color="'+color+'" stop-opacity=".28"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>'+
      '<path d="'+area+'" fill="url(#'+id+')"/><path d="'+line+'" fill="none" stroke="'+color+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+
      '<circle cx="'+ult[0].toFixed(1)+'" cy="'+ult[1].toFixed(1)+'" r="4" fill="'+color+'"/></svg>';
  }
  function flecha(d, dec){
    if(!d) return '<span class="mp-d">= 0</span>';
    var t=dec?n1(Math.abs(d)):n0(Math.abs(d));
    return '<span class="mp-d '+(d>0?'up':'dn')+'">'+(d>0?'▲':'▼')+' '+t+'</span>';
  }

  /* ---------- pestañas ---------- */
  function vPeso(){
    var P=pesos(), h='';
    if(!P.length){
      h+='<div class="mp-c"><div class="mp-l">Peso</div><div class="mp-vacio">Todavía no hay pesos registrados. Agrega tu primer registro abajo.</div></div>';
    } else {
      var a=P[0], z=P[P.length-1], ult=P.slice(-12);
      h+='<div class="mp-c mp-hero"><div class="mp-l">Peso</div><div class="mp-big">'+n1(z.weight)+' <small>kg</small> '+flecha(z.weight-a.weight,true)+'</div>'+
        grafico(ult.map(function(e){ return +e.weight; }),'#F6D879','mpGP')+
        '<div class="mp-ej"><span>'+ddmm(ult[0].date)+'</span><span>'+ddmm(z.date)+'</span></div></div>';
      var dif=z.weight-a.weight;
      h+='<div class="mp-2"><div class="mp-c"><div class="mp-l">Inicio</div><div class="mp-mid">'+n1(a.weight)+'</div><div class="mp-s">'+ddmm(a.date)+'</div></div>'+
        '<div class="mp-c"><div class="mp-l">Cambio total</div><div class="mp-mid gold">'+(dif>0?'+':dif<0?'−':'')+n1(Math.abs(dif))+'</div><div class="mp-s">kg · '+P.length+' registros</div></div></div>';
    }
    var chk=null; try{ chk=planCheckDate; }catch(e){}
    if(chk){
      var hecho=false; try{ hecho=progressLog.some(function(e){ return e&&e.date&&e.date>=chk; }); }catch(e){}
      var dias=Math.round((fd(chk)-fd(hoy()))/864e5);
      var ultimo=P.length?P[P.length-1].date:null;
      if(hecho && dias<0){
        h+='<div class="mp-c"><div class="mp-l">Próximo chequeo</div><div class="mp-mid sm">Por definir</div><div class="mp-s">'+(ultimo?'Último chequeo: '+largo(ultimo)+' ✓':'Tu coach te avisará la fecha')+'</div></div>';
      } else {
        var sub=hecho?'Registrado ✓':(dias<0?'Vencido · regístralo y avisa a tu coach':(dias===0?'Es hoy':'En '+dias+(dias===1?' día':' días')));
        h+='<div class="mp-c"><div class="mp-l">Próximo chequeo</div><div class="mp-mid sm'+(!hecho&&dias<0?' warn':'')+'">'+largo(chk)+'</div><div class="mp-s">'+sub+'</div></div>';
      }
    }
    h+='<div id="mpSlotHist"></div>';
    h+='<details class="mp-c mp-acc" id="mpReg"'+(regAbierto?' open':'')+'><summary>Registrar peso, medidas y fotos</summary><div id="mpSlotForm"></div></details>';
    return h;
  }
  function vMedidas(){
    var L=[]; try{ L=progressLog.slice().sort(function(a,b){ return a.date<b.date?-1:1; }); }catch(e){}
    var lab=function(id,def){ var x=document.querySelector('label[for="'+id+'"]'); if(!x){ var i=$(id); x=i&&i.parentNode&&i.parentNode.querySelector('label'); } return x?x.textContent.replace(/\s*\(.*\)\s*$/,''):def; };
    var sumSk=function(e){ if(!e.skinfolds) return null; var t=0,c=0; Object.keys(e.skinfolds).forEach(function(k){ var v=parseFloat(e.skinfolds[k]); if(!isNaN(v)){ t+=v; c++; } }); return c?t:null; };
    var M=[['waist',lab('pf-waist','Cintura'),'cm'],['arm',lab('pf-arm','Cadera'),'cm'],['thigh',lab('pf-thigh','Muslo'),'cm'],['bodyFatPct','% Grasa','%'],['_sk','Suma de pliegues','mm']];
    var h='', hay=false;
    M.forEach(function(m,ix){
      var serie=L.map(function(e){ var v=m[0]==='_sk'?sumSk(e):e[m[0]]; return v==null||isNaN(v)?null:{date:e.date,v:+v}; }).filter(Boolean);
      if(!serie.length) return; hay=true;
      var a=serie[0], z=serie[serie.length-1];
      h+='<div class="mp-c mp-med"><div class="mp-medt"><div><div class="mp-l">'+esc(m[1])+'</div><div class="mp-mid">'+n1(z.v)+' <small>'+m[2]+'</small> '+(serie.length>1?flecha(z.v-a.v,true):'')+'</div>'+
        '<div class="mp-s">'+(serie.length>1?'desde '+ddmm(a.date)+' · ':'')+serie.length+' registro'+(serie.length>1?'s':'')+'</div></div>'+
        '<div class="mp-spark">'+(serie.length>1?grafico(serie.slice(-10).map(function(p){ return p.v; }),'#9BE0BF','mpGM'+ix):'')+'</div></div></div>';
    });
    if(!hay) h='<div class="mp-c"><div class="mp-l">Medidas</div><div class="mp-vacio">Todavía no hay medidas registradas. Agrégalas en Peso → «Registrar peso, medidas y fotos».</div></div>';
    return h;
  }
  function vRecords(){
    var R=records(), h='';
    if(!R.length){
      h+='<div class="mp-c"><div class="mp-l">Récords</div><div class="mp-vacio">Todavía no hay cargas registradas. Anota los kg de cada ejercicio en Entreno y aquí aparecerán tus récords.</div></div>';
    } else {
      if(!recSel || !R.some(function(r){ return r.k===recSel; })) recSel=R[0].k;
      var sel=R.filter(function(r){ return r.k===recSel; })[0];
      var desde=new Date(fd(hoy()).getTime()-56*864e5).toISOString().slice(0,10);
      var ven=sel.serie.filter(function(p){ return p.date>=desde; }); if(ven.length<2) ven=sel.serie.slice(-8);
      h+='<div class="mp-c mp-hero"><div class="mp-l">'+esc(sel.nombre)+' · 8 semanas</div><div class="mp-big">'+n1(sel.pr).replace(/,0$/,'')+' <small>kg</small> '+(ven.length>1?flecha(ven[ven.length-1].kg-ven[0].kg,false).replace('mp-d dn','mp-d dn r').replace('mp-d up','mp-d up g'):'')+'</div>'+
        grafico(ven.map(function(p){ return p.kg; }),'#F6D879','mpGR')+'</div>';
      R.slice(0,8).forEach(function(r){
        h+='<button type="button" class="mp-c mp-rec'+(r.k===recSel?' on':'')+'" data-rec="'+esc(r.k)+'"><span class="tr">🏆</span><span class="tx"><b>'+esc(r.nombre)+'</b><small>'+(r.fecha?hace(r.fecha):'récord')+'</small></span><span class="kg">'+n1(r.pr).replace(/,0$/,'')+' kg</span></button>';
      });
    }
    h+='<details class="mp-c mp-acc" id="mpCargas"'+(cargasAbierto?' open':'')+'><summary>Todas mis cargas</summary><div id="mpSlotCargas"></div></details>';
    return h;
  }
  function vLogros(){
    var N=nivel(), defs=[], gan={};
    try{ defs=INSIGNIAS_DEF; gan=insignias||{}; }catch(e){}
    var R=2*Math.PI*34, off=R*(1-N.pct/100);
    var h='<div class="mp-c mp-niv"><svg viewBox="0 0 84 84" class="mp-ring"><circle cx="42" cy="42" r="34" stroke="rgba(255,255,255,.12)"/>'+
      '<circle cx="42" cy="42" r="34" stroke="#F6D879" stroke-dasharray="'+R.toFixed(1)+'" stroke-dashoffset="'+off.toFixed(1)+'" transform="rotate(-90 42 42)"/></svg>'+
      '<div class="mp-rn"><b>'+N.nivel+'</b><small>nivel</small></div>'+
      '<div class="mp-nt"><b>Constancia</b><div class="mp-bar"><i style="width:'+Math.max(4,N.pct)+'%"></i></div><small>'+N.faltan+' entreno'+(N.faltan===1?'':'s')+' completo'+(N.faltan===1?'':'s')+' para nivel '+(N.nivel+1)+' · '+N.hechas+' en total</small></div></div>';
    if(defs.length){
      var orden=defs.slice().sort(function(a,b){ return (gan[b.id]?1:0)-(gan[a.id]?1:0); });
      h+='<div class="mp-grid">'+orden.map(function(b){
        var g=!!gan[b.id];
        return '<button type="button" class="mp-bd'+(g?' on':'')+'" data-bd="'+esc(b.id)+'"><i class="e">'+emo(b.id)+'</i><span>'+esc(b.label)+'</span></button>';
      }).join('')+'</div>';
    }
    h+='<div id="mpSlotAdh"></div>';
    return h;
  }

  /* ---------- montaje ---------- */
  function css(){
    if($('mpCSS')) return;
    var st=document.createElement('style'); st.id='mpCSS';
    st.textContent=[
    'body.ppcDock5.mpOn header{display:none!important}',
    '.mp-ov{position:fixed;inset:0;z-index:99990;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(4,4,6,.9);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}',
    '.mp-ov .ppcov-box{width:100%;max-width:360px;padding:22px 18px;border-radius:20px;color:#F7F5EF;background:linear-gradient(160deg,#27241d,#0c0c0f)!important;border:1px solid rgba(255,255,255,.2);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.3),0 20px 50px rgba(0,0,0,.6)}',
    '.mp-ov .ppctit{font-weight:800;font-size:18px}.mp-ov .ppcsub{font-size:13.5px;line-height:1.5;color:rgba(255,255,255,.7)}.mp-ov .ppcbtn{border-radius:14px;padding:11px;font-weight:700;cursor:pointer;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.24);color:#F7F5EF}',
    'body.ppcDock5.mpOn #progressBanner,body.ppcDock5.mpOn #progressSubRow,body.ppcDock5.mpOn #bodyProgressSection,body.ppcDock5.mpOn #loadsSection{display:none!important}',
    'body.ppcDock5.mpOn #progressView>#adherenceCard{display:none!important}',
    '#ppcMP{padding-top:8px}#ppcMP .mp-top{display:flex;align-items:center;gap:12px;margin:6px 2px 14px}',
    '#ppcMP .mp-logo{width:40px;height:40px;object-fit:contain;filter:drop-shadow(0 2px 8px rgba(0,0,0,.5))}',
    '#ppcMP .mp-ey{font-family:var(--font-mono,monospace);font-size:10px;letter-spacing:.26em;text-transform:uppercase;color:rgba(255,255,255,.55)}',
    '#ppcMP h2{margin:2px 0 0;font:800 27px/1.1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:-.4px;color:#F7F5EF}',
    '#ppcMP .mp-fire{margin-left:auto;padding:7px 12px;border-radius:999px;font-weight:800;font-size:14px;background:linear-gradient(135deg,rgba(255,255,255,.14),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.2);box-shadow:inset 0 1px 0 rgba(255,255,255,.35);white-space:nowrap}',
    '#ppcMP .mp-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:999px;margin-bottom:14px;background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.3);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}',
    '#ppcMP .mp-tabs button{border:0;background:none;color:rgba(255,255,255,.85);font:700 13.5px system-ui,-apple-system,sans-serif;padding:10px 2px;border-radius:999px;cursor:pointer}',
    '#ppcMP .mp-tabs button.on{background:linear-gradient(180deg,#F6D879,#D9A93A);color:#241a00;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.6),0 6px 18px rgba(232,193,92,.35)}',
    '#ppcMP .mp-c{display:block;width:100%;box-sizing:border-box;text-align:left;color:#F7F5EF;font-family:inherit;padding:16px 18px;border-radius:22px;margin-bottom:12px;background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.035));border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.32),0 14px 34px rgba(0,0,0,.32);-webkit-backdrop-filter:blur(24px) saturate(170%);backdrop-filter:blur(24px) saturate(170%)}',
    '#ppcMP .mp-l{font-family:var(--font-mono,monospace);font-size:10px;letter-spacing:.24em;text-transform:uppercase;color:rgba(255,255,255,.55);margin-bottom:6px}',
    '#ppcMP .mp-big{font:800 44px/1.05 system-ui,-apple-system,sans-serif;letter-spacing:-1px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}#ppcMP .mp-big small{font-size:.62em;font-weight:800}',
    '#ppcMP .mp-mid{font:800 30px/1.1 system-ui,-apple-system,sans-serif;letter-spacing:-.5px}#ppcMP .mp-mid small{font-size:.5em;color:rgba(255,255,255,.6)}#ppcMP .mp-mid.sm{font-size:22px}#ppcMP .mp-mid.gold{color:#F6D879}#ppcMP .mp-mid.warn{color:#FFB4AC}',
    '#ppcMP .mp-s{font-size:12.5px;color:rgba(255,255,255,.6);margin-top:4px}',
    '#ppcMP .mp-d{font:800 15px system-ui,sans-serif;color:rgba(255,255,255,.75);letter-spacing:0}#ppcMP .mp-d.g{color:#7CE3A1}#ppcMP .mp-d.r{color:#FFB4AC}',
    '#ppcMP .mp-g{display:block;width:100%;height:120px;margin-top:10px}#ppcMP .mp-ej{display:flex;justify-content:space-between;font-family:var(--font-mono,monospace);font-size:10px;color:rgba(255,255,255,.45);margin-top:4px}',
    '#ppcMP .mp-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}#ppcMP .mp-2 .mp-c{margin-bottom:12px}',
    '#ppcMP .mp-vacio{font-size:13px;color:rgba(255,255,255,.6);line-height:1.45}',
    '#ppcMP .mp-medt{display:flex;align-items:center;gap:12px}#ppcMP .mp-medt>div:first-child{flex:1;min-width:0}#ppcMP .mp-spark{width:42%}#ppcMP .mp-spark .mp-g{height:56px;margin:0}',
    '#ppcMP .mp-rec{display:flex;align-items:center;gap:12px;padding:12px 16px;cursor:pointer}#ppcMP .mp-rec.on{border-color:rgba(246,216,121,.7)}',
    '#ppcMP .mp-rec .tr{font-size:22px}#ppcMP .mp-rec .tx{flex:1;min-width:0}#ppcMP .mp-rec b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ppcMP .mp-rec small{color:rgba(255,255,255,.6);font-size:12.5px}',
    '#ppcMP .mp-rec .kg{font:800 18px system-ui,sans-serif;color:#F6D879;white-space:nowrap}',
    '#ppcMP .mp-acc>summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono,monospace);font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.75)}',
    '#ppcMP .mp-acc>summary::-webkit-details-marker{display:none}#ppcMP .mp-acc>summary::after{content:"+";font-size:18px;color:#F6D879}#ppcMP .mp-acc[open]>summary::after{content:"−"}',
    '#ppcMP .mp-acc>div>.card,#ppcMP #mpSlotHist>.card,#ppcMP #mpSlotAdh>.card{background:none!important;border:0!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;padding:8px 0 0!important;margin:0!important}',
    '#ppcMP #mpSlotHist>.card{padding:0!important}#ppcMP #mpSlotHist #progressList>.section-label,#ppcMP #mpSlotHist #progressList>svg,#ppcMP #mpSlotHist #progressList>svg+div{display:none!important}',
    '#ppcMP #mpSlotHist #ppcPesoHist{margin:0 0 12px;border:1px solid rgba(255,255,255,.18);border-radius:22px;padding:4px 18px 8px;background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.035));box-shadow:inset 0 1.5px 0 rgba(255,255,255,.32)}',
    '#ppcMP #mpSlotAdh>.card{margin-top:2px!important}',
    '#ppcMP .mp-niv{display:flex;align-items:center;gap:16px;position:relative}#ppcMP .mp-ring{width:84px;height:84px;flex:0 0 84px}#ppcMP .mp-ring circle{fill:none;stroke-width:7;stroke-linecap:round}',
    '#ppcMP .mp-rn{position:absolute;left:18px;width:84px;text-align:center;line-height:1}#ppcMP .mp-rn b{display:block;font:800 26px system-ui,sans-serif}#ppcMP .mp-rn small{font-size:11px;color:rgba(255,255,255,.6)}',
    '#ppcMP .mp-nt{flex:1;min-width:0}#ppcMP .mp-nt b{font-size:19px}#ppcMP .mp-bar{height:7px;border-radius:9px;background:rgba(255,255,255,.12);margin:8px 0 6px;overflow:hidden}#ppcMP .mp-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#F6D879,#D9A93A)}#ppcMP .mp-nt small{color:rgba(255,255,255,.6);font-size:12px}',
    '#ppcMP .mp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px}',
    '#ppcMP .mp-bd{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:92px;padding:12px 6px;border-radius:20px;cursor:pointer;color:rgba(255,255,255,.4);font:600 11.5px/1.2 system-ui,sans-serif;text-align:center;background:linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.1)}',
    '#ppcMP .mp-bd i{font-style:normal;font-size:30px;line-height:1;opacity:.4;filter:grayscale(1)}#ppcMP .mp-bd.on{color:#F7F5EF;border-color:rgba(255,255,255,.22);background:linear-gradient(135deg,rgba(255,255,255,.15),rgba(255,255,255,.04));box-shadow:inset 0 1.5px 0 rgba(255,255,255,.32)}#ppcMP .mp-bd.on i{opacity:1;filter:drop-shadow(0 3px 10px rgba(246,216,121,.4))}'
    ].join('');
    document.head.appendChild(st);
  }
  function mover(id, slot){ var x=$(id), s=$(slot); if(x && s && x.parentNode!==s) s.appendChild(x); }
  function devolver(){
    /* al salir de la pestaña, los bloques originales vuelven a su lugar para que el resto de la app los encuentre */
    var sec=$('bodyProgressSection'), ls=$('loadsSection'), pv=$('progressView');
    if(sec){ var pl=$('progressList'), pf=$('progressForm'); if(pl && pl.parentNode!==sec) sec.appendChild(pl); if(pf && pf.parentNode!==sec) sec.appendChild(pf); }
    var lc=$('loadsCard'); if(ls && lc && lc.parentNode!==ls) ls.appendChild(lc);
    var ad=$('adherenceCard'); if(pv && ad && ad.parentNode!==pv) pv.insertBefore(ad, $('progressSubRow')||pv.firstChild);
  }
  function pintar(){
    if(!activo()) return;
    css();
    var pv=$('progressView'), box=$('ppcMP');
    if(!box){ box=document.createElement('div'); box.id='ppcMP'; pv.insertBefore(box, pv.firstChild); }
    devolver();
    var R=racha(), N=nivel(), logo=(document.querySelector('header img.brand-logo')||{}).src||'';
    var cuerpo= tab==='peso'?vPeso(): tab==='medidas'?vMedidas(): tab==='records'?vRecords(): vLogros();
    box.innerHTML='<div class="mp-top">'+(logo?'<img class="mp-logo" src="'+logo+'" alt="">':'')+'<div><div class="mp-ey">Nivel '+N.nivel+' · Racha '+R+'</div><h2>Mi progreso</h2></div>'+
      '<div class="mp-fire" title="Entrenos completos seguidos">🔥 '+R+'</div></div>'+
      '<div class="mp-tabs" role="tablist">'+[['peso','Peso'],['medidas','Medidas'],['records','Récords'],['logros','Logros']].map(function(t){
        return '<button type="button" role="tab" data-mp="'+t[0]+'" class="'+(tab===t[0]?'on':'')+'">'+t[1]+'</button>'; }).join('')+'</div>'+cuerpo;
    if(tab==='peso'){ mover('progressList','mpSlotHist'); mover('progressForm','mpSlotForm'); }
    if(tab==='records'){ try{ renderLoadsCard(); }catch(e){} mover('loadsCard','mpSlotCargas'); }
    if(tab==='logros'){ mover('adherenceCard','mpSlotAdh'); }
    box.querySelectorAll('[data-mp]').forEach(function(b){ b.onclick=function(){ tab=b.dataset.mp; pintar(); }; });
    box.querySelectorAll('[data-rec]').forEach(function(b){ b.onclick=function(){ recSel=b.dataset.rec; pintar(); try{ box.scrollIntoView({block:'start'}); }catch(e){} }; });
    box.querySelectorAll('[data-bd]').forEach(function(b){ b.onclick=function(){ detalleLogro(b.dataset.bd); }; });
    var rg=$('mpReg'); if(rg) rg.addEventListener('toggle', function(){ regAbierto=rg.open; });
    var cg=$('mpCargas'); if(cg) cg.addEventListener('toggle', function(){ cargasAbierto=cg.open; });
  }
  function detalleLogro(id){
    var b=null, g=null; try{ b=INSIGNIAS_DEF.filter(function(x){ return x.id===id; })[0]; g=insignias&&insignias[id]; }catch(e){}
    if(!b) return;
    var html='<div style="text-align:center"><div style="font-size:46px;line-height:1;'+(g?'':'filter:grayscale(1);opacity:.45')+'">'+emo(b.id)+'</div>'+
      '<div class="ppctit" style="margin-top:8px">'+esc(b.label)+'</div><div class="ppcsub" style="margin:6px 0 10px">'+esc(b.desc)+'</div>'+
      '<div style="font-weight:700;color:'+(g?'#7CE3A1':'rgba(255,255,255,.6)')+'">'+(g?'Conseguido'+(typeof g==='string'&&/^\d{4}-/.test(g)?' el '+largo(g.slice(0,10)):'')+' ✓':'Aún por conseguir')+'</div>'+
      '<button class="ppcbtn sec" id="ppcOvCerrar" style="margin-top:14px;width:100%">Cerrar</button></div>';
    var prev=$('ppcLogro'); if(prev) prev.remove();
    var o=document.createElement('div'); o.id='ppcLogro'; o.className='ppcov mp-ov';
    o.innerHTML='<div class="ppcov-box">'+html+'</div>';
    o.addEventListener('click', function(e){ if(e.target===o || e.target.id==='ppcOvCerrar') o.remove(); });
    document.body.appendChild(o);
  }
  function sincronizar(){
    var en=activo() && ver()==='progress';
    document.body.classList.toggle('mpOn', !!en);
    if(!en){ devolver(); var b=$('ppcMP'); if(b) b.style.display='none'; }
    else { var b2=$('ppcMP'); if(b2) b2.style.display=''; }
  }

  /* ---------- enganche ---------- */
  function iniciar(){
    if(typeof window.renderProgressView!=='function' || typeof window.renderAll!=='function') return setTimeout(iniciar,400);
    var oPV=window.renderProgressView;
    window.renderProgressView=function(){
      /* el formulario y las cargas se pintan en su lugar original y luego se mueven a la pestaña */
      devolver();
      try{ if(activo()) progressSubView='body'; }catch(e){}
      var r=oPV.apply(this,arguments);
      try{ if(activo()){ pintar(); sincronizar(); } }catch(e){ try{ console.warn('ppc-progreso',e); }catch(x){} }
      return r;
    };
    var oPL=window.renderProgressList;
    if(typeof oPL==='function') window.renderProgressList=function(){
      var r=oPL.apply(this,arguments);
      try{ if(activo() && ver()==='progress' && (tab==='peso'||tab==='medidas')){ pintar(); sincronizar(); } }catch(e){}
      return r;
    };
    var oAll=window.renderAll;
    window.renderAll=function(){ var r=oAll.apply(this,arguments); try{ sincronizar(); }catch(e){} return r; };
    window.ppcProgreso={pintar:pintar, tab:function(t){ tab=t; pintar(); }, apagar:function(){ try{ localStorage.setItem('ppc_progreso2','0'); }catch(e){} location.reload(); }};
    try{ if(ver()==='progress') renderProgressView(); else sincronizar(); }catch(e){}
    setInterval(function(){ try{ sincronizar(); if(activo() && ver()==='progress' && !$('ppcMP')) renderProgressView(); }catch(e){} }, 1500);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();
