# QA de la selección de bancos y la invitación (22 de diciembre de 2026)

[Diseño](../superpowers/specs/2026-12-22-seleccion-bancos-e-invitacion-design.md) · [Plan](../superpowers/plans/2026-12-22-seleccion-bancos-e-invitacion.md) · [QA anterior](2026-12-22-alertas-bancarias-avd.md)

## Entorno

- Pixel 4a virtual, API 35, abierto con `-read-only` para no alterar la instalación guardada. Build release con canal SMS y origen de QA.
- Auth, Firestore y Functions en emuladores locales, proyecto `demo-easy-expenses-qa`. Sin contacto con staging ni producción.
- Los bancos son cuatro apps vacías con los identificadores de Nu, Nequi, Bancolombia y DaviPlata. Sirven para la lista. Los avisos son textos inventados enviados desde la consola, así que **no prueban el filtro por banco con la app real**; eso lo cubren las pruebas JUnit.

## Resultados

| Caso | Resultado |
| --- | --- |
| Sin bancos compatibles instalados | Sin invitación |
| Con bancos instalados y detección apagada | Aparece la invitación |
| «Activar» en la invitación | Abre directamente la divulgación |
| Lista de bancos | Solo los instalados; Nequi y Nu marcados, los demás «En pruebas» y apagados; interruptores de 48 dp |
| Aceptar y conceder el acceso | Crea `bankAlertsPush-v2`; al volver de Ajustes, «Activada» con los bancos elegidos |
| Servidor sin responder | No se activa nada |
| Compra, retiro y pie de Bancolombia con dos teléfonos | Crean su borrador |
| Código, rechazo, publicidad y pago no completado | No crean borrador |
| Apagar bancos uno a uno | Los demás siguen igual |
| Apagar el último | Pide confirmación; cancelar lo deja encendido y confirmar apaga la detección |
| «Ahora no» y reinicio | La invitación no vuelve |

## Hallazgos

1. **La invitación tapaba la lista.** Al buscar cubría todos los resultados y, con letra al 200 %, sus botones quedaban fuera de la pantalla. Se movió dentro de la lista y se oculta al buscar o filtrar.
2. **Android oculta avisos con números que parecen códigos.** Los textos con «Referencia 123456» o «Comprobante 123456» quedaron con `mSensitiveContent=true` y no llegaron a la app; los demás, sí. Es una protección desde Android 15 y no se intenta evitar.

## Detector en Hermes

Los textos de las pruebas se repitieron en el motor JavaScript de Android para compararlos con Node, porque las expresiones usan funciones que podrían variar entre motores. Resultado en `8900d90`: 651 casos, 0 diferencias. En la versión final, `a237412`: 684 casos, 0 diferencias.

## Segunda pasada (`a237412`, con los arreglos finales)

| Caso | Resultado |
| --- | --- |
| Invitación en Movimientos | Dentro de la lista, después de los filtros |
| Tocar el buscador | Se oculta. Al cerrar el teclado con «Atrás» sigue oculta; vuelve al salir de la pantalla y entrar |
| Letra al 200 % | Se llega a los botones desplazando la lista; «Ahora no» responde |
| Activar desde Configuración y conceder el acceso | «Activada» |
| Añadir DaviPlata en la divulgación | Queda encendido después de activar |

La detección con avisos se probó en `8900d90` y no se repitió con avisos en la versión final; el cambio posterior del detector lo cubren las pruebas y la comparación en Hermes.

## Teléfono físico (Android, `alertsqa` contra staging)

Se actualizó la app de pruebas sobre la versión anterior, después de desplegar `recordPrivacyConsent` en staging.

| Caso | Resultado |
| --- | --- |
| Paso de la autorización `v1` a la `v2` | Las notificaciones de apps bancarias quedan apagadas hasta aceptar de nuevo |
| Canal SMS, cuya autorización no cambió | Sigue encendido |
| Invitación con el canal SMS encendido | No aparece: solo sale con toda la detección apagada |
| Invitación después de apagar los SMS | Aparece |

## Sin probar

- Avisos reales con esta versión. La anterior detectó transferencias reales entre Nu y Nequi, pero todavía no filtraba por banco elegido. El filtro nuevo lo cubren las pruebas JUnit.
- Avisos reales de los ocho bancos «En pruebas».

No se harán más transferencias solo para probar: se comprobará con el uso normal y con la prueba cerrada.

## Pruebas automáticas en `a237412`

| Grupo | Resultado |
| --- | --- |
| Jest | 204 suites, 2.403 pruebas |
| Tipos y lint | Sin errores |
| Módulo Android (JUnit) | 69 |
| Reglas de Firestore | 216 |
| Functions del hogar | 29 |
| Functions de privacidad y borrado de cuenta | 33 |
| Web | 6 |

En la primera tanda fallaron 4 pruebas del hogar porque el emulador no llegó a cargar las Functions («Timeout after 10000»). Con `FUNCTIONS_DISCOVERY_TIMEOUT=60` y el grupo por separado pasaron las 29.
