# Ficha de Google Play · Platario

Textos para copiar en Play Console, en español de Latinoamérica (`es-419`). Normas consultadas el 24 de diciembre de 2026. Nada de esto está publicado.

## Título

Máximo 30 caracteres ([límites][ficha]).

| Opción | Texto | Caracteres |
| --- | --- | --- |
| **A (recomendada)** | Platario: gastos y presupuesto | 30 |
| B | Platario: tu dinero al día | 26 |

Recomiendo la A. Nadie busca todavía «Platario», y «gastos» y «presupuesto» dicen para qué sirve a quien la ve por primera vez. La B suena más cercana, pero no aclara si es un banco, una billetera o una app para anotar.

## Descripción corta

Máximo 80 caracteres ([límites][ficha]).

| Opción | Texto | Caracteres |
| --- | --- | --- |
| **A (recomendada)** | Mira cuánto tienes, en qué se va tu dinero y qué pagos vienen. | 62 |
| B | Anota gastos, programa pagos y mira cuánto te queda del presupuesto. | 68 |

Recomiendo la A: responde tres preguntas que la persona ya se hace. La B enumera funciones y repite palabras del título.

## Descripción completa

Máximo 4.000 caracteres ([límites][ficha]).

```text
¿Cuánto tienes hoy, contando el efectivo y lo que hay en cada cuenta? ¿Y cuánto de eso ya está comprometido con el arriendo, el internet o el gimnasio?

Platario te ayuda a responderlo. Anotas lo que entra y lo que sale, programas los pagos que vienen y ves en un solo lugar cómo va tu mes.

Todas tus cuentas juntas
Crea una para el efectivo, otra para el banco, otra para tus ahorros o tu billetera digital. Cada movimiento actualiza el saldo que llevas en Platario. Si pasas dinero de una cuenta tuya a otra, no cuenta como gasto.

Los pagos, antes de que venzan
Programa lo que pagas cada semana, cada mes o cada año. Verás qué está vencido y qué viene, y puedes pedir un recordatorio el mismo día o unos días antes. Cuando pagues, márcalo y el gasto queda registrado.

Un límite para cada cosa
Pon un presupuesto mensual para el mercado, el transporte o lo que quieras cuidar. Platario te muestra cuánto te queda o por cuánto te pasaste.

Metas con avance
Ponle nombre y monto a lo que quieres lograr, como un viaje o un fondo para imprevistos, y registra cada aporte.

En qué se fue
Los reportes muestran tus gastos por categoría, qué parte se repite y cómo cambian tus ingresos y gastos en seis meses. Si prefieres hacer tus propias cuentas, exporta los movimientos a Excel.

Cuentas con otras personas
Crea un espacio para los gastos con tu pareja, tu familia o tus compañeros de apartamento. Tú decides quién solo mira y quién también registra. Tu espacio Personal sigue siendo solo tuyo.

Menos cosas para anotar
Si quieres, Platario puede leer las notificaciones de las apps bancarias que elijas y proponerte el movimiento. Nada se registra hasta que lo confirmas. La lectura se hace en tu teléfono, está apagada desde el principio y la puedes apagar cuando quieras. Funciona con un grupo pequeño de apps de Colombia; las que dicen «En pruebas» pueden fallar.

Lo que conviene saber
- Platario no es un banco: no guarda, presta ni mueve dinero.
- No se conecta a tus cuentas bancarias ni te pide sus claves.
- No está afiliada a ningún banco.
- Necesitas una cuenta y conexión a internet para guardar cambios.
- Cada espacio usa una sola moneda. El Personal usa pesos colombianos; en los demás puedes elegir pesos colombianos, dólares o euros.
- Es para mayores de 18 años.
- Puedes ocultar los montos cuando abras la app frente a otras personas.
- Puedes eliminar tu cuenta desde la app o desde la web.

¿Algo no funciona o no se entiende? Escríbenos a easyexpenses.soporte@gmail.com.
```

Sin emojis, sin palabras en mayúsculas para dar énfasis, sin precios ni comparaciones con otras apps, como pide la norma de [metadatos][metadatos].

## Novedades de la primera versión

Máximo 500 caracteres por idioma ([novedades][novedades]).

```text
Esta es la primera versión de Platario. Puedes registrar ingresos, gastos y transferencias entre tus cuentas, programar pagos con recordatorio, poner presupuestos, seguir metas y ver en qué se fue tu dinero. También puedes compartir un espacio con otras personas y exportar tus movimientos a Excel.
```

## Categoría, etiquetas y contacto

| Campo | Valor |
| --- | --- |
| Tipo | Aplicación |
| Categoría | Finanzas |
| Etiquetas | Hasta 5, y solo las que ofrece Play Console ([categorías][categorias]). Buscar las equivalentes a control de gastos, presupuesto y finanzas personales. **Decidir al ver la lista.** No usar banca, préstamos ni inversión. |
| Correo | `easyexpenses.soporte@gmail.com` (obligatorio y público) |
| Sitio web | Opcional. Dejarlo vacío hasta que haya una página pública en `platario.app`. |
| Teléfono | Opcional. No ponerlo. |
| Política de privacidad | `https://<sitio de producción>/privacidad` |

El correo todavía lleva el nombre anterior. Funciona, pero en una app llamada Platario puede generar dudas. **Decidir** si se crea uno nuevo antes de publicar: también está en la política, los términos, `config.json` y los correos de cuenta.

## Por qué no nombramos bancos

Google no prohíbe mencionarlos. Sí prohíbe sugerir una relación con otra empresa que no existe ([suplantación][suplantacion]) y usar marcas ajenas de forma que confundan ([marcas][marcas]). Además, 8 de las 10 apps compatibles siguen «En pruebas», y nombrarlas sería prometer algo que aún no se ha comprobado con avisos reales. La lista se ve dentro de la app, antes de activar la función.

Tampoco deben aparecer nombres ni logos de bancos en las capturas.

## Capturas

Google acepta entre 2 y 8 por tipo de dispositivo, en PNG o JPEG de hasta 8 MB. Para que pueda recomendar la app pide al menos 4 de 1080 × 1920 en vertical. El texto añadido no debería ocupar más del 20 % de la imagen ([gráficos][graficos]). Las seis están hechas en `docs/tienda/graficos/captura-N.png` (24 de diciembre de 2026, con la app en el emulador); si cambia una pantalla, se rehacen con la plantilla de esa carpeta.

| N.º | Texto | Pantalla real | Qué debe verse |
| --- | --- | --- | --- |
| 1 | Todo lo que tienes, en un solo lugar | **Inicio** | «Saldo en cuentas» y «Balance del mes» |
| 2 | Lo que viene y lo que ya venció | **Plan → Pagos** | Un pago vencido y dos próximos |
| 3 | En qué se fue el mes | **Reportes** | «En qué gastaste» con cuatro o cinco categorías |
| 4 | Cuánto te queda para el mercado | **Plan → Presupuestos** | Uno con «Te quedan…» y otro cerca del límite |
| 5 | Un viaje, un aporte a la vez | **Plan → Metas** | Una meta a mitad de camino |
| 6 | Comparte solo lo que quieras compartir | **Configuración → Espacios**, dentro de un espacio | Integrantes con permisos distintos |

En la ficha se ven primero las tres primeras, así que responden lo mismo que la descripción corta. La detección no lleva captura: mostraría nombres de bancos y daría protagonismo a algo que sigue «En pruebas».

Para todas: datos inventados, pesos colombianos, tema oscuro, la misma persona ficticia y las mismas cifras de una pantalla a otra. Nombrar las cuentas «Efectivo», «Cuenta principal» y «Ahorros».

## Contraste con la app

| Frase | Dónde se comprueba |
| --- | --- |
| Tipos de cuenta y saldo | `src/screens/Configuration/Accounts/`, `src/features/accounts/balanceSelector.ts` |
| Las transferencias no cuentan como gasto | `src/screens/Home/HomeV2/FlowOverview.tsx` |
| Repetición semanal, mensual y anual; recordatorios | `src/screens/Payments/CreateBillV2/`, `src/features/notifications/` |
| Marcar un pago registra el gasto | `src/data/firebase/repositories/billOccurrencesRepository.ts` |
| «Te quedan» o «Te pasaste por» | `src/features/budgets/budgetRemainingText.ts` |
| Reportes de seis meses | `src/screens/Reports/ReportsV2/index.tsx` |
| Exportar a Excel | `src/features/export/` |
| Lector y Editor | `src/screens/Configuration/HouseholdMembers.tsx`, `firestore.rules` |
| Detección opcional, en el teléfono y con confirmación | `modules/bank-alerts/`, `src/features/bank-alerts/` |
| Personal en pesos colombianos | `src/data/firebase/repositories/spacesRepository.ts` |

Repetir esta comprobación con la versión que se vaya a publicar.

[ficha]: https://support.google.com/googleplay/android-developer/answer/9859152?hl=es
[metadatos]: https://support.google.com/googleplay/android-developer/answer/9898842?hl=es
[novedades]: https://support.google.com/googleplay/android-developer/answer/9859348?hl=es
[categorias]: https://support.google.com/googleplay/android-developer/answer/9859673?hl=es
[suplantacion]: https://support.google.com/googleplay/android-developer/answer/9888374?hl=es
[marcas]: https://support.google.com/googleplay/android-developer/answer/9888072?hl=es
[graficos]: https://support.google.com/googleplay/android-developer/answer/9866151?hl=es
