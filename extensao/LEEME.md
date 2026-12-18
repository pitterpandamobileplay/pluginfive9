# Vigía Five9: guía para supervisión y coordinación

**Vigía Five9** es una extensión del navegador que añade un panel a la pantalla de supervisión de Five9 (Supervisor de Escritorio Plus). El panel te avisa en tiempo real de:

- técnicos en **Listo con algún canal desconectado**;
- técnicos **disponibles** (en Listo, sin ninguna interacción y con todos sus canales);
- **pausas**: quién entra, cambia o sale de pausa, y cuánto dura cada una;
- técnicos con **habilidades inactivas**.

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
| Números de colores en la barra | Totales: 🔴 sin canal · 🟢 disponibles · 🟡 en pausa · 🟣 habilidades inactivas |
| 🔎 Buscar técnico o habilidad | Escribe parte del nombre de un técnico (ves su estado y todas sus habilidades) o de una cola (ves quién la tiene) |
| Clic en el título de una sección | Abre o cierra la sección |
| Clic en un técnico | Lo marca como visto (solo para ti) |
| Ratón sobre el nombre de un técnico | Muestra sus habilidades activas e inactivas |
| Botones de la sección "En pausa" | Filtran por tipo de pausa |
| 📝 | Enviar un fallo o una sugerencia |
| ✨ / 💤 | Activa o desactiva las animaciones |
| 🔔 / 🔕 | Activa o silencia el sonido de las pausas |
| — / ▢ | Minimiza o restaura el panel |
| ⧉ / ↩ | Abre el panel en una **ventana flotante, siempre encima** de las demás ventanas (Edge y Chrome), o lo devuelve a la página |

- El sonido funciona después del primer clic en la página de Five9 (es una norma del navegador).
- Si recargas Five9 con la ventana flotante abierta, la ventana se cierra. Pulsa **"Reabrir ventana"** en el panel.

## Enviar un fallo o una sugerencia
1. Pulsa **📝** en la barra del panel, o el enlace del pie: "¿Algo falla o tienes una idea?".
2. Elige **🐞 Algo falla** o **💡 Tengo una idea** y escríbelo con tus palabras. Si es un fallo, indica qué hacías, qué esperabas y qué pasó.
3. Pulsa **✉️ Enviar por correo**. Se abre tu correo con el mensaje listo: revísalo y pulsa **Enviar**.
   - Si es un fallo, añade una captura de pantalla: **Win+Mayús+S** y pégala en el correo.
   - Si el correo no se abre, el texto ya está copiado: pégalo con **Ctrl+V** en un correo nuevo. También puedes usar **Copiar texto**.

El mensaje incluye datos técnicos (versión, navegador y totales del panel) para ayudar a encontrar el problema. **No incluye nombres de técnicos**, y puedes quitarlos desmarcando la casilla.

## Privacidad
- La extensión solo lee lo que ya muestra tu pantalla de supervisión. No envía datos a ningún sitio.
- Los mensajes de **📝** salen desde tu propio correo y solo cuando tú pulsas **Enviar**.
- Lo único que guarda, y solo en tu ordenador, son tus preferencias y el historial de pausas del día.
