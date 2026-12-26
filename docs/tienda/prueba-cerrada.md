# Prueba cerrada · Platario

## La norma

Consultada el 24 de diciembre de 2026 en [requisitos de prueba para cuentas personales][norma].

- Se aplica a las cuentas personales de desarrollador creadas después del 13 de noviembre de 2023.
- Hacen falta **al menos 12 personas** inscritas de forma continua durante **los últimos 14 días** cuando se pida el acceso a producción.
- Quien se sale antes de completar 14 días no cuenta. Si vuelve, empieza de cero.
- Las pruebas internas no sustituyen esta prueba.
- Google puede pedir más tiempo si hay pocas personas o casi no usan la app.
- La respuesta suele llegar en 7 días o menos.

**Recomendación:** invitar a 16 o 18 personas para no depender de que las 12 aguanten. Conviene mezclar perfiles: alguien que ya anota sus gastos, alguien que nunca lo ha hecho, dos personas que compartan gastos y teléfonos de varias marcas.

## Antes de invitar

- [ ] Versión subida a la pista cerrada y aprobada. El enlace puede tardar unas horas en funcionar ([configurar pruebas][pruebas]).
- [ ] Lista de correos en Play Console. Cada persona necesita una cuenta de Google y debe usar esa misma en Play Store. No guardar esa lista en el repositorio.
- [ ] Política de privacidad publicada y sin «Pendiente».
- [ ] Correo de comentarios configurado: `easyexpenses.soporte@gmail.com`.

## Mensaje para WhatsApp

Primero se pide permiso y el correo. El enlace va después, cuando la persona ya esté en la lista.

**1. Invitación**

```text
Hola, [nombre]. Hice una app para llevar las cuentas del mes. Se llama Platario y antes de publicarla necesito que la prueben unas 12 personas durante dos semanas.

¿Me ayudas? Tienes que instalarla en un Android, dejarla al menos 14 días y usarla cuando te sirva. Puedes poner datos inventados. No tienes que pagar ni transferir nada, y nunca te voy a pedir claves del banco.

Si te animas, mándame el correo de Google que usas en Play Store. Lo uso solo para darte acceso a la prueba.
```

**2. Cuando ya esté en la lista**

```text
Ya tienes acceso a Platario. Abre este enlace en tu Android: [enlace de participación]

Te paso los pasos abajo. Si algo no se entiende, cuéntamelo tal como te pasó: justo eso es lo que necesito saber. Por favor, no te salgas de la prueba antes del [fecha].
```

## Instalación en 5 pasos

1. Abre el enlace en tu teléfono Android, con el mismo correo de Google que me diste.
2. Toca el botón para participar en la prueba.
3. Toca el enlace a Google Play que aparece en esa página e instala Platario.
4. Ábrela, crea tu cuenta y confirma el correo que te llega. Si no lo ves, mira en «Spam».
5. Crea tu primera cuenta, por ejemplo «Efectivo», y anota un gasto. Puede ser inventado.

Si el enlace dice que la app no está disponible, casi siempre es porque Play Store tiene abierta otra cuenta de Google.

## Observación de 20 minutos

Hacerla con 5 personas, una por una, en su teléfono o por videollamada con pantalla compartida.

**Antes:** la persona ya tiene la app instalada y una sesión iniciada con datos inventados: una cuenta «Efectivo» y otra «Ahorros», un pago del gimnasio que se repite cada mes y ya venció, otro que vence en los próximos días, un presupuesto de mercado y una meta «Viaje». Para la última tarea, deja también registrado un pago marcado como pagado. **Nadie mueve dinero real** ni muestra su app del banco.

**Para empezar (2 min):**

> «Estoy probando la app, no a ti. Si algo no se entiende, el problema es de la app. Ve diciendo en voz alta lo que piensas. No te voy a ayudar enseguida, para ver dónde se complica.»

Pide permiso antes de grabar. Si no quiere, toma notas.

**Tareas (15 min, unos 3 por tarea).** Leer la frase tal cual y quedarse en silencio:

| N.º | Frase | Funciona si… | Fijarse en |
| --- | --- | --- | --- |
| 1 | «Mira qué debes pagar esta semana» | Encuentra el vencido y el que viene | ¿Va a Inicio o a Plan? ¿Distingue vencido de próximo? |
| 2 | «Ya no pagas el gimnasio. Haz que la app lo refleje» | El pago deja de programarse y lo ya pagado sigue ahí | ¿Lo marca como pagado por error? ¿Busca «eliminar»? ¿Entiende qué pasa con el vencido? |
| 3 | «¿Cuánto podrías gastar hoy? Muéstrame cómo lo decides» | Llega a una cifra y explica de dónde sale | ¿Usa el saldo, el presupuesto o el balance del mes? ¿Resta lo que falta por pagar? |
| 4 | «Apartaste $50.000 para un viaje. Regístralo» | El aporte aparece en la meta «Viaje» | ¿Crea un gasto o una transferencia? ¿Entiende si el dinero cambia de cuenta? |
| 5 | «Cuéntame qué hiciste con tu último pago desde que llegó» | Encuentra el pago y cuenta qué pasó con él | ¿Entiende las palabras de la app? ¿Sabe si ya cuenta como gasto? |

Si pasan dos minutos sin avanzar, preguntar «¿qué esperabas encontrar aquí?» y anotarlo como **necesitó ayuda**.

**Para cerrar (3 min):**

1. ¿Qué fue lo más confuso?
2. ¿La usarías el mes que viene? ¿Para qué?
3. ¿Qué te falta para dejar lo que usas hoy?

### Qué anotar

Una fila por persona y tarea. Usar «P1», «P2»…, nunca nombres, correos ni montos reales.

| Persona | Tarea | Lo logró (sí / con ayuda / no) | Primer toque | Dónde dudó | Frase textual | Tiempo |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | 1 | | | | | |

Si dos o más personas se atascan en el mismo sitio, corregirlo durante la prueba. Una mejora hecha a partir de lo observado es la mejor respuesta para Google.

## Durante los 14 días

| Día | Qué hacer |
| --- | --- |
| 1 | Anotar la fecha en que se inscribió la persona número 12. Desde ahí corren los 14 días. |
| 2 a 4 | Las cinco observaciones. |
| 5 | Mensaje corto: «¿Qué has anotado hasta ahora? ¿Algo te frenó?» |
| 7 | Subir una versión con lo más repetido. |
| 10 | Pedir que prueben lo que aún no hayan usado: un presupuesto, un reporte, exportar a Excel. |
| 14 | Confirmar en Play Console que siguen inscritas 12 o más. No pedir el acceso antes. |

Los comentarios que dejan en Play son privados y no cuentan para la calificación pública ([configurar pruebas][pruebas]).

## Preguntas para pedir el acceso a producción

Play Console → Panel → «Solicitar acceso a producción». La ayuda de Google describe los temas, no el texto exacto ([norma][norma]); ajustar al ver el formulario.

**Dónde guardar las respuestas:** una hoja privada llamada «Platario · prueba cerrada», fuera del repositorio, porque el repositorio es público. Una pestaña para la tabla de observación, otra para los comentarios y otra con estas preguntas.

| Tema | Pregunta | De dónde sale la respuesta |
| --- | --- | --- |
| La prueba | ¿Fue fácil o difícil conseguir participantes? | Invitaciones enviadas y aceptadas |
| La prueba | ¿Usaron todas las funciones? | Observación y mensaje del día 10 |
| La prueba | ¿La usaron como lo haría cualquier persona? ¿En qué fue distinto? | Mensajes de los días 5 y 10. Decir si usaron datos inventados |
| La prueba | ¿Qué comentaron y cómo recogiste los comentarios? | Pestaña de comentarios: correo, Play, WhatsApp y observaciones |
| La app | ¿Para quién es? | Mayores de 18 años en Colombia que quieren llevar las cuentas del mes, a solas o con otras personas |
| La app | ¿Qué aporta? | [Descripción de la ficha](ficha.md) |
| La app | ¿Cuántas instalaciones esperas el primer año? | **Decide el responsable.** Es un rango; no inflarlo |
| Preparación | ¿Qué cambiaste a partir de la prueba? | Lista de correcciones con la fecha de cada versión |
| Preparación | ¿Cómo decidiste que está lista? | Las cinco tareas salen sin ayuda y no quedan fallos que impidan registrar o consultar |

Responder con lo que pasó de verdad, también lo que salió mal. No escribir respuestas antes de tener los datos.

[norma]: https://support.google.com/googleplay/android-developer/answer/14151465?hl=es
[pruebas]: https://support.google.com/googleplay/android-developer/answer/9845334?hl=es
