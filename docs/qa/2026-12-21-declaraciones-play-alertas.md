# Declaraciones de Google Play para las alertas bancarias

**Estado: borrador. No se ha enviado nada a Play Console.** Preparado el 21 de diciembre de 2026 a partir del código de `feat/alertas-bancarias-captura`. Qué lee y conserva la app está en [privacidad y tiendas](2026-12-05-privacidad-y-tiendas.md#detección-de-alertas-bancarias-android).

Las reglas citadas son paráfrasis de páginas oficiales consultadas ese día. Volver a leerlas antes de enviar.

## Resumen

| Tema | Primera publicación (solo notificaciones) | Actualización con SMS |
| --- | --- | --- |
| Declaración de permisos | No se encontró una para el acceso a notificaciones. **Sin confirmar en Play Console.** | Obligatoria, con aprobación de Google. |
| Data Safety | Obligatoria | Revisarla de nuevo |
| Divulgación destacada y consentimiento | Se aplica; hay puntos por resolver | Igual |
| Política de privacidad | Debe describir la detección | Añadir el párrafo de SMS |
| Funciones financieras | Obligatoria | Sin cambios previstos |

## 1. Acceso a notificaciones

**Consultado:** ni la política de [permisos y API con información sensible][permisos], ni la guía para [declarar permisos][declarar], ni la página de [datos del usuario][datos] mencionan el acceso a notificaciones o `NotificationListenerService`. Una búsqueda en la ayuda de Google Play tampoco encontró un formulario propio.

**No significa que no exista.** Play Console puede pedir declaraciones según el artefacto. Falta:

- [ ] Subir el AAB sin SMS a una pista de prueba, con autorización, y mirar **Contenido de la aplicación** y los avisos de la versión.
- [ ] Si aparece un formulario, completarlo antes de avanzar a otra pista.

Aunque no haya formulario, se aplican las reglas generales: usar los datos solo para lo que la persona aceptó, pedir lo mínimo y no venderlos.

**Límite importante:** la política prohíbe obtener por otra vía los datos que protegen los permisos de SMS ([permisos][permisos]). El código solo acepta notificaciones de 10 apps bancarias, y solo de las que la persona elige. **No añadir a esa lista apps de mensajes o SMS** para evitar la declaración.

Desde Android 15, el sistema oculta a apps como esta el contenido de las notificaciones en las que detecta un código de un solo uso ([Android 15][android15]). No sustituye los filtros de la app.

## 2. Declaración del permiso de SMS

**Preparada, no enviada.** Solo se presenta con la actualización que incluya SMS. Hasta entonces, ningún artefacto subido a Play debe contener `RECEIVE_SMS`: la guía incluye también las pistas internas entre las que activan la declaración, y sin resolverla no se pueden publicar cambios ([declarar][declarar]).

### Qué exige Google

- `RECEIVE_SMS` se reserva a la app predeterminada de SMS o asistente, salvo excepciones. Una es la **gestión de dinero mediante SMS**, con el ejemplo de apps que controlan un presupuesto. Está sujeta a revisión ([SMS][sms]).
- La excepción es temporal y pide dos condiciones: que el permiso sirva a la **función principal** y que **no haya otra forma** de ofrecerla. Google llama función principal a aquella sin la cual la app no serviría, y pide destacarla en la descripción de la tienda ([SMS][sms]).
- No se puede extraer ni compartir el historial de SMS personales o no financieros ([SMS][sms]).
- El formulario pide la función principal, instrucciones de revisión, un vídeo y, si hace falta iniciar sesión, un acceso de prueba. La revisión puede tardar varias semanas ([declarar][declarar]).

### Riesgo de rechazo

El responsable debe valorarlo antes de invertir en este canal:

1. El SMS es un canal **opcional**, y la app funciona sin él. Es difícil presentarlo como función principal.
2. El registro manual y las notificaciones pueden considerarse **alternativas**. El argumento sería que algunos bancos solo avisan por SMS o que hay personas sin la app del banco. Falta reunir evidencia.

### Borrador de respuestas

| Campo | Respuesta propuesta |
| --- | --- |
| Permiso | Solo `RECEIVE_SMS`. No se pide `READ_SMS` ni `SEND_SMS`. |
| Caso de uso | Gestión de dinero mediante SMS. |
| Función principal | «Easy Expenses ayuda a llevar el control de gastos e ingresos. Con permiso de la persona, detecta en los SMS nuevos las alertas de movimientos bancarios y propone un registro que ella revisa y confirma.» |
| Por qué hace falta | «Parte de las alertas llega solo por SMS y con la app cerrada. `RECEIVE_SMS` permite analizarlas al llegar, sin acceder a los mensajes anteriores.» *(Confirmar con evidencia.)* |
| Tratamiento | «Android entrega a la app todos los SMS nuevos. El texto se analiza en el teléfono y se descarta; no se envía ni se guarda. Si se reconoce un movimiento, queda un borrador cifrado en el teléfono, que caduca a las 72 horas y se borra al abrir la app. Solo se guarda en la cuenta lo que la persona confirma.» |
| Control | «El canal está apagado por defecto. Se activa después de una explicación y se apaga desde la app o los ajustes de Android.» |

**Instrucciones para la revisión:** iniciar sesión con la cuenta de prueba → Configuración → Detección de movimientos → «SMS del banco» → leer la explicación → Activar → conceder el permiso → cerrar la app → enviar al teléfono el SMS de ejemplo → tocar el aviso → revisar y guardar.

**Falta preparar:** cuenta sintética (credenciales solo en Play Console, nunca en el repositorio), SMS de ejemplo inventado que el extractor reconozca, descripción de la tienda que presente la función y vídeo con datos ficticios. El vídeo debe mostrar la divulgación, el permiso, un SMS bancario, uno personal que se descarta y cómo se apaga.

## 3. Divulgación destacada y consentimiento

Se aplica cuando el uso de datos puede no esperarse, por ejemplo en segundo plano ([datos][datos]). Comparación con la pantalla actual:

| Requisito | App | Estado |
| --- | --- | --- |
| Dentro de la app y separada de otros avisos | Hoja propia por canal | Cumple a nuestro juicio |
| Acción afirmativa; salir no equivale a aceptar | Botón «Activar»; «Ahora no» o cerrar no activan | Cumple a nuestro juicio |
| Sin acceso a los datos antes de aceptar | El canal nativo empieza apagado | Cumple a nuestro juicio |
| Describir los datos y su uso | Explica la lectura, el segundo plano y el tratamiento local; los datos que se guardan cifrados, incluidos los últimos dígitos de la cuenta; las 72 horas y el borrado al abrir la app. En notificaciones, que solo lee las apps bancarias elegidas, con la lista delante. En SMS, que Android entrega todos los mensajes nuevos | Cumple a nuestro juicio |
| Mostrarse en el uso normal, sin obligar a entrar en un menú o en ajustes | Una tarjeta en **Movimientos** invita a activarla y abre directamente la divulgación. Se puede descartar con «Ahora no» y sigue en **Configuración**. Nada se lee antes de aceptar | Cumple a nuestro juicio |
| Inmediatamente antes de pedir el permiso | Se cumple al activar. Si después falta el permiso, «Abrir Ajustes» lleva a Android **sin repetir la divulgación** | **Riesgo.** Valorar repetirla |

Comparado con el texto de la app en `8900d90`. Repetir la comparación si cambia.

## 4. Data Safety

Google llama «recopilar» a enviar datos fuera del dispositivo. Lo que solo se trata en el teléfono no se declara ([Data Safety][safety]). El formulario es obligatorio salvo para apps que solo estén en pruebas internas.

Respuestas propuestas para lo que añade la detección:

| Dato | Respuesta propuesta | Motivo |
| --- | --- | --- |
| SMS o MMS | No recopilado | El texto no sale del teléfono |
| Contenido de notificaciones | No recopilado | Igual. La lista de tipos no incluye uno llamado «notificaciones» |
| Borradores y hashes locales | No recopilado | No salen del teléfono |
| Movimiento **confirmado** | Recopilado: información financiera, «Historial de compras» u «Otra información financiera» | Se guarda en Firestore, igual que un registro manual. Finalidad: funcionalidad de la app |
| Comprobante de consentimiento | Recopilado, ligado al ID de usuario | Contiene canal, versión y fecha |

Para toda la app, según el [inventario general](2026-12-05-privacidad-y-tiendas.md#preparación-de-formularios):

- **Compartir:** la transferencia a un proveedor que trata los datos por cuenta del desarrollador no cuenta como compartir ([Data Safety][safety]). Confirmar que Firebase encaja y revisar aparte los datos visibles en un Hogar.
- **Cifrado en tránsito:** responder «Sí» solo tras confirmarlo para **todos** los SDK del binario firmado.
- **Eliminación:** sí, desde la app y la web, cuando la página pública esté disponible.

**Sin confirmar:**

- Si Google considera «SMS o MMS» un importe o comercio extraído de un SMS que la persona confirma y sincroniza. La página no trata este caso.
- Qué tipo de dato corresponde al comprobante de consentimiento.
- Si los movimientos se declaran obligatorios u opcionales. La detección es opcional, pero registrar movimientos es la función principal.

## 5. Funciones financieras

La [declaración][financieras] es obligatoria para todas las apps publicadas, también en pruebas cerradas o abiertas. La detección no presta, transfiere, custodia ni asesora. La lista de la página no incluye control de gastos o presupuestos; sí tiene «Otro» y «no ofrece funciones financieras». **El responsable debe elegir** al ver el formulario; «Otro», con una descripción del registro de gastos, parece lo más transparente.

## 6. Antes de enviar

**Responsable:**

- [ ] Decidir los dos puntos abiertos de la divulgación (sección 3).
- [ ] Comprobar en Play Console si el acceso a notificaciones pide una declaración.
- [ ] Publicar la política de privacidad revisada y enlazarla en Play y en la app.
- [ ] Autorizar el despliegue de `recordPrivacyConsent` antes de publicar la app.
- [ ] Confirmar en el AAB final que no aparece `RECEIVE_SMS` ([comprobación](../ENTORNOS.md#cambiar-el-canal-sms)).
- [ ] Decidir si se solicita la excepción de SMS, conocido el riesgo.

**Abogado:**

- [ ] Revisar la divulgación, la política y la prueba del consentimiento, incluidos los datos de terceros.

## Fuentes

Consultadas el 21 de diciembre de 2026, en inglés:

- [Uso de los permisos de SMS y registro de llamadas][sms]. La página anuncia cambios para el 27 de enero de 2027 sobre `READ_CALL_LOG`, que la app no usa.
- [Declarar permisos][declarar]
- [Permisos y API que acceden a información sensible][permisos]
- [Datos del usuario][datos]
- [Data Safety][safety]
- [Declaración de funciones financieras][financieras]
- [Android 15: cambios para todas las apps][android15]

[sms]: https://support.google.com/googleplay/android-developer/answer/10208820?hl=en
[declarar]: https://support.google.com/googleplay/android-developer/answer/9214102?hl=en
[permisos]: https://support.google.com/googleplay/android-developer/answer/16558241?hl=en
[datos]: https://support.google.com/googleplay/android-developer/answer/10144311?hl=en
[safety]: https://support.google.com/googleplay/android-developer/answer/10787469?hl=en
[financieras]: https://support.google.com/googleplay/android-developer/answer/13849271?hl=en
[android15]: https://developer.android.com/about/versions/15/behavior-changes-all
