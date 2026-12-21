# Vigía Five9: guía para supervisión y coordinación

**Vigía Five9** es una extensión del navegador que añade un panel a la pantalla de supervisión de Five9 (Supervisor de Escritorio Plus). El panel te avisa en tiempo real de:

- técnicos en **Listo con algún canal desconectado**;
- técnicos **disponibles** (en Listo, sin ninguna interacción y con todos sus canales);
- **pausas**: quién entra, cambia o sale de pausa, cuánto dura cada una y **quién pasa del tiempo máximo** de su tipo de pausa;
- **colas con llamadas esperando y ningún técnico libre**;
- técnicos con **habilidades inactivas**;
- y, al hacer clic en un técnico, su **ficha**: desde ahí puedes **conectar los canales que le faltan** o **activar sus habilidades inactivas** en Five9;
- si tu paquete trae **acuerdos**: las **llamadas entrantes** y los **buzones de voz** del día de ese cliente, con aviso antes de que pasen 10 minutos sin devolver la llamada, y el resumen de los días anteriores.

Además, el **📊 Informe del día** descarga las pausas, los buzones de voz, el resumen por día y los cambios hechos desde el panel en archivos que se abren en Excel.

**Por sí solo, no cambia nada en Five9: solo avisa.** Solo cambia algo cuando tú pulsas un botón en la [ficha de un técnico](#ficha-del-técnico). Funciona con tu propio usuario de Five9 y no pide ni guarda contraseñas.

Es una **versión de prueba**. Si algo falla o se te ocurre una mejora, usa el botón **📝** del panel (ver al final).

## Instalación (Edge o Chrome)
1. Descomprime el archivo `.zip` en una carpeta que no vayas a borrar, por ejemplo `Documentos\Vigia-Five9`. Dentro queda la carpeta **`vigia-five9`**. **No la borres ni la muevas después:** el navegador carga la extensión desde ahí.
2. Abre `edge://extensions` en Edge o `chrome://extensions` en Chrome.
3. Activa el **Modo de desarrollador**: en Edge, en el menú de la izquierda; en Chrome, arriba a la derecha.
4. Pulsa **Cargar descomprimida** y elige la carpeta `vigia-five9`, la que contiene `manifest.json`.
5. Abre o recarga la pantalla de supervisión de Five9. El panel aparece abajo a la derecha en unos segundos.

Si el navegador muestra un aviso sobre extensiones en modo de desarrollador, ciérralo: es normal en extensiones internas.

**Actualizar a una versión nueva:** descomprime el nuevo `.zip` en el mismo sitio y deja que **reemplace** los archivos de la carpeta `vigia-five9`. Después pulsa **↻ (Recargar)** en la extensión, en `edge://extensions`, y recarga Five9. La carpeta se llama siempre igual, así que no hace falta quitar ni volver a cargar la extensión.

> Si tenías cargada una carpeta antigua con la versión en el nombre (por ejemplo `vigia-five9-0.8.0`), quítala en `edge://extensions` y carga la nueva carpeta `vigia-five9` una sola vez.

## Uso rápido
| Elemento | Para qué sirve |
|---|---|
| Números de colores en la barra | Totales: 🔵 buzones de voz pendientes del acuerdo · 🟠 colas sin técnicos libres (estos dos, solo si hay alguno) · 🔴 sin canal · 🟢 disponibles · 🟡 en pausa · 🟣 habilidades inactivas |
| 🔎 Buscar técnico o habilidad | Escribe parte del nombre de un técnico (ves su estado y todas sus habilidades) o de una cola (ves quién la tiene) |
| Clic en el título de una sección | Abre o cierra la sección |
| Clic en un técnico | Abre su **ficha**: estado, canales y habilidades, con botones para conectar canales y activar habilidades (en cualquier sección o en la búsqueda) |
| Ratón sobre el nombre de un técnico | Muestra sus habilidades activas e inactivas |
| Botones de la sección "En pausa" | Filtran por tipo de pausa; **⏱️ Sobre el límite** muestra solo quien pasó del tiempo máximo |
| 📊 Informe del día (Excel) | Resumen del día y descarga de los archivos (pie del panel) |
| 📝 | Enviar un fallo o una sugerencia |
| ✨ / 💤 | Activa o desactiva las animaciones |
| 🔔 / 🔕 | Activa o silencia los sonidos (pausas, pausas largas, colas y buzones de voz) |
| — / ▢ | Minimiza o restaura el panel |
| ⧉ / ↩ | Abre el panel en una **ventana flotante, siempre encima** de las demás ventanas (Edge y Chrome), o lo devuelve a la página |

- El sonido funciona después del primer clic en la página de Five9 (es una norma del navegador).
- Si recargas Five9 con la ventana flotante abierta, la ventana se cierra. Pulsa **"Reabrir ventana"** en el panel.

## Tiempo máximo de cada pausa
Cada tipo de pausa tiene un tiempo máximo:

| Pausa | Máximo |
|---|---|
| WC, Baño | 10 min |
| Pausa activa | 10 min |
| Descanso | 15 min |
| Comida | 60 min |

Tu paquete puede traer otros tiempos o tipos de pausa. Las demás pausas (Reunión, Formación, Cita Programada…) no tienen máximo, salvo que el paquete lo indique.

- Cuando un técnico pasa del máximo, sale el aviso **⏱️ "… lleva 11 min en WC (límite: 10 min)"** con un sonido propio, una sola vez por pausa.
- En "En pausa", su línea se pone en **rojo**, con **⏱️ +N min** (los minutos de más). El botón **⏱️ Sobre el límite** muestra solo a esos técnicos.
- En "Pausas finalizadas hoy", las pausas que pasaron del máximo quedan marcadas en rojo.
- Al abrir el panel, las pausas que ya estaban por encima del máximo se marcan en rojo, pero sin aviso.

## Colas con llamadas esperando y sin técnicos libres
La sección **"Llamadas en cola sin técnicos libres"** muestra las colas que tienen llamadas esperando desde hace 30 segundos o más, cuando hay técnicos conectados con esa habilidad pero **ninguno está libre**. Indica cuántos están atendiendo, en pausa o sin el canal de Voz.

Sale un aviso **📞** con sonido, una vez por cada vez que pasa. Normalmente la sección dice "Ninguno".

## Acuerdos: llamadas y buzones de voz
Si tu paquete trae acuerdos, arriba del todo aparece la sección **"Acuerdo …: llamadas y buzones de voz"**.

**📞 Llamadas.** Suma las campañas de entrada del acuerdo: **recibidas** ("Total de llamadas" en Five9), **gestionadas** y **abandonadas**. Pasa el ratón por encima para ver más detalle. Sirve para cruzar las llamadas recibidas con los tickets generados.
- El periodo es el de tu filtro de Five9. Para ver **el día completo**: en Five9, pulsa el botón **«Configurar filtros globales»** (al lado de **«Nueva vista»**, arriba) → **«Ajustar los filtros...»** → **Intervalo de tiempo: «Día»**. Mientras no esté en «Día», el panel te lo recuerda.

**📼 Buzones de voz.** Cada buzón de voz del día del acuerdo aparece en una línea: teléfono, cola, hora de llegada y estado.
- **Pendientes** arriba, del más antiguo al más nuevo, con el tiempo de espera:

  | Color | Tiempo esperando |
  |---|---|
  | 🟢 verde | menos de 5 min |
  | 🟡 amarillo | de 5 a 8 min |
  | 🔴 rojo | de 8 a 10 min |
  | 🔴 rojo parpadeando | 10 min o más: **fuera de plazo** |

- **Estados:** En cola · Aceptado (un técnico lo tomó) · Procesado · Borrado · Fuera de la cola (se pasó a otra cola o a un técnico).
- Los procesados muestran ✅, quién lo procesó y cuánto tardó.
- El resumen indica, por ejemplo: "Buzones de voz hoy: 4 · 1 pendiente · 3 de 3 devueltos a tiempo".

**Avisos, con sonido:**
- **📼 Nuevo buzón de voz**, con tres tonos que suben;
- **⏰ a los 8 minutos**: "quedan 2 min para los 10";
- **🚨 a los 10 minutos**: "sin devolver desde hace 10 min";
- **✅** cuando un técnico lo procesa (sin sonido).

**📅 Días anteriores.** El panel guarda, por día, las llamadas, los buzones de voz y cuántos se devolvieron a tiempo (90 días, sin teléfonos). Pasa el ratón por la línea "Días anteriores" para verlos. Las llamadas solo se guardan cuando el filtro de Five9 está en «Día».

**Ten en cuenta:**
- Si el paquete ya sabe en qué colas caen los buzones de voz del acuerdo, el panel muestra **todos los del día**, también los que se procesaron antes de abrirlo.
- Si no lo sabe, aparece la línea 🔎 **"Pulsa aquí para buscarlas"**. Pulsa una vez: el Vigía revisa las colas una a una (1–2 minutos) y recuerda las que tienen buzones de voz del acuerdo. Mientras tanto, solo ve los buzones de voz desde que se abrió el panel ("ninguno desde las HH:MM").
- "Devueltos a tiempo" solo cuenta los que el panel vio pendientes y después procesados.
- El Vigía solo lee los buzones de voz: **no los acepta, mueve ni borra**.
- **Para verlo sin esperar un buzón real:** pulsa F12 en Five9, pestaña Consola, y escribe `__vigiaFive9.demo('buzon')`. Aparece un buzón de prueba (600 000 000) que se pone en rojo en unos 20 segundos y desaparece a los 2 minutos.

## 📊 Informe del día (Excel)
Pulsa **"📊 Informe del día (Excel)"** en el pie del panel. Verás un resumen del día (pausas por tipo, pausas sobre el límite, acuerdos) y botones para descargar:

| Archivo | Contenido |
|---|---|
| Pausas | Cada pausa de hoy: técnico, tipo, inicio, fin, duración, límite y minutos de más |
| Buzones de voz | Cada buzón de voz del acuerdo de hoy, con el **teléfono parcial** (por ejemplo `600****00`), cola, estado, quién lo procesó y si fue a tiempo |
| Acuerdos por día | Llamadas, buzones de voz y devueltos a tiempo de cada día guardado |
| Cambios hechos hoy desde el panel | Cada cambio de hoy hecho desde la ficha (canales conectados, habilidades activadas, errores) y, si tu paquete trae la simulación, lo que se habría religado |

Los archivos son `.csv` y se abren con doble clic en Excel. Solo tienen lo que vio **tu** panel: si lo abriste a media mañana, las pausas anteriores no están.

## Ficha del técnico
Haz clic en un técnico en **cualquier sección** del panel o en un resultado de la **🔎 búsqueda**. Se abre su ficha, con:
- su estado y **desde qué hora**;
- sus **canales**: ✅ conectado, ❌ desconectado;
- **todas sus habilidades**, con la prioridad (P1, P2…): primero las inactivas.

| Botón | Qué hace en Five9 |
|---|---|
| **🔌 Conectar …** | Vuelve a conectar los canales que le faltan, como «Cambiar de estado». Solo aparece si el técnico está en **Listo** y no está en llamada. **En pausa no cambia nada**, para no sacarlo de la pausa. |
| **Activar** (junto a cada habilidad inactiva) | Activa esa habilidad, como «Ver/Editar habilidades». Las demás no cambian. |
| **🧩 Activar todas las inactivas** | Pide confirmación (**«✔ Sí, activar todas»**) y las activa todas a la vez. |
| **👁️ Marcar como visto** | Solo en tu panel: atenúa la línea del técnico. |
| **Cerrar** o **✕** | Cierra la ficha. También se cierra al hacer clic fuera. |

- Los cambios se hacen con **tu usuario** de Five9. Si no tienes permiso, la ficha muestra el error («⚠️ No se pudo…»).
- **Nunca desactiva habilidades ni cambia pausas.**
- Cada cambio queda en la sección **«Cambios hechos hoy desde el panel»** y en el informe del día.
- **Para practicar sin tocar a nadie:** pulsa F12 en Five9, pestaña Consola, y escribe `__vigiaFive9.demo('ficha')`. Se abre la ficha de un técnico de prueba; sus botones no cambian nada en Five9.

## Simulación de religar canales (solo si tu paquete la trae)
Si tu paquete la trae, la sección de cambios se llama **«Cambios desde el panel y simulación (hoy)»** y tiene dos botones:
- **⏹ Apagado** (así empieza): no hace nada.
- **🧪 Simulación:** anota a quién le religaría los canales, **sin cambiar nada** en Five9.

El Vigía **ya no religa canales por su cuenta**: para religarlos, usa la ficha del técnico.

## Enviar un fallo o una sugerencia
1. Pulsa **📝** en la barra del panel, o el enlace del pie: "¿Algo falla o tienes una idea?".
2. Elige **🐞 Algo falla** o **💡 Tengo una idea** y escríbelo con tus palabras. Si es un fallo, indica qué hacías, qué esperabas y qué pasó.
3. Pulsa **✉️ Enviar por correo**. Se abre tu correo con el mensaje listo: revísalo y pulsa **Enviar**.
   - Si es un fallo, añade una captura de pantalla: **Win+Mayús+S** y pégala en el correo.
   - Si el correo no se abre, el texto ya está copiado: pégalo con **Ctrl+V** en un correo nuevo. También puedes usar **Copiar texto**.

El mensaje incluye datos técnicos (versión, navegador y totales del panel) para ayudar a encontrar el problema. **No incluye nombres de técnicos ni teléfonos**, y puedes quitar esos datos desmarcando la casilla.

## Privacidad
- La extensión lee lo que ya muestra tu pantalla de supervisión. Solo envía algo a Five9 cuando tú pulsas un botón en la ficha de un técnico, y nunca envía datos a otros sitios.
- Los mensajes de **📝** salen desde tu propio correo y solo cuando tú pulsas **Enviar**.
- Lo único que guarda, y solo en tu ordenador, son tus preferencias, el historial de pausas del día, qué colas tienen buzones de voz del acuerdo, el resumen por día de los acuerdos (sin teléfonos) y la lista de cambios del día hechos desde la ficha. **Los teléfonos no se guardan.**
- Los archivos del informe se guardan donde tú los descargues. El de buzones de voz lleva solo una parte del teléfono, pero lleva nombres de técnicos: trátalos como cualquier informe interno.
