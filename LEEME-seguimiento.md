# Seguimiento automático (procesos 1, 2 y 3)

Archivos (misma ruta en el repo):
- `panel-coach-ppc.html` — en "Necesita tu atención" aparece la línea "Últimos 7 días: X de Y atletas cumplen ≥70 % de sus entrenos" con los que van bajo. Abrir `panel-coach-ppc.html#seguimiento` abre esa sección directo (el push del coach lleva a ese enlace). La lista de alertas con botón de WhatsApp ya existía y se mantiene.
- `scripts/recordatorios.js` — agrega 2 cosas:
  1. **Resumen diario al coach** ~08:30 (Chile): un push con quién necesita seguimiento (sin actividad ≥4 días, plan por vencer ≤7 días, chequeo cercano o sin ingresar, señales de cuidado). Los lunes suma el cumplimiento semanal. Si no hay nada, no manda push. Usa el celular registrado en la campana del panel.
  2. **Renovación al atleta**: push 7, 3, 1 días antes y el día del vencimiento (`plan.accessExpiresAt`), 10:00 hora del atleta, que abre `precios.html`.
- `scripts/seguimiento-lib.js` (+ `.test.js`) — la lógica, sin Firebase. Prueba: `node scripts/seguimiento-lib.test.js`.

Sin costo extra: usa la misma corrida de GitHub Actions (cada 30 min) y la misma lectura de Firestore.

Antes de dejarlo en producción:
1. Corre el workflow con `DRY_RUN=true` y revisa en el log las líneas `COACH resumen` y `[renovacion]`.
2. Un atleta en pausa con `accessExpiresAt` futuro también recibiría el aviso de renovación: si tienes pausados, quita su fecha o avísame y filtro por estado.
3. Cuando tengas los links de Mercado Pago, pega en `PAGO` de `precios.html` y los botones "Pagar" aparecen; el push ya apunta a esa página.
