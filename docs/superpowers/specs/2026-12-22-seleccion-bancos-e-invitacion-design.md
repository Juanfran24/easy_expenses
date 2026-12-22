# Selección de bancos e invitación a la detección · Diseño

Aprobado por el responsable el 22 de diciembre de 2026. Amplía el [diseño de detección](2026-12-19-deteccion-alertas-bancarias-design.md).

## Para qué

Que la detección por notificaciones sirva a quien no usa Nu ni Nequi, y que la persona descubra la función en el uso normal de la app, no solo en Configuración.

## Bancos

Lista cerrada: los 10 bancos y billeteras mejor situados en Finanzas de Google Play Colombia ([Similarweb, 20 de diciembre de 2026](https://www.similarweb.com/top-apps/google/colombia/finance/top-free/)). Es la posición en la tienda, no el número de usuarios activos.

| Nombre visible | Paquete | Estado |
|---|---|---|
| Nequi | `com.nequi.MobileApp` | Verificado |
| Nu | `com.nu.production` | Verificado |
| Bancolombia | `co.com.bancolombia.personas.superapp` | En pruebas |
| Davivienda | `com.davivienda.daviviendaapp` | En pruebas |
| DaviPlata | `com.davivienda.daviplataapp` | En pruebas |
| dale! | `com.avalsolucionesdigitalessa.dale_app_embedded` | En pruebas |
| BBVA | `co.com.bbva.mb` | En pruebas |
| Banco de Bogotá | `com.bancodebogota.bancamovil` | En pruebas |
| Lulo bank | `co.com.lulobank.production` | En pruebas |
| Banco W | `com.bancow.personasmovil.android` | En pruebas |

«En pruebas» se retira cuando se confirma con avisos reales.

## Comportamiento

- Solo se muestran los bancos instalados. El manifiesto declara esos 10 paquetes en `<queries>`; no se pide `QUERY_ALL_PACKAGES`.
- La divulgación incluye la lista: los verificados instalados vienen marcados y los demás no. Sin ninguno marcado no se puede activar. Sin ninguno instalado, se explica y no se puede activar.
- Con el canal activo, cada banco instalado tiene su interruptor. Apagar el último equivale a apagar el canal, con la misma confirmación.
- El lado nativo solo lee avisos de bancos de la lista **y** elegidos. Al activar un banco no se leen sus avisos anteriores.
- Un banco instalado después aparece apagado.

## Consentimiento

El texto de notificaciones pasa a nombrar «las apps bancarias que elijas». Es una versión nueva, `v2`: una aceptación `v1` deja de valer para notificaciones. SMS sigue en `v1`. `recordPrivacyConsent` acepta `v1` y `v2` para notificaciones y se despliega antes que la app. Añadir bancos en el futuro no exige otra versión, porque cada uno empieza apagado.

La elección de bancos se guarda solo en el teléfono. Nunca se envía ni se registra.

## Frases

Se admiten formas nominales habituales (compra, retiro, pago, transferencia enviada o recibida, consignación) y un título sin monto delante del cuerpo. Se mantienen todas las exclusiones: publicidad, rechazos, reversos, claves, solicitudes, moneda extranjera y varios montos. Son textos supuestos, no copiados de avisos reales de esos bancos.

## Invitación

Tarjeta en Movimientos con «Activar» y «Ahora no». Aparece solo en Android, en el espacio Personal en COP, con todos los canales apagados y al menos un banco de la lista instalado. «Activar» abre directamente la divulgación. «Ahora no» la oculta para esa cuenta en ese teléfono; la opción sigue en Configuración.

## Alternativas descartadas

- **Elegir cualquier app instalada:** exigiría ver todas las apps y podría leer un chat.
- **Activar los 10 sin preguntar:** leería más de lo que la persona espera.

## Fuera de alcance

Recordar cuenta y categoría por comercio, «Mi banco no se detecta», ocultar valores y registro sin conexión.
