/* PPC · Qué incluye cada modalidad · v1
   ÚNICO lugar donde se escribe lo que incluye cada servicio. Lo leen precios.html, precios-presencial.html
   y el cotizador del panel (panel-coach-ppc.html). Para cambiar un texto, se cambia solo aquí. */
(function(){
  var HORARIO = "5:00 a 22:00 hrs";
  var APP = "Acceso a la app PPC: tu plan de entrenamiento, registro de cargas y progreso, plan de nutrición, chequeos y recordatorios";
  var WSP = "Respuesta por WhatsApp en horario hábil (" + HORARIO + ")";

  var D = {
    horario: HORARIO,
    online: {
      basica: {
        corto: "App + seguimiento cada 2 semanas + protocolos básicos de trabajo",
        items: [
          "Seguimiento cada 2 semanas",
          "Protocolos básicos de trabajo",
          APP,
          WSP
        ]
      },
      avanzada: {
        corto: "App + seguimiento semanal + protocolos de alto rendimiento",
        items: [
          "Seguimiento semanal",
          "Protocolos de alto rendimiento",
          APP,
          WSP
        ]
      }
    },
    presencial: {
      corto: "Sesiones de 45 a 60 min + app y asesoría online incluidas",
      comun: [
        "Sesiones presenciales de 45 a 60 minutos",
        "Acceso a la app PPC (plan, registro de cargas, nutrición y chequeos)",
        "Asesoría online",
        WSP
      ],
      domicilio: [],
      gimnasio: ["El costo del gimnasio (mensualidad o pase) es de cargo del cliente"]
    }
  };

  /* Lista de ítems de un servicio. clave: "basica" | "avanzada" | "domicilio" | "gimnasio" */
  D.items = function(clave){
    if(D.online[clave]) return D.online[clave].items.slice();
    if(clave === "domicilio" || clave === "gimnasio") return D.presencial.comun.concat(D.presencial[clave]);
    return [];
  };
  /* Texto para WhatsApp: "*Incluye:*\n• …" */
  D.texto = function(clave){
    var l = D.items(clave); if(!l.length) return "";
    return "*Incluye:*\n" + l.map(function(x){ return "• " + x; }).join("\n");
  };
  /* HTML <ul> (los textos son constantes de este archivo, no entrada de usuarios) */
  D.html = function(clave, clase){
    var l = D.items(clave); if(!l.length) return "";
    return '<ul class="' + (clase || "inc") + '">' + l.map(function(x){ return "<li>" + x + "</li>"; }).join("") + "</ul>";
  };
  window.PPC_INCLUYE = D;
})();
