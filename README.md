# Aucorsiva: autobuses de Córdoba en directo

App web para iPhone con las líneas de Aucorsa en directo y las del Consorcio según horario.

## Ponerla en marcha
1. Crea en github.com/new un repositorio vacío llamado `aucorsiva`.
2. Sube el contenido de esta carpeta, con las subcarpetas `api` y `public`. Hace falta un ordenador; desde el iPhone no se pueden subir carpetas.
3. Entra en vercel.com/new con tu cuenta de GitHub, elige `aucorsiva` y pulsa **Deploy**, sin tocar nada más.
4. Abre en Safari la dirección que te da Vercel y pulsa Compartir > **Añadir a pantalla de inicio**.

La app será pública para quien tenga la dirección. Tu saldo y tus favoritos se guardan solo en tu iPhone.

## Cómo funciona el directo
`api/live.js` lee el servicio GTFS-Realtime oficial de Aucorsa (posiciones, llegadas y avisos), lo valida y lo entrega a la app cada pocos segundos. No recibe parámetros, no guarda nada y elimina las matrículas. Si Aucorsa falla, la app lo avisa y muestra el horario.

## Datos
- Aucorsa: datos de Aucorsa vía el [Punto de Acceso Nacional](https://nap.transportes.gob.es/ConjuntoDato/Detail/1375), tratados por esta app. [Powered by MITRAMS](https://www.transportes.gob.es/). Horarios de aucorsa.es del 26/12/2026. Uso no comercial.
- Consorcio: información proporcionada por el Portal de Datos Abiertos de la Red de Consorcios de Transporte de Andalucía (26/12/2026), válida hasta el 31/03/2027.
- Límites municipales: IGN. Río: Natural Earth.

App independiente, sin relación con Aucorsa, el Consorcio, la Junta de Andalucía ni el Ministerio.
