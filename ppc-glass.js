/* ═══════════════════════════════════════════════════════════════════
   PPC · Capa "Glass" del panel coach
   - Menú lateral agrupado (Operación / Negocio / Herramientas) con contadores
   - Ficha del atleta: encabezado fijo con estado + acciones, 6 pestañas
     (Resumen · Entrenamiento · Nutrición · Progreso · Chequeos · Perfil)
   Es una capa aditiva y reversible: todo el CSS cuelga de body.glass / body.glass-nav.
   Se apaga desde Ajustes → "Vista clásica" (se guarda en localStorage: ppc_glass = 0).
   No toca Firebase ni escribe datos.
   ═══════════════════════════════════════════════════════════════════ */
(function(){
  if(window.__ppcGlass) return; window.__ppcGlass = 1;
  var KEY = 'ppc_glass';
  function on(){ try{ return localStorage.getItem(KEY) !== '0'; }catch(e){ return true; } }
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function desk(){ return window.innerWidth > 900; }
  function reg(a){ return typeof ATLETAS !== 'undefined' ? ATLETAS : []; }

  /* ── Vistas del inicio: qué bloques existentes muestra cada opción del menú ── */
  var VISTAS = {
    hoy:       ['.hhead','#ppcHero','#acHoy','#acAtencion','#acAdherencia'],
    agenda:    ['#acCalendario','#acVencimientos'],
    cobros:    ['#acPagos'],
    ingresos:  ['#acIngresos'],
    prospectos:['#secProspectos'],
    precios:   ['#acPrecios'],
    anamnesis: ['#acAnamnesis','#acSeguimiento'],
    ajustes:   ['#gAjustes']
  };
  var TODOS = ['.hhead','#ppcHero','.racc','#acHoy','#acAtencion','#acAdherencia','#acCalendario','#acVencimientos','#acPagos','#acIngresos','#acPrecios','#secProspectos','#acAnamnesis','#acSeguimiento','#gAjustes'];
  var MENU = [
    ['OPERACIÓN', [['hoy','Hoy','◉'],['atletas','Atletas','♟'],['agenda','Agenda','▦'],['sesion','Sesión presencial','👥']]],
    ['NEGOCIO',   [['cobros','Cobros','$'],['ingresos','Ingresos','↗'],['prospectos','Prospectos','✦'],['precios','Precios','◈']]],
    ['HERRAMIENTAS', [['anamnesis','Anamnesis','✎'],['ajustes','Ajustes','⚙']]]
  ];

  function css(){
    if($('ppcGlassCss')) return;
    var C = '';
    var glass = 'background:linear-gradient(135deg,rgba(255,255,255,.15),rgba(255,255,255,.045))!important;-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);border:1px solid rgba(255,255,255,.17)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.38),inset 0 -1px 0 rgba(255,255,255,.05),0 18px 46px rgba(0,0,0,.34)!important';
    C += 'body.glass{background:#050507!important;color:#F1EEE6}';
    C += 'body.glass::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(520px 520px at 8% 6%,rgba(242,190,70,.34),transparent 70%),radial-gradient(560px 560px at 96% 12%,rgba(230,110,40,.22),transparent 70%),radial-gradient(620px 620px at 70% 98%,rgba(70,100,230,.20),transparent 70%),radial-gradient(520px 520px at 6% 92%,rgba(150,70,220,.18),transparent 70%)}';
    C += 'body.glass .app,body.glass main{background:transparent!important}';
    /* tarjetas */
    C += 'body.glass details.sec[id],body.glass .hhead,body.glass #vistaAtleta .pane>.sec,body.glass .gTile,body.glass #gAjustes>.gTile{'+glass+';border-radius:20px}';
    C += 'body.glass .hhead{padding:18px 22px;border-bottom:0}';
    C += 'body.glass #ppcHero{border-radius:20px}';
    /* aside */
    C += 'body.glass aside:not(#ppcLateral){'+glass+';border-radius:0 22px 22px 0;border-left:0!important;overflow-y:auto}';
    C += 'body.glass .lista{min-height:230px}';
    C += 'body.glass .item.on{background:rgba(242,205,92,.14)!important;border-color:rgba(242,205,92,.45)!important}';
    C += 'body.glass .nuevo{background:linear-gradient(180deg,#F6D879,#D9A93A)!important;color:#241a00!important;font-weight:800;border-radius:12px;box-shadow:0 8px 22px rgba(217,169,58,.30)}';
    C += 'body.glass .buscar{background:rgba(255,255,255,.07)!important;border-color:rgba(255,255,255,.15)!important}';
    /* menú */
    C += '#gNav{display:none;padding:2px 12px 6px}';
    C += 'body.glass-nav #gNav{display:block}';
    C += '#gNav .gg{font:700 9.5px/1 ui-monospace,Menlo,monospace;letter-spacing:1.4px;color:rgba(255,255,255,.42);padding:11px 10px 5px}';
    C += '#gNav button{display:flex;align-items:center;gap:10px;width:100%;background:none;border:1px solid transparent;color:rgba(255,255,255,.78);font:500 13px system-ui,sans-serif;padding:7px 10px;border-radius:11px;cursor:pointer;text-align:left}';
    C += '#gNav button:hover{background:rgba(255,255,255,.07)}';
    C += '#gNav button.on{background:linear-gradient(135deg,rgba(255,255,255,.16),rgba(255,255,255,.06));border-color:rgba(255,255,255,.22);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}';
    C += '#gNav button .ic{width:18px;text-align:center;color:#E8C15C;font-size:12px}';
    C += '#gNav button .ct{margin-left:auto;background:#E8C15C;color:#241a00;border-radius:20px;font:800 10px system-ui;padding:2px 7px;min-width:18px;text-align:center}';
    C += '#gNav button .ct:empty{display:none}';
    C += '#gNav button:focus-visible{outline:2px solid #E8C15C;outline-offset:1px}';
    /* inicio: una vista a la vez (solo escritorio) */
    C += 'body.glass-nav #ppcTabs,body.glass-nav .ppcTabsL,body.glass-nav .racc{display:none!important}';
    C += 'body.glass-nav #ppcLateral{display:contents!important}';
    C += 'body.glass-nav #vistaInicio.ppcDesk:not([style*="display: none"]):not([style*="display:none"]){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}';
    C += 'body.glass-nav #vistaInicio#vistaInicio.ppcDesk > *,body.glass-nav #vistaInicio#vistaInicio #ppcLateral > *{grid-column:1 / -1}';
    C += 'body.glass-nav #ppcSesFab{display:none!important}';
    C += 'body.glass-nav[data-gv="hoy"] #vistaInicio .hhead{order:0}body.glass-nav[data-gv="hoy"] #vistaInicio #ppcHero{order:1}body.glass-nav[data-gv="hoy"] #vistaInicio #acHoy{order:2}body.glass-nav[data-gv="hoy"] #vistaInicio #acAtencion{order:3}body.glass-nav[data-gv="hoy"] #vistaInicio #acAdherencia{order:4}';
    C += 'body.glass-nav #vistaInicio #ppcHero .hfrase{font-size:20px!important;line-height:1.35}body.glass-nav #vistaInicio #ppcHero .hlogo{display:none!important}';
    C += 'body.glass-nav #vistaInicio #ppcHero{min-height:0!important;padding:16px 22px}';
    C += 'body.glass-nav #vistaInicio #gAjustes{display:none}';
    C += 'body.glass-nav[data-gv="hoy"] #vistaInicio#vistaInicio #ppcLateral #acAtencion,body.glass-nav[data-gv="hoy"] #vistaInicio#vistaInicio.ppcDesk > #acAtencion{grid-column:1!important}body.glass-nav[data-gv="hoy"] #vistaInicio#vistaInicio #ppcLateral #acAdherencia,body.glass-nav[data-gv="hoy"] #vistaInicio#vistaInicio.ppcDesk > #acAdherencia{grid-column:2!important}';
    C += 'body.glass-nav #vistaInicio details.sec[id]{margin-bottom:0}';
    Object.keys(VISTAS).forEach(function(v){
      var mostrar = VISTAS[v];
      var ocultar = TODOS.filter(function(s){ return mostrar.indexOf(s) < 0; });
      C += 'body.glass-nav[data-gv="'+v+'"] #vistaInicio#vistaInicio :is('+ocultar.join(',')+'){display:none!important}';
      mostrar.forEach(function(s){ if(s.charAt(0)==='#' && s!=='#ppcHero') C += 'body.glass-nav[data-gv="'+v+'"] #vistaInicio#vistaInicio '+s+'{display:block!important}'; });
    });
    C += 'body.glass-nav[data-gv="hoy"] #vistaInicio .hhead{display:flex!important}';
    C += 'body.glass-nav #vistaInicio#vistaInicio :is(#acPagos,#acIngresos,#acPrecios,#secProspectos,#acAnamnesis,#acSeguimiento,#acCalendario,#acVencimientos)>summary{font-size:15px}';
    /* ajustes */
    C += '#gAjustes .gTile{padding:18px 20px;margin-bottom:12px}#gAjustes h3{margin:0 0 4px;font:700 15px system-ui}#gAjustes p{margin:0 0 12px;color:rgba(255,255,255,.6);font-size:12.5px}';
    C += '.gBtn{background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:11px;padding:9px 14px;font:600 12.5px system-ui;cursor:pointer;margin:0 8px 8px 0}.gBtn:hover{background:rgba(255,255,255,.17)}';
    C += '.gBtn.oro{background:linear-gradient(180deg,#F6D879,#D9A93A);color:#241a00;border-color:transparent;font-weight:800}';
    /* ficha: encabezado fijo */
    C += 'body.glass #vistaAtleta .mh{position:sticky;top:8px;z-index:60;'+glass+';border-radius:20px;padding:14px 18px;margin-bottom:14px;align-items:center}';
    C += 'body.glass #vistaAtleta .mav{background:linear-gradient(135deg,#F6D879,#D9A93A);color:#241a00;border:0;font-weight:800}';
    C += '#gChips{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}';
    C += '#gChips .gc{font:600 11px system-ui;padding:3px 10px;border-radius:20px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:rgba(255,255,255,.85);white-space:nowrap}';
    C += '#gChips .gc.ro{background:rgba(232,90,80,.18);border-color:rgba(232,90,80,.5);color:#FFB4AC}#gChips .gc.am{background:rgba(229,176,86,.16);border-color:rgba(229,176,86,.5);color:#F2CE86}#gChips .gc.ve{background:rgba(99,194,149,.15);border-color:rgba(99,194,149,.45);color:#9BE0BF}';
    C += 'body:not(.glass) #gChips,body:not(.glass) .gAct,body:not(.glass) .tab[data-p="pRes"],body:not(.glass) #pRes{display:none!important}';
    C += 'body.glass #vistaAtleta .mact .b2{border-radius:11px}';
    C += '.gAct{background:linear-gradient(180deg,#F6D879,#D9A93A)!important;color:#241a00!important;border-color:transparent!important;font-weight:800!important}';
    /* pestañas segmentadas */
    C += 'body.glass #vistaAtleta .tabs{display:inline-flex;max-width:100%;gap:2px;padding:4px;border-radius:15px;border-bottom:0;margin-bottom:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}';
    C += 'body.glass #vistaAtleta .tab{border:0!important;border-radius:11px;padding:9px 15px;font:600 12.5px system-ui;letter-spacing:0;text-transform:none;color:rgba(255,255,255,.65)}';
    C += 'body.glass #vistaAtleta .tab.on{background:linear-gradient(180deg,#F6D879,#D9A93A);color:#241a00}';
    C += 'body.glass #vistaAtleta .tab[data-p="p1"]{display:none}';
    /* resumen */
    C += '#pRes .gGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}@media(max-width:900px){#pRes .gGrid{grid-template-columns:1fr}}';
    C += '#pRes .gTile{padding:16px 18px;border-radius:20px;'+glass+'}#pRes .gTile.full{grid-column:1 / -1}';
    C += '#pRes .gT{font:700 10px ui-monospace,Menlo,monospace;letter-spacing:1.3px;color:rgba(255,255,255,.5);text-transform:uppercase;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center}';
    C += '#pRes .gBig{font:800 26px system-ui;letter-spacing:-.5px}#pRes .gSub{color:rgba(255,255,255,.6);font-size:12.5px}';
    C += '#pRes .gRow{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13px}#pRes .gRow:last-child{border:0}#pRes .gRow b{font-weight:600}';
    C += '#pRes .gMac{display:flex;gap:8px;margin-top:10px}#pRes .gMac>div{flex:1;background:rgba(255,255,255,.07);border-radius:12px;padding:8px 10px;text-align:center}#pRes .gMac b{display:block;font:800 16px system-ui}#pRes .gMac span{font-size:10.5px;color:rgba(255,255,255,.55)}';
    C += '#pRes .gVacio{color:rgba(255,255,255,.5);font-size:12.5px;padding:6px 0}';
    C += '#pRes .gUp{color:#9BE0BF}#pRes .gDn{color:#FFB4AC}';
    /* móvil */
    C += '@media(max-width:900px){body.glass aside:not(#ppcLateral){border-radius:0 0 22px 22px}body.glass #vistaAtleta .tabs{display:flex;overflow-x:auto}}';
    var st = document.createElement('style'); st.id = 'ppcGlassCss'; st.textContent = C; document.head.appendChild(st);
  }

  /* ───────────── menú lateral ───────────── */
  function montarNav(){
    if($('gNav')) return;
    var aside = document.querySelector('.app > aside'); var sb = aside && aside.querySelector('.sbtop'); if(!sb) return;
    var n = document.createElement('nav'); n.id = 'gNav'; n.setAttribute('aria-label','Navegación del panel');
    n.innerHTML = MENU.map(function(g){
      return '<div class="gg">'+g[0]+'</div>'+g[1].map(function(i){
        return '<button type="button" data-gv="'+i[0]+'"><span class="ic">'+i[2]+'</span><span>'+i[1]+'</span><span class="ct" id="gct-'+i[0]+'"></span></button>';
      }).join('');
    }).join('');
    sb.parentNode.insertBefore(n, sb);
    n.addEventListener('click', function(ev){
      var b = ev.target.closest('button[data-gv]'); if(!b) return;
      var v = b.dataset.gv;
      if(v === 'sesion'){ try{ window.ppcSesionCoach.abrir(); }catch(e){ var f = $('ppcSesFab'); if(f) f.click(); } return; }
      if(v === 'atletas'){ volverInicio(); var bu = $('buscar'); if(bu){ bu.scrollIntoView({block:'nearest'}); bu.focus(); } return; }
      vista(v);
    });
    n.querySelector('[data-gv="hoy"]').classList.add('on');
  }
  function volverInicio(){
    var va = $('vistaAtleta');
    if(va && va.style.display !== 'none' && typeof irInicio === 'function') irInicio();
  }
  function vista(v){
    if(!VISTAS[v]) v = 'hoy';
    document.body.setAttribute('data-gv', v);
    try{ sessionStorage.setItem('ppc_gv', v); }catch(e){}
    document.body.setAttribute('data-tab', 'hoy');
    volverInicio();
    if(v !== 'hoy' && v !== 'ajustes') VISTAS[v].forEach(function(s){ var el = document.querySelector('#vistaInicio '+s); if(el && el.tagName === 'DETAILS'){ el.open = true; el.classList.remove('cerrada'); } });
    marcarNav();
    window.scrollTo(0,0);
  }
  function marcarNav(){
    var nav = $('gNav'); if(!nav) return;
    var va = $('vistaAtleta'), enFicha = va && va.style.display !== 'none';
    var v = document.body.getAttribute('data-gv') || 'hoy';
    [].forEach.call(nav.querySelectorAll('button'), function(b){ b.classList.toggle('on', enFicha ? b.dataset.gv === 'atletas' : b.dataset.gv === v); });
  }
  function contadores(){
    function set(id, n){ var e = $('gct-'+id); if(e) e.textContent = n > 0 ? String(n) : ''; }
    try{
      var h = $('cntHoy'); var n = h ? parseInt(h.dataset.n || h.textContent, 10) : 0; set('hoy', isNaN(n) ? 0 : n);
      var cob = 0; reg().forEach(function(a){ if(a.estado === 'pausa') return; var d = typeof diasHasta === 'function' ? diasHasta(a.vence) : null; if(d !== null && d !== undefined && !isNaN(d) && d <= 7) cob++; });
      set('cobros', cob);
      var an = $('anPend'); var m = an ? parseInt(an.textContent, 10) : 0; set('anamnesis', isNaN(m) ? 0 : m);
    }catch(e){}
  }

  /* ───────────── Ajustes ───────────── */
  function montarAjustes(){
    if($('gAjustes')) return;
    var v = $('vistaInicio'); if(!v) return;
    var d = document.createElement('div'); d.id = 'gAjustes';
    d.innerHTML = '<div class="gTile"><h3>Vista del panel</h3><p>El estilo glass es una capa visual: no cambia datos ni funciones. Puedes volver a la vista clásica cuando quieras.</p><button class="gBtn oro" type="button" id="gTg"></button></div>'+
      '<div class="gTile"><h3>Datos</h3><p>Vuelve a leer a todos los atletas desde la nube.</p><button class="gBtn" type="button" id="gRef">Actualizar datos</button></div>'+
      '<div class="gTile"><h3>Cuenta</h3><p>Inicia o cierra sesión del panel.</p><button class="gBtn" type="button" id="gCta">Sesión de cuenta</button></div>';
    v.appendChild(d);
    function lbl(){ $('gTg').textContent = on() ? 'Cambiar a vista clásica' : 'Activar vista glass'; }
    lbl();
    d.addEventListener('click', function(ev){
      var t = ev.target;
      if(t.id === 'gTg'){ try{ localStorage.setItem(KEY, on() ? '0' : '1'); }catch(e){} aplicar(); lbl(); }
      if(t.id === 'gRef'){ var r = $('raRefrescar'); if(r) r.click(); }
      if(t.id === 'gCta'){ var c = $('authChip'); if(c) c.click(); }
    });
  }

  /* ───────────── ficha del atleta ───────────── */
  function chips(a){
    var h = [];
    if(a.estado === 'pausa') h.push('<span class="gc">En pausa</span>');
    else {
      var dv = null; try{ dv = diasHasta(a.vence); }catch(e){}
      if(dv !== null && dv !== undefined && !isNaN(dv)){
        if(dv < 0) h.push('<span class="gc ro">Plan vencido hace '+(-dv)+(dv === -1 ? ' día' : ' días')+'</span>');
        else if(dv <= 7) h.push('<span class="gc am">Vence '+(dv === 0 ? 'hoy' : 'en '+dv+(dv === 1 ? ' día' : ' días'))+'</span>');
        else h.push('<span class="gc ve">Plan al día · '+dv+' días</span>');
      }
    }
    try{ var ad = adherenciaSemana(a.id); if(ad) h.push('<span class="gc '+(ad.pct >= 75 ? 've' : ad.pct >= 40 ? 'am' : 'ro')+'">Adherencia '+ad.pct+'%</span>'); }catch(e){}
    if(a.chk){ var dc = null; try{ dc = diasHasta(a.chk); }catch(e){} if(dc !== null && !isNaN(dc)) h.push('<span class="gc'+(dc < 0 ? ' ro' : '')+'">'+(dc < 0 ? 'Chequeo atrasado ' + (-dc) + ' d' : 'Próx. chequeo '+(dc === 0 ? 'hoy' : 'en '+dc+' d'))+'</span>'); }
    return h.join('');
  }
  function montarFicha(){
    var mh = document.querySelector('#vistaAtleta .mh'); if(!mh) return;
    if(!$('gChips')){
      var nm = $('hNm'); var box = nm && nm.parentNode; if(!box) return;
      var c = document.createElement('div'); c.id = 'gChips'; box.appendChild(c);
    }
    var act = mh.querySelector('.mact');
    if(act && !$('gRenovar')){
      var r = document.createElement('button'); r.className = 'b2 gAct'; r.id = 'gRenovar'; r.type = 'button'; r.textContent = 'Renovar';
      var s = document.createElement('button'); s.className = 'b2'; s.id = 'gSes'; s.type = 'button'; s.textContent = '👥 Sesión';
      act.insertBefore(r, act.firstChild);
      var wa = $('btnWa'); if(wa) wa.insertAdjacentElement('afterend', s); else act.appendChild(s);
      r.addEventListener('click', function(){ var a = window.__gAct && window.__gAct(); if(a && typeof abrirRenovar === 'function') abrirRenovar(a); });
      s.addEventListener('click', function(){ try{ window.ppcSesionCoach.abrir(); }catch(e){ var f = $('ppcSesFab'); if(f) f.click(); } });
    }
    /* pestañas: Resumen primero, Datos se fusiona en Perfil */
    var tabs = document.querySelector('#vistaAtleta .tabs');
    if(tabs && !tabs.querySelector('[data-p="pRes"]')){
      var tb = document.createElement('button'); tb.className = 'tab'; tb.dataset.p = 'pRes'; tb.textContent = 'Resumen';
      tabs.insertBefore(tb, tabs.firstChild);
      var map = {p2:'Entrenamiento', p3:'Nutrición', p5:'Progreso', p7:'Chequeos', p10:'Perfil'};
      Object.keys(map).forEach(function(k){ var b = tabs.querySelector('[data-p="'+k+'"]'); if(b) b.textContent = map[k]; });
      var pane = document.createElement('div'); pane.className = 'pane'; pane.id = 'pRes';
      var p1 = $('p1'); p1.parentNode.insertBefore(pane, p1);
      try{ TAB_PARES.p10 = ['p10','p9','p1']; TAB_PARES.pRes = ['pRes']; }catch(e){}
      tb.addEventListener('click', function(){
        [].forEach.call(document.querySelectorAll('#vistaAtleta .tab'), function(x){ x.classList.remove('on'); });
        [].forEach.call(document.querySelectorAll('.pane'), function(x){ x.classList.remove('on'); });
        tb.classList.add('on'); pane.classList.add('on'); resumen();
      });
    }
  }
  function actual(){ try{ return act; }catch(e){ return null; } }
  window.__gAct = actual;

  function spark(vals){
    if(vals.length < 2) return '';
    var W = 320, H = 70, p = 8, mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals); if(mx === mn){ mx += 1; mn -= 1; }
    var pts = vals.map(function(v,i){ return [p + i*(W-2*p)/(vals.length-1), H-p - (v-mn)/(mx-mn)*(H-2*p)]; });
    var d = pts.map(function(q,i){ return (i ? 'L' : 'M')+q[0].toFixed(1)+' '+q[1].toFixed(1); }).join(' ');
    var l = pts[pts.length-1];
    return '<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="70" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="none" stroke="#E8C15C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+l[0].toFixed(1)+'" cy="'+l[1].toFixed(1)+'" r="4" fill="#F6D879"/></svg>';
  }
  function pesos(a, d){
    var m = {};
    (a.hist || []).forEach(function(h){ var w = parseFloat(String(h[1]).replace(',','.')); if(/^\d{4}-\d{2}-\d{2}$/.test(h[0]||'') && w > 0) m[h[0]] = w; });
    ((d && d.progressLog) || []).forEach(function(e){ var w = e ? parseFloat(String(e.weight).replace(',','.')) : NaN; if(e && /^\d{4}-\d{2}-\d{2}$/.test(e.date||'') && w > 0) m[e.date] = w; });
    return Object.keys(m).sort().map(function(k){ return [k, m[k]]; });
  }
  function fcorta(f){ var p = f.split('-'); return p[2]+'/'+p[1]; }
  function resumen(){
    var a = actual(), pane = $('pRes'); if(!a || !pane) return;
    var d = (typeof HOME !== 'undefined' && HOME.datos) ? HOME.datos[a.id] : null;
    var T = [];
    /* plan y chequeo */
    var dv = null; try{ dv = diasHasta(a.vence); }catch(e){}
    var sem = ''; try{ sem = a.ini_f ? semanaHoy(a.ini_f) : ''; }catch(e){}
    T.push('<div class="gTile"><div class="gT">Plan y seguimiento</div>'+
      '<div class="gRow"><span>Plan</span><b>'+esc(a.tipoPlan || 'básico')+'</b></div>'+
      '<div class="gRow"><span>Vence</span><b>'+esc(a.vence || '—')+(dv !== null && dv !== undefined && !isNaN(dv) ? ' · '+(dv < 0 ? 'hace '+(-dv)+' d' : dv+' d') : '')+'</b></div>'+
      '<div class="gRow"><span>Próximo chequeo</span><b>'+esc(a.chk || '—')+'</b></div>'+
      (sem ? '<div class="gRow"><span>Semana de ciclo</span><b>'+esc(sem)+'</b></div>' : '')+'</div>');
    /* peso */
    var P = pesos(a, d), ult = P.slice(-8);
    var pb = '<div class="gVacio">Aún no hay pesos registrados.</div>';
    if(ult.length){
      var u = ult[ult.length-1][1], dl = ult.length > 1 ? u - ult[ult.length-2][1] : null;
      pb = '<div class="gBig">'+u.toFixed(1).replace('.',',')+' kg'+(dl !== null ? ' <span class="gSub '+(dl <= 0 ? 'gUp' : 'gDn')+'">'+(dl > 0 ? '+' : '')+dl.toFixed(1).replace('.',',')+'</span>' : '')+'</div>'+
        '<div class="gSub">'+fcorta(ult[0][0])+' → '+fcorta(ult[ult.length-1][0])+' · '+ult.length+' registros</div>'+spark(ult.map(function(x){ return x[1]; }));
    }
    T.push('<div class="gTile"><div class="gT">Peso · últimos chequeos</div>'+pb+'</div>');
    /* nutrición */
    var bl = (a.nut && a.nut.bloques && a.nut.bloques[0]) || null, nb = '<div class="gVacio">Sin pauta de nutrición cargada.</div>';
    if(bl && bl.kcal){
      nb = '<div class="gBig">'+esc(bl.kcal)+' kcal</div><div class="gSub">'+esc(bl.n || 'Pauta general')+'</div>'+
        '<div class="gMac"><div><b>'+esc(bl.p)+' g</b><span>Proteína</span></div><div><b>'+esc(bl.c)+' g</b><span>Carbos</span></div><div><b>'+esc(bl.g)+' g</b><span>Grasas</span></div></div>';
    }
    T.push('<div class="gTile"><div class="gT">Nutrición</div>'+nb+'</div>');
    /* cargas */
    var lh = (d && d.loadHistory) || {}, ev = [];
    Object.keys(lh).forEach(function(k){
      var arr = (lh[k] || []).filter(function(e){ return e && /^\d{4}-\d{2}-\d{2}$/.test(e.date||'') && typeof e.kg === 'number'; }).sort(function(x,y){ return x.date < y.date ? -1 : 1; });
      if(!arr.length) return;
      var last = arr[arr.length-1], prev = arr.slice(0,-1).reduce(function(m,e){ return Math.max(m, e.kg); }, 0);
      var nm = k; try{ nm = (typeof nombreEjercicio === 'function' && nombreEjercicio(a, k)) || k; }catch(e){}
      ev.push({nm:nm, kg:last.kg, f:last.date, pr: prev > 0 && last.kg > prev});
    });
    ev.sort(function(x,y){ return x.f < y.f ? 1 : -1; });
    var cb = ev.length ? ev.slice(0,5).map(function(e){ return '<div class="gRow"><span>'+(e.pr ? '🏆 ' : '')+esc(e.nm)+'</span><b>'+e.kg+' kg · '+fcorta(e.f)+'</b></div>'; }).join('') : '<div class="gVacio">'+(d ? 'Aún no registra cargas.' : 'Sin datos de la nube todavía: usa “Ver su actividad” en ⋯ Más.')+'</div>';
    T.push('<div class="gTile"><div class="gT">Últimas cargas · récords</div>'+cb+'</div>');
    /* notas */
    T.push('<div class="gTile full"><div class="gT"><span>Notas del coach</span><button class="gBtn" type="button" id="gNota" style="margin:0;padding:5px 11px">Editar</button></div>'+
      (a.nota ? '<div style="white-space:pre-wrap;font-size:13.5px">'+esc(a.nota)+'</div>' : '<div class="gVacio">Sin notas.</div>')+'</div>');
    pane.innerHTML = '<div class="gGrid">'+T.join('')+'</div>';
    var gn = $('gNota'); if(gn) gn.onclick = function(){ var t = document.querySelector('.tab[data-p="p1"]'); if(t) t.click(); setTimeout(function(){ var f = $('fNota'); if(f){ f.scrollIntoView({block:'center'}); f.focus(); } }, 120); };
  }
  function pintarFicha(){
    var a = actual(); if(!a) return;
    var c = $('gChips'); if(c) c.innerHTML = chips(a);
    var pane = $('pRes'); if(pane && pane.classList.contains('on')) resumen();
  }

  /* ───────────── aplicar / enganches ───────────── */
  function aplicar(){
    var g = on();
    document.body.classList.toggle('glass', g);
    var nav = g && desk();
    document.body.classList.toggle('glass-nav', nav);
    if(nav){
      var v = document.body.getAttribute('data-gv') || (function(){ try{ return sessionStorage.getItem('ppc_gv'); }catch(e){ return null; } })() || 'hoy';
      document.body.setAttribute('data-gv', VISTAS[v] ? v : 'hoy');
      document.body.setAttribute('data-tab', 'hoy');
    }
    marcarNav();
    /* en modo clásico la ficha vuelve a su pestaña Datos */
    var t1 = document.querySelector('#vistaAtleta .tab[data-p="p1"]'), tr = document.querySelector('#vistaAtleta .tab[data-p="pRes"]');
    if(!g && tr && tr.classList.contains('on') && t1) t1.click();
  }
  function envolver(){
    if(window.__gWrap) return;
    if(typeof window.cargar === 'function'){
      var c0 = window.cargar;
      window.cargar = function(a){ var r = c0.apply(this, arguments); try{ montarFicha(); pintarFicha(); }catch(e){} return r; };
    }
    if(typeof window.irAtleta === 'function'){
      var i0 = window.irAtleta;
      window.irAtleta = function(a){
        var r = i0.apply(this, arguments);
        try{ montarFicha(); if(on()){ var t = document.querySelector('#vistaAtleta .tab[data-p="pRes"]'); if(t) t.click(); } pintarFicha(); marcarNav(); }catch(e){}
        return r;
      };
    }
    if(typeof window.irInicio === 'function'){
      var h0 = window.irInicio;
      window.irInicio = function(){ var r = h0.apply(this, arguments); try{ marcarNav(); }catch(e){} return r; };
    }
    window.__gWrap = 1;
  }
  function init(){
    css(); montarNav(); montarAjustes(); montarFicha(); envolver(); aplicar(); contadores();
    var n = 0, iv = setInterval(function(){ n++; montarNav(); montarAjustes(); montarFicha(); aplicar(); if(n > 12) clearInterval(iv); }, 600);
    setInterval(function(){ contadores(); pintarFicha(); }, 2500);
    window.addEventListener('resize', aplicar);
    document.addEventListener('click', function(ev){
      var t = ev.target.closest && ev.target.closest('.tab[data-p]'); if(!t) return;
      /* "Datos" ahora vive dentro de Perfil: resalta Perfil cuando se abre por código */
      if(t.dataset.p === 'p1' && on()){ var p = document.querySelector('#vistaAtleta .tab[data-p="p10"]'); if(p) setTimeout(function(){ document.querySelectorAll('#vistaAtleta .tab').forEach(function(x){ x.classList.remove('on'); }); p.classList.add('on'); }, 0); }
    }, true);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
