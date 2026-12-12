/* PPC · Estilo unificado de la app del atleta (mismo lenguaje visual que «Mi progreso») · v1
   - Encabezado compacto por sección: logo · línea superior · título grande · 🔥 racha
     (Hoy → «Hola, Nombre» · Nutrición → «Mi nutrición» · Entreno → «Mi entreno»; Progreso usa el suyo)
   - Tipografía de sistema, tarjetas de vidrio redondeadas, etiquetas finas, pestañas en píldora dorada.
   Solo con la barra de 5 botones (ppc-dock.js). Apagar: localStorage.setItem('ppc_estilo2','0') y recargar.
   No escribe datos. Los avisos de vencimiento/chequeo se mueven (no se copian) al encabezado nuevo. */
(function(){
  'use strict';
  try{ if(localStorage.getItem('ppc_estilo2')==='0') return; }catch(e){}
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  function hoyLargo(){ var d=new Date(); return d.getDate()+' de '+MESES[d.getMonth()]; }
  function activo(){ return document.body.classList.contains('ppcDock5') && !!document.querySelector('.wrap > header'); }
  function ver(){ try{ return activeView; }catch(e){ return 'feel'; } }
  function racha(){
    try{ var s=trainHistoryByDay(), u=(typeof UMBRAL_DIA_CUMPLIDO!=='undefined'?UMBRAL_DIA_CUMPLIDO:80), n=0;
      for(var i=0;i<s.length;i++){ if(s[i].pctEsencial>=u) n++; else break; } return n; }catch(e){ return 0; }
  }
  function nombre(){ var h=$('headerName'); return h ? h.textContent.trim().split(/\s+/)[0] : ''; }

  function css(){
    if($('esCSS')) return;
    var G='linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.035))';
    var HL='inset 0 1.5px 0 rgba(255,255,255,.32),0 14px 34px rgba(0,0,0,.32)';
    var SYS='system-ui,-apple-system,"Segoe UI",Inter,Roboto,sans-serif';
    var MONO='var(--font-mono,ui-monospace,Menlo,monospace)';
    var st=document.createElement('style'); st.id='esCSS';
    st.textContent=[
    /* base */
    'body.ppcDock5.esOn{font-family:'+SYS+'}',
    'body.ppcDock5.esOn .wrap>header{display:none!important}',
    /* encabezado nuevo */
    '#ppcTop{padding-top:8px;margin-bottom:6px}#ppcTop .es-row{display:flex;align-items:center;gap:12px;margin:6px 2px 10px}',
    '#ppcTop .es-logo{width:40px;height:40px;object-fit:contain;filter:drop-shadow(0 2px 8px rgba(0,0,0,.5))}',
    '#ppcTop .es-ey{font-family:'+MONO+';font-size:10px;letter-spacing:.26em;text-transform:uppercase;color:rgba(255,255,255,.55)}',
    '#ppcTop h2{margin:2px 0 0;font:800 27px/1.1 '+SYS+';letter-spacing:-.4px;color:#F7F5EF}',
    '#ppcTop .es-fire{margin-left:auto;padding:7px 12px;border-radius:999px;font-weight:800;font-size:14px;background:linear-gradient(135deg,rgba(255,255,255,.14),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.2);box-shadow:inset 0 1px 0 rgba(255,255,255,.35);white-space:nowrap}',
    '#ppcTop .es-sub{margin:-2px 2px 10px;font-size:13px;line-height:1.45;color:rgba(255,255,255,.66)}#ppcTop .es-sub b{color:#F6D879;font-weight:700}',
    '#ppcTop #expiryBanner,#ppcTop #checkBanner{border-radius:16px!important}',
    /* tarjetas */
    'body.ppcDock5.esOn .card,body.ppcDock5.esOn details.card,body.ppcDock5.esOn .accordion,body.ppcDock5.esOn .week-banner,body.ppcDock5.esOn #ppcVersCard{background:'+G+'!important;border:1px solid rgba(255,255,255,.18)!important;border-radius:22px!important;box-shadow:'+HL+'!important;-webkit-backdrop-filter:blur(24px) saturate(170%);backdrop-filter:blur(24px) saturate(170%)}',
    'body.ppcDock5.esOn .week-banner,body.ppcDock5.esOn #ppcVersCard{border-left:3px solid #F6D879!important}',
    'body.ppcDock5.esOn .card-title{font:800 24px/1.15 '+SYS+'!important;text-transform:none!important;letter-spacing:-.3px!important}',
    'body.ppcDock5.esOn .card-title .day-tag{font-family:'+MONO+'!important;font-size:10px!important;letter-spacing:.24em!important;text-transform:uppercase;color:rgba(255,255,255,.55)!important;margin-bottom:4px}',
    'body.ppcDock5.esOn .section-label{font-family:'+MONO+';font-size:10px;letter-spacing:.24em;color:rgba(255,255,255,.55)}body.ppcDock5.esOn .section-label::before{display:none}',
    'body.ppcDock5.esOn .wb-title{font-family:'+MONO+';letter-spacing:.2em}',
    /* acordeones */
    'body.ppcDock5.esOn .accordion summary,body.ppcDock5.esOn details.card>summary{font-family:'+MONO+';font-size:11px;letter-spacing:.16em;color:rgba(255,255,255,.75)}',
    'body.ppcDock5.esOn .accordion summary::after{color:#F6D879;font-size:18px}',
    'body.ppcDock5.esOn #mealHistoryCard:empty{display:none!important}',
    /* burbujas plegables (Análisis de bienestar, Días anteriores, historiales): texto acorde al tamaño, centrado */
    'body.ppcDock5.esOn details.card{padding:0!important}',
    'body.ppcDock5.esOn details.card>summary{position:relative;display:flex!important;align-items:center!important;justify-content:center!important;gap:6px;text-align:center!important;min-height:0!important;box-sizing:border-box;margin:0!important;padding:7px 30px!important;font:700 12px/1.25 '+SYS+'!important;letter-spacing:.01em!important;white-space:nowrap;text-transform:uppercase;color:rgba(255,255,255,.6)!important;cursor:pointer;list-style:none}',
    '@media (max-width:380px){body.ppcDock5.esOn details.card>summary{font-size:11px!important;padding:7px 26px!important}}',
    'body.ppcDock5.esOn details.card>summary::-webkit-details-marker{display:none}body.ppcDock5.esOn details.card>summary::before{display:none!important}',
    'body.ppcDock5.esOn details.card>summary::after{content:"+"!important;position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:17px!important;line-height:1;color:#F6D879!important}',
    'body.ppcDock5.esOn details.card[open]>summary::after{content:"−"!important}',
    'body.ppcDock5.esOn details.card[open]>summary{border-bottom:1px solid rgba(255,255,255,.1)}',
    'body.ppcDock5.esOn details.card>*:not(summary){margin-left:16px;margin-right:16px}body.ppcDock5.esOn details.card[open]{padding-bottom:12px!important}',
    /* Días anteriores: fecha a la izquierda, valores a la derecha y emociones en una línea completa debajo */
    'body.ppcDock5.esOn #feelHistoryCard .param-row{display:flex!important;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:2px 10px}',
    'body.ppcDock5.esOn #feelHistoryCard .param-value{white-space:nowrap;font-size:12.5px}',
    'body.ppcDock5.esOn #feelHistoryCard .param-row>div{flex-basis:100%;text-align:left;margin-top:0!important;font-size:11px!important}',
    /* títulos de sección dentro de tarjetas: menos espaciado entre letras para que no se corten */
    /* Suplementación (Nutrición): mismo formato que las burbujas de Hoy */
    'body.ppcDock5.esOn #nutritionView details.accordion>summary{position:relative;display:flex!important;align-items:center!important;justify-content:center!important;text-align:center!important;min-height:0!important;box-sizing:border-box;margin:0!important;padding:7px 30px!important;font:700 12px/1.25 '+SYS+'!important;letter-spacing:.01em!important;white-space:nowrap;text-transform:uppercase;color:rgba(255,255,255,.6)!important}',
    'body.ppcDock5.esOn #nutritionView details.accordion>summary::after{content:"›"!important;position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:17px!important;line-height:1;color:#F6D879!important}',
    'body.ppcDock5.esOn #nutritionView details.accordion[open]>summary::after{content:"−"!important}body.ppcDock5.esOn #nutritionView details.accordion[open]>summary{border-bottom:1px solid rgba(255,255,255,.1)}body.ppcDock5.esOn #nutritionView details.accordion .content{padding-top:12px}',
    '@media (max-width:380px){body.ppcDock5.esOn #nutritionView details.accordion>summary{font-size:11px!important;padding:7px 26px!important}}',
    'body.ppcDock5.esOn .card .section-label{letter-spacing:.12em;line-height:1.45}',
    /* pestañas en píldora (semanas, ventanas de comida, subpestañas) */
    'body.ppcDock5.esOn .week-row:not(#viewSwitch){display:flex;gap:4px;padding:4px;border-radius:20px;background:'+G+';border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.3);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}',
    'body.ppcDock5.esOn .week-row:not(#viewSwitch) .week-btn{flex:1;min-width:0;border:0!important;background:none;border-radius:16px;color:rgba(255,255,255,.85);font:700 12.5px/1.2 '+SYS+';letter-spacing:0;padding:10px 4px;box-shadow:none}',
    'body.ppcDock5.esOn .week-row:not(#viewSwitch) .week-btn.locked{color:rgba(255,255,255,.4)}',
    'body.ppcDock5.esOn .week-row:not(#viewSwitch) .week-btn.active{background:linear-gradient(180deg,#F6D879,#D9A93A)!important;color:#241a00!important;opacity:1!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.6),0 6px 18px rgba(232,193,92,.35)!important}',
    /* días de entrenamiento */
    'body.ppcDock5.esOn #tabs .tab{border-radius:18px!important;background:'+G+';border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.25);padding:12px 14px}',
    'body.ppcDock5.esOn #tabs .tab .d{font-family:'+MONO+';font-size:10px;letter-spacing:.2em;text-transform:uppercase}',
    'body.ppcDock5.esOn #tabs .tab .n{font:700 14px/1.25 '+SYS+';letter-spacing:0;text-transform:none}',
    /* números tipo tarjeta (macros, chips) */
    'body.ppcDock5.esOn .stat-chip{background:rgba(255,255,255,.07)!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:16px!important;padding:10px 6px!important}',
    'body.ppcDock5.esOn .stat-chip .v{font:800 18px '+SYS+'!important;letter-spacing:-.3px}body.ppcDock5.esOn .stat-chip .l{font-family:'+MONO+';letter-spacing:.14em}',
    /* botones */
    'body.ppcDock5.esOn .add-btn,body.ppcDock5.esOn .ppcbtn:not(.sec){background:linear-gradient(180deg,#F6D879,#D9A93A)!important;color:#241a00!important;border:0!important;border-radius:16px!important;font:800 14.5px '+SYS+'!important;letter-spacing:0!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.6),0 8px 20px rgba(232,193,92,.28)!important}',
    'body.ppcDock5.esOn button.add,body.ppcDock5.esOn #btnDiaLibre{display:block;padding:13px 14px;border-radius:16px;background:'+G+';border:1px solid rgba(255,255,255,.2);box-shadow:inset 0 1px 0 rgba(255,255,255,.3);color:#F7F5EF;font:700 14px '+SYS+';cursor:pointer}',
    /* Hoy: los logros viven ahora en Progreso › Logros */
    'body.ppcDock5.esOn #logrosCard{display:none!important}'
    ].join('');
    document.head.appendChild(st);
  }

  function pintar(){
    if(!activo()) return;
    css(); document.body.classList.add('esOn');
    var wrap=document.querySelector('.wrap'), hd=document.querySelector('.wrap > header');
    var top=$('ppcTop');
    if(!top){ top=document.createElement('div'); top.id='ppcTop'; wrap.insertBefore(top, hd); }
    var v=ver(), logo=(document.querySelector('header img.brand-logo')||{}).src||'', R=racha();
    top.style.display = v==='progress' ? 'none' : '';
    var ey='', ti='', sub='';
    if(v==='nutrition'){ ey='Plan nutricional'; ti='Mi nutrición'; }
    else if(v==='training'){ var w=''; try{ w='Semana '+activeWeek; }catch(e){} ey=w||'Entrenamiento'; ti='Mi entreno'; }
    else { ey='Hoy · '+hoyLargo(); ti='Hola, '+nombre(); var m=$('headerMeta'); sub=m && m.innerHTML.trim() && getComputedStyle(m).display!=='none' ? m.innerHTML : ''; }
    var firma=[v,ey,ti,sub,R,logo.length].join('|');
    if(top.dataset.firma!==firma){
      /* sacar los avisos antes de reescribir */
      var eb=$('expiryBanner'), cb=$('checkBanner');
      if(eb && eb.parentNode===top) hd.appendChild(eb); if(cb && cb.parentNode===top) hd.appendChild(cb);
      top.innerHTML='<div class="es-row">'+(logo?'<img class="es-logo" src="'+logo+'" alt="">':'')+'<div><div class="es-ey">'+esc(ey)+'</div><h2>'+esc(ti)+'</h2></div>'+
        '<div class="es-fire" title="Entrenos completos seguidos">🔥 '+R+'</div></div>'+(sub?'<div class="es-sub">'+sub+'</div>':'');
      top.dataset.firma=firma;
    }
    /* avisos de plan por vencer y de chequeo, visibles bajo el encabezado */
    ['expiryBanner','checkBanner'].forEach(function(id){ var x=$(id); if(x && x.parentNode!==top) top.appendChild(x); });
  }

  /* ---------- Suplementación a página completa ----------
     Tocar la burbuja abre una página propia; el contenido (#supplementContent) se MUEVE
     a la página y vuelve a su lugar al cerrar (la app lo sigue re-pintando por su id). */
  var suplAbierta=false;
  function suplCss(){
    if($('esSuplCSS')) return;
    var SYS='system-ui,-apple-system,"Segoe UI",Inter,Roboto,sans-serif';
    var st=document.createElement('style'); st.id='esSuplCSS';
    st.textContent=[
      '#esSupl{position:fixed;inset:0;z-index:990;overflow-y:auto;-webkit-overflow-scrolling:touch;background:radial-gradient(120% 60% at 0% 0%,rgba(232,193,92,.16),transparent 60%),linear-gradient(180deg,#16140f,#0a0a0c);color:#F7F5EF;padding:calc(14px + env(safe-area-inset-top,0px)) 16px calc(40px + env(safe-area-inset-bottom,0px))}',
      '#esSupl .esS-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;margin:0 -16px 6px;padding:6px 16px 12px;background:linear-gradient(180deg,rgba(18,17,13,.96),rgba(18,17,13,.85));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}',
      '#esSupl .esS-back{flex:none;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#F6D879;border-radius:999px;padding:8px 14px;font:700 14px '+SYS+';cursor:pointer}',
      '#esSupl .esS-ey{font:600 11px '+SYS+';letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.55)}',
      '#esSupl h2{margin:2px 0 0;font:800 24px/1.15 '+SYS+';letter-spacing:-.3px;color:#F7F5EF}',
      '#esSupl .esS-box{max-width:640px;margin:0 auto}',
      '#esSupl #supplementContent{display:block!important;padding:4px 0 0!important}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function suplAbrir(){
    var c=$('supplementContent'); if(!c||suplAbierta) return;
    suplCss();
    var pg=document.createElement('div'); pg.id='esSupl'; pg.setAttribute('role','dialog'); pg.setAttribute('aria-label','Suplementación');
    pg.innerHTML='<div class="esS-box"><div class="esS-top"><button type="button" class="esS-back" id="esSuplBack">← Nutrición</button><div><div class="esS-ey">Mi nutrición</div><h2>Suplementación</h2></div></div><div id="esSuplSlot"></div></div>';
    document.body.appendChild(pg);
    $('esSuplSlot').appendChild(c);
    document.documentElement.style.overflow='hidden';
    suplAbierta=true;
    try{ history.pushState({esSupl:1},''); }catch(e){}
    $('esSuplBack').addEventListener('click', function(){ if(history.state&&history.state.esSupl){ try{ history.back(); return; }catch(e){} } suplCerrar(); });
  }
  function suplCerrar(){
    if(!suplAbierta) return; suplAbierta=false;
    var c=$('supplementContent'), d=document.querySelector('#nutritionView details.accordion');
    if(c&&d) d.appendChild(c);
    var pg=$('esSupl'); if(pg) pg.remove();
    document.documentElement.style.overflow='';
  }
  window.addEventListener('popstate', function(){ var st=history.state||{}; if(suplAbierta&&!st.esSupl) suplCerrar(); });
  document.addEventListener('click', function(e){
    var sm=e.target&&e.target.closest&&e.target.closest('#nutritionView details.accordion>summary');
    if(!sm||!document.body.classList.contains('esOn')||!sm.parentNode.querySelector('#supplementContent')) return;
    e.preventDefault(); e.stopPropagation(); suplAbrir();
  }, true);

  function iniciar(){
    if(typeof window.renderAll!=='function') return setTimeout(iniciar,400);
    var o=window.renderAll;
    window.renderAll=function(){ var r=o.apply(this,arguments); try{ pintar(); }catch(e){ try{ console.warn('ppc-estilo',e); }catch(x){} } return r; };
    try{ pintar(); }catch(e){}
    setInterval(function(){ try{ pintar(); }catch(e){} }, 1500);
    window.ppcEstilo={pintar:pintar, suplementos:suplAbrir, apagar:function(){ try{ localStorage.setItem('ppc_estilo2','0'); }catch(e){} location.reload(); }};
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();
