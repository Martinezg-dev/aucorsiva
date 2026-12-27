# Aucorsiva: autobuses de Córdoba en directo

App web para iPhone con las líneas de Aucorsa en directo y las del Consorcio según horario.

## Actualizarla
La rama `main` se publica sola en https://aucorsiva.vercel.app. Si algo sale mal, en Vercel se puede volver a la versión anterior con **Instant Rollback**.

Para instalarla en el iPhone: abre la dirección en Safari y pulsa Compartir > **Añadir a pantalla de inicio**.

La app es pública para quien tenga la dirección. El saldo y las paradas favoritas se guardan solo en cada móvil.

## Cómo funciona el directo
`api/live.js` lee el servicio GTFS-Realtime oficial de Aucorsa (posiciones, llegadas y avisos), lo valida y lo entrega a la app cada pocos segundos. No recibe parámetros, no guarda nada y elimina las matrículas. Si Aucorsa falla, la app lo avisa y muestra el horario.

## Datos
- Aucorsa: datos de Aucorsa vía el [Punto de Acceso Nacional](https://nap.transportes.gob.es/ConjuntoDato/Detail/1375), tratados por esta app. [Powered by MITRAMS](https://www.transportes.gob.es/). Horarios de aucorsa.es del 26/12/2026. Uso no comercial.
- Consorcio: información proporcionada por el Portal de Datos Abiertos de la Red de Consorcios de Transporte de Andalucía (26/12/2026), válida hasta el 31/03/2027.
- Calles: mapa base del Instituto Geográfico Nacional, CC BY 4.0 scne.es, servido por `api/tesela.js`.
- Límites municipales: IGN. Río: Natural Earth.

App independiente, sin relación con Aucorsa, el Consorcio, la Junta de Andalucía ni el Ministerio.
