# Prueba en el teléfono y ajustes de la interfaz

23 de diciembre de 2026. Galaxy S23 contra staging, y Pixel 4a virtual contra los emuladores locales.

## En el S23

Exportar funciona y la franja inferior se ve oscura. Aparecieron siete ajustes de interfaz y un fallo.

**Fallo: Reportes › En qué gastaste no cargaba los movimientos.** Staging tenía 3 de los 8 índices de `firestore.indexes.json` y faltaba el de categoría y fecha. Los emuladores locales no exigen índices, por eso no se detectó antes. Se corrige publicando los índices; **producción también los necesita antes de publicar la app.**

## Ajustes, comprobados en el teléfono virtual

| Ajuste | Resultado |
|---|---|
| Barra inferior centrada, con pestañas del mismo ancho | Bien; con letra grande las etiquetas largas reciben más espacio |
| «$ 0» del monto al deslizar sobre el campo | Ya no desaparece |
| Botón «Exportar» con texto; solo icono con letra grande | Bien |
| Flechas de mes con fondo, en Reportes y en el panel de exportar | Bien |
| Detalle de cuenta con una sola acción y la cuenta ya elegida | Bien; se eliminó el formulario antiguo de transferir |
| Política de privacidad como enlace externo | Bien |
| Estado de eliminación solo en la bienvenida | Bien |

Pruebas automáticas: 2447 correctas. Tipos y lint sin errores.

**Sin comprobar:** estos ajustes en el S23, iOS y lector de pantalla.
