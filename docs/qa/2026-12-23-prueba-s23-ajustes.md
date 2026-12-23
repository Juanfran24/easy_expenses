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

## Segunda ronda en el S23

Con los índices publicados en staging, Reportes › En qué gastaste ya abre los movimientos. El resto de los ajustes se aprobó, con tres correcciones comprobadas después en el teléfono virtual:

| Corrección | Resultado |
|---|---|
| «Exportar» también al llegar desde Reportes, Inicio o un presupuesto, empezando en el mes que se veía | Bien desde Reportes |
| El «$ 0» de los formularios se selecciona al tocarlo, como en crear cuenta; deslizar o borrar no lo pierde | Bien en gasto y en presupuesto |
| Botones secundarios de ancho completo bajo el principal | Bien en Unirme a un Hogar, Crear Hogar y Uso de tus datos |

La misma corrección de botones se aplicó, sin verla en pantalla, a Miembros del Hogar, salir o transferir el Hogar, Administrar meta y la recuperación de la autorización de datos.

Después se aprobó y comprobó allí también: el título es «Historial», igual que la pestaña, incluso al llegar desde Reportes, porque «Exportar» incluye todos los movimientos; el mes se lee «Dic. 2026».

Pruebas automáticas: 2450 correctas (dos archivos se repitieron solos: con el emulador abierto habían agotado el tiempo de espera). Tipos y lint sin errores.

**Sin comprobar:** la segunda ronda en el S23, iOS y lector de pantalla.

## «Espacio» en lugar de «Hogar»

La segunda ronda en el S23 quedó aprobada. Después, los textos pasaron de «Hogar» a «espacio», porque sirve para una casa, un viaje o un negocio. Comprobado en el emulador: Espacios, Crear espacio y Unirme a un espacio.

El nombre interno (`household`), los datos y los permisos no cambian. La página web de eliminación de cuenta y el nombre por defecto «Miembro del espacio» cambian en el código, pero **falta publicarlos en staging**. Las pruebas de Functions no se repitieron.
