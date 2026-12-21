# Vigía Five9: guía para supervisión y coordinación

**Vigía Five9** es una extensión del navegador que añade un panel a la pantalla de supervisión de Five9 (Supervisor de Escritorio Plus). El panel te avisa en tiempo real de:

- técnicos en **Listo con algún canal desconectado**;
- técnicos **disponibles** (en Listo, sin ninguna interacción y con todos sus canales);
- **pausas**: quién entra, cambia o sale de pausa, y cuánto dura cada una;
- técnicos con **habilidades inactivas**;
- si tu paquete trae **acuerdos**: las **llamadas entrantes** y los **buzones de voz** del día de ese cliente, con aviso antes de que pasen 10 minutos sin devolver la llamada.

**Solo avisa: no cambia nada en Five9.** Funciona con tu propio usuario de Five9 y no pide ni guarda contraseñas.

Es una **primera versión de prueba**. Si algo falla o se te ocurre una mejora, usa el botón **📝** del panel (ver al final).

## Instalación (Edge o Chrome)
1. Descomprime el archivo `.zip` en una carpeta que no vayas a borrar, por ejemplo `Documentos\Vigia-Five9`. **No borres ni muevas esa carpeta después:** el navegador carga la extensión desde ahí.
2. Abre `edge://extensions` en Edge o `chrome://extensions` en Chrome.
3. Activa el **Modo de desarrollador**: en Edge, en el menú de la izquierda; en Chrome, arriba a la derecha.
4. Pulsa **Cargar descomprimida** y elige la carpeta `vigia-five9-…` que descomprimiste, la que contiene `manifest.json`.
5. Abre o recarga la pantalla de supervisión de Five9. El panel aparece abajo a la derecha en unos segundos.

Si el navegador muestra un aviso sobre extensiones en modo de desarrollador, ciérralo: es normal en extensiones internas.

**Actualizar a una versión nueva:** reemplaza los archivos de la carpeta por los del nuevo `.zip`, pulsa **↻ (Recargar)** en la extensión, en `edge://extensions`, y recarga Five9.

## Uso rápido
| Elemento | Para qué sirve |
|---|---|
| Números de colores en la barra | Totales: 🔵 buzones de voz pendientes del acuerdo (solo si hay alguno) · 🔴 sin canal · 🟢 disponibles · 🟡 en pausa · 🟣 habilidades inactivas |
| 🔎 Buscar técnico o habilidad | Escribe parte del nombre de un técnico (ves su estado y todas sus habilidades) o de una cola (ves quién la tiene) |
| Clic en el título de una sección | Abre o cierra la sección |
| Clic en un técnico | Lo marca como visto (solo para ti) |
| Ratón sobre el nombre de un técnico | Muestra sus habilidades activas e inactivas |
| Botones de la sección "En pausa" | Filtran por tipo de pausa |
| 📝 | Enviar un fallo o una sugerencia |
| ✨ / 💤 | Activa o desactiva las animaciones |
| 🔔 / 🔕 | Activa o silencia el sonido de las pausas y de los buzones de voz |
| — / ▢ | Minimiza o restaura el panel |
| ⧉ / ↩ | Abre el panel en una **ventana flotante, siempre encima** de las demás ventanas (Edge y Chrome), o lo devuelve a la página |

- El sonido funciona después del primer clic en la página de Five9 (es una norma del navegador).
- Si recargas Five9 con la ventana flotante abierta, la ventana se cierra. Pulsa **"Reabrir ventana"** en el panel.

## Acuerdos: llamadas y buzones de voz
Si tu paquete trae acuerdos, arriba del todo aparece la sección **"Acuerdo …: llamadas y buzones de voz"**.

**📞 Llamadas.** Suma las campañas de entrada del acuerdo: **recibidas** ("Total de llamadas" en Five9), **gestionadas** y **abandonadas**. Pasa el ratón por encima para ver más detalle. Sirve para cruzar las llamadas recibidas con los tickets generados.
- El periodo es el de tu filtro de Five9. Para ver **el día completo**, en Five9 elige **Filtros → Intervalo de tiempo → «Día»**. Mientras no esté en «Día», el panel te lo recuerda.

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

**Ten en cuenta:**
- Los buzones que llegaron y se procesaron antes de abrir el panel pueden no aparecer. En ese caso, la línea dice "ninguno desde las HH:MM".
- "Devueltos a tiempo" solo cuenta los que el panel vio pendientes y después procesados.
- El Vigía solo lee los buzones de voz: **no los acepta, mueve ni borra**.
- **Para verlo sin esperar un buzón real:** pulsa F12 en Five9, pestaña Consola, y escribe `__vigiaFive9.demo('buzon')`. Aparece un buzón de prueba (600 000 000) que se pone en rojo en unos 20 segundos y desaparece a los 2 minutos.

## Enviar un fallo o una sugerencia
1. Pulsa **📝** en la barra del panel, o el enlace del pie: "¿Algo falla o tienes una idea?".
2. Elige **🐞 Algo falla** o **💡 Tengo una idea** y escríbelo con tus palabras. Si es un fallo, indica qué hacías, qué esperabas y qué pasó.
3. Pulsa **✉️ Enviar por correo**. Se abre tu correo con el mensaje listo: revísalo y pulsa **Enviar**.
   - Si es un fallo, añade una captura de pantalla: **Win+Mayús+S** y pégala en el correo.
   - Si el correo no se abre, el texto ya está copiado: pégalo con **Ctrl+V** en un correo nuevo. También puedes usar **Copiar texto**.

El mensaje incluye datos técnicos (versión, navegador y totales del panel) para ayudar a encontrar el problema. **No incluye nombres de técnicos ni teléfonos**, y puedes quitar esos datos desmarcando la casilla.

## Privacidad
- La extensión solo lee lo que ya muestra tu pantalla de supervisión. No envía datos a ningún sitio.
- Los mensajes de **📝** salen desde tu propio correo y solo cuando tú pulsas **Enviar**.
- Lo único que guarda, y solo en tu ordenador, son tus preferencias, el historial de pausas del día y qué colas tuvieron buzones de voz del acuerdo hoy. **Los teléfonos no se guardan.**
