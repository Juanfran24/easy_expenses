# Anexo técnico de UI/UX para Easy Expenses

Versión del documento: 1.0  
Fecha del análisis: 2026-08-10  
Repositorio: <https://github.com/Juanfran24/easy_expenses>  
Rama de referencia: `origin/DEV`  
Commit base del plan principal: `a510233e2ad2c8e59dde122a8b0c20a2b5f177e3`  
Plan principal: `PLAN_POTENCIACION_EASY_EXPENSES_DEV.md`  
Figma auditado: <https://www.figma.com/design/pkfMsy5EgYQdEnBidoRzDz/Easy-Expenses?node-id=0-1>

## 1. Función de este documento

Este archivo complementa el plan técnico principal; no lo reemplaza ni lo modifica. Su objetivo es convertir el Figma ahora accesible y los hallazgos de la implementación actual en un contrato de UI/UX ejecutable para los mismos PR definidos en `PLAN_POTENCIACION_EASY_EXPENSES_DEV.md`.

El agente debe leer los documentos en este orden:

1. `PLAN_POTENCIACION_EASY_EXPENSES_DEV.md`.
2. `plan-easyExpenses.prompt.md`.
3. Este anexo antes de cualquier PR que cambie pantallas o componentes.

No se crea una segunda planificación funcional porque produciría dos fuentes de verdad. Este anexo solo añade:

- Inventario verificable del nuevo Figma.
- Arquitectura de información y navegación objetivo.
- Reglas visuales y de interacción.
- Estructura de cada pantalla.
- Contratos de componentes y estados.
- Criterios de UI, accesibilidad y QA vinculados a los PR existentes.

### 1.1 Precedencia en caso de conflicto

| Tema | Fuente que manda |
| --- | --- |
| Dominio financiero, datos, seguridad, migración y orden de PR | Plan técnico principal |
| Identidad visual actual | Figma auditado y tokens de la rama `DEV` |
| Funciones nuevas ausentes en Figma | Plan técnico principal más las especificaciones de este anexo |
| Campo o dato visualmente presente pero semánticamente incorrecto | Plan técnico principal; no replicar el error del Figma |
| Estado no diseñado en Figma | Este anexo: carga, vacío, error, offline, éxito y permisos |
| Diferencia entre Figma y código actual | Registrar la decisión en el PR; no corregir silenciosamente |

Ejemplos de esta regla:

- No mantener “Fuente de pago” basada en categorías de ingreso aunque aparezca en Figma; debe usar cuentas.
- No mostrar “Presupuesto mensual” con el total de ingresos aunque aparezca en Reportes; debe consumir un presupuesto real.
- No conservar “Saldo disponible” como ingreso histórico menos gasto; debe representar saldos de cuentas.
- No mostrar botones de Google o Apple mientras las acciones sigan sin implementar.

## 2. Auditoría verificable del Figma

El archivo nuevo sí permite inspección mediante el plugin. Contiene una sola página llamada `Diseño`, con siete secciones y 2.154 nodos.

### 2.1 Inventario de secciones

| Sección Figma | Contenido real | Nodos principales |
| --- | --- | --- |
| `Transacciones` | Lista, tabs, filtros, orden y menús contextuales | `14:711`, `16:261`, `16:447`, `16:565` |
| `Dashboard` | Home, menú rápido y formulario de ingreso | `18:2003`, `18:2136`, `20:1844` |
| `Pagos` | Configuración y registro de pagos actuales | `17:1060`, `17:1066`, `17:1309` |
| `Pagos` — nombre incorrecto | Landing, registro e inicio de sesión | `19:2382`, `19:2391`, `19:3239` |
| `Configuracion` | Menú, preferencias y creación de categoría | `18:2559`, `18:2683`, `19:1575` |
| `Reportes` | Resumen, gráficos, categorías y contenido editorial | `18:2173` |
| `componentes` | Componentes y variantes locales | `20:1685` |

### 2.2 Estado del sistema visual

| Área | Resultado verificado | Consecuencia |
| --- | --- | --- |
| Tamaño de pantallas | Frames de 430 px; alturas entre 932 y 2.139 px | Sirven como referencia visual, no como layout fijo de producción |
| Tema | Principalmente dark | No existe cobertura verificable de light mode |
| Variables Figma | 0 colecciones, 0 variables | No hay tokens semánticos ni modos de tema |
| Estilos de color | 44 estilos locales: Zinc, Cyan, Red y Green | Existe una paleta base reutilizable |
| Estilos tipográficos locales | 0 | La mayoría de textos están configurados manualmente |
| Estilos tipográficos remotos | 51 de 468 textos | Solo 50 usan `Body 3/regular` y uno `Body Base`; el resto no está vinculado |
| Fuentes | Sora, Work Sans, Inter, Rubik y Poppins | Hay cinco familias en un mismo producto; debe normalizarse a Sora |
| Componentes superiores | 7 component sets y 6 componentes independientes | Cobertura insuficiente para los módulos objetivo |
| Estados de componentes | Variantes básicas como `yes/no`, `filled/outlined`, `ingreso/egreso` | Faltan estados semánticos, interacción, error, disabled y loading |
| Descripciones de componentes | Vacías | No existe documentación de uso ni accesibilidad |
| Radios dominantes | 8, 10 y 50 | Puede conservarse una escala simple de campo, superficie y pill |
| Auto-layout | Existe, pero convive con posiciones y medidas fijas | No asumir que los frames son responsivos |

### 2.3 Identidad que debe conservarse

- Apariencia dark, sobria y de alto contraste.
- Sora como familia principal.
- Cyan como acento de marca y acción.
- Verde para resultados positivos y rojo para negativos, siempre acompañados por texto, signo o icono.
- Superficies Zinc oscuras, tarjetas compactas y radios moderados.
- Iconografía lineal basada en Material Icons.
- Jerarquía centrada en montos, fecha, estado y próxima acción.

### 2.4 Problemas observados que no deben heredarse

- Nombres genéricos como `Frame 2697`, `Component 4`, `Property 1=yes` y secciones duplicadas.
- Errores de copy como “Ascendete”, “Descendiente”, “Mesual”, “Configuacion” y “Te pódría interesar”.
- Cinco familias tipográficas y tamaños decimales no intencionales.
- Frames de ancho fijo 430 y pantallas extremadamente largas.
- Formularios y listas mezclados en una sola vista.
- Menús y filtros diseñados solo en estados con datos.
- Ausencia de loading, empty, error, offline, permisos denegados y confirmaciones.
- Botones sociales sin comportamiento implementado.
- Mensajes promocionales como “aumentar su riqueza”, que no corresponden a una herramienta de organización financiera.
- Contenido editorial con `Lorem ipsum` y consejos financieros sin estrategia de fuentes.
- Uso de emojis para categorías junto con Material Icons, con render diferente entre plataformas.

## 3. Veredicto de UI/UX

No se recomienda rediseñar la identidad completa ni construir primero más gráficos. La UI actual ofrece una base visual reconocible, pero no una arquitectura capaz de recibir cuentas, transferencias, obligaciones, recurrencias, presupuestos, metas y espacios compartidos.

La evolución debe seguir tres reglas:

1. Conservar la identidad dark, Sora, cyan y superficies Zinc.
2. Reestructurar la navegación y la jerarquía de información según el nuevo dominio.
3. Crear componentes y estados semánticos solo cuando el PR correspondiente los necesite; no bloquear P0/P1 por un design system exhaustivo.

## 4. Arquitectura de información objetivo

### 4.1 Navegación principal

Mantener cuatro tabs evita saturar la barra inferior y permite una migración incremental:

| Tab visible | Ruta técnica sugerida | Contenido |
| --- | --- | --- |
| Inicio | `home` | Resumen accionable del espacio activo |
| Movimientos | `transactions` | Ingresos, gastos y transferencias |
| Plan | `planning` | Obligaciones; después presupuestos y metas |
| Reportes | `reports` | Análisis y drill-down |

`Pagos` debe transformarse progresivamente en `Plan`. No se debe añadir una quinta tab solo para Cuentas: las cuentas se abren desde el resumen de saldo en Inicio, desde el selector del formulario de movimiento y desde el menú del espacio.

### 4.2 Rutas secundarias

| Ruta | Acceso principal |
| --- | --- |
| Lista y detalle de cuentas | Tarjeta “Saldo en cuentas” y menú del espacio |
| Crear/editar cuenta | Lista de cuentas |
| Transferir | Cuenta, Movimientos o FAB contextual |
| Crear/editar movimiento | FAB de Inicio/Movimientos |
| Detalle de movimiento | Fila de movimiento |
| Filtros | Botón de filtro; presentación en bottom sheet |
| Crear/editar obligación | Sección Obligaciones dentro de Plan |
| Presupuestos | Segmento de Plan cuando PR-08 esté habilitado |
| Metas | Segmento de Plan cuando PR-10 esté habilitado |
| Configuración | Menú de perfil/espacio, no una tab inferior |
| Miembros e invitaciones | Selector o configuración del espacio |
| Gastos entre amigos | Espacio de tipo `group`, separado del presupuesto familiar |

### 4.3 Selector de espacio

Desde PR-04 debe existir un encabezado preparado para `activeSpaceId`, aunque al inicio solo haya un espacio personal.

- Mostrar nombre del espacio y chevron.
- Abrir un bottom sheet con espacios disponibles.
- Indicar el tipo: personal, hogar o grupo.
- Cambiar de espacio debe limpiar filtros dependientes y recargar datos.
- En espacios con rol `viewer`, mostrar “Solo lectura” y ocultar acciones de escritura.
- No mezclar información de dos espacios durante loading o transición.

## 5. Fundamentos visuales para código

### 5.1 Tema y color

Crear tokens semánticos sobre la paleta actual; los componentes no deben importar escalas visuales crudas salvo en la capa de tema.

| Token semántico | Valor dark inicial | Uso |
| --- | --- | --- |
| `color.canvas` | `#18181B` | Fondo general |
| `color.surface` | `#27272A` | Tarjetas y navegación |
| `color.surfaceElevated` | `#35353B` | Menús, sheets y modales |
| `color.brand` | `#67E8F9` | Acción principal, foco y selección |
| `color.brandStrong` | `#155E75` | Superficie o borde de acento |
| `color.textPrimary` | `#FAFAFA` | Texto principal |
| `color.textSecondary` | `#E4E4E7` | Texto secundario relevante |
| `color.textMuted` | `#A1A1AA` | Metadatos y placeholders |
| `color.border` | `#71717A` | Bordes de controles |
| `color.positive` | `#86EFAC` | Ingresos y estados positivos |
| `color.negative` | `#F87171` | Gastos, vencidos y errores |
| `color.warning` | `#FDA23B` | Riesgo y advertencias |
| `color.onBrand` | `#18181B` | Texto sobre cyan |

Los pares principales auditados superan contraste 4.5:1 en dark. Aun así, cada componente debe validarse con su tamaño y peso final.

Decisión de alcance:

- No publicar con `userInterfaceStyle: automatic` mientras solo exista paleta dark.
- Forzar dark temporalmente o implementar un light mode completo con tokens semánticos antes de PR-13.
- No crear un light mode parcial mediante inversión automática de colores.

### 5.2 Tipografía

Sora es la única familia de producto. Work Sans, Inter, Rubik y Poppins deben desaparecer al tocar las pantallas que las usan.

| Estilo | Tamaño / altura de línea | Peso | Uso |
| --- | --- | --- | --- |
| `display` | 32 / 40 | ExtraBold | Monto principal excepcional |
| `titleLarge` | 24 / 32 | Bold | Título de pantalla o sección principal |
| `titleMedium` | 20 / 28 | SemiBold | Título de tarjeta o bloque |
| `titleSmall` | 18 / 24 | SemiBold | Título compacto |
| `bodyLarge` | 16 / 24 | Regular | Inputs y contenido prioritario |
| `bodyMedium` | 15 / 22 | Regular | Contenido general |
| `labelLarge` | 14 / 20 | SemiBold | Botones y controles |
| `labelMedium` | 13 / 18 | SemiBold | Chips y metadatos destacados |
| `caption` | 12 / 16 | Regular | Fecha y ayuda secundaria |

Reglas de implementación:

- No combinar `fontFamily: "Sora_SemiBold"` con un `fontWeight` incompatible.
- Usar arrays de estilos de React Native; no fusionar estilos mediante spread de objetos.
- Permitir escalado de fuente y verificar que tarjetas y botones crezcan en altura.
- No truncar por cantidad de caracteres; usar `numberOfLines` y `ellipsizeMode`.
- Formatear moneda y fecha con `Intl`, nunca mediante concatenación manual.

### 5.3 Espaciado, radios y superficies

Escala de espaciado objetivo: `4, 8, 12, 16, 20, 24, 32, 40, 48`.

- Padding horizontal de pantalla: 24 en 390–430 px; 16 en anchos menores a 360 px.
- Gap de controles de formulario: 20 o 24.
- Gap entre label y control: 8.
- Radio de inputs y botones: 8.
- Radio de tarjetas y sheets: 10 o 12.
- Pills y FAB: radio completo.
- No crear sombras intensas en dark; separar superficies mediante tono, borde y elevación discreta.

### 5.4 Iconografía

- Mantener un solo set de Material Icons o Material Symbols.
- Tamaños: 20 para acciones compactas, 24 para navegación y controles, 32 para empty states.
- Área táctil mínima: 48 × 48 dp, aunque el glifo sea menor.
- Todo icon-only requiere `accessibilityLabel` y `accessibilityHint` cuando el efecto no sea obvio.
- Categorías personalizadas deben usar un catálogo controlado de iconos; no mezclar emojis y vectores.
- No usar solo flecha/color para ingreso y gasto: acompañar con signo y texto accesible.

### 5.5 Movimiento

- Usar animaciones de 120–220 ms para feedback, sheets y cambios de estado.
- Respetar reducción de movimiento.
- No animar colores con `useNativeDriver: true`.
- Preferir el estado `pressed` de `Pressable` para botones sencillos.
- Bloquear doble tap durante mutaciones y mostrar progreso en el CTA.

## 6. Contrato de componentes

### 6.1 Primitivas obligatorias

| Componente | Responsabilidad mínima |
| --- | --- |
| `ScreenScaffold` | Safe area, fondo, scroll opcional, keyboard avoidance y padding responsivo |
| `AppTopBar` | Volver, título, espacio activo y acciones accesibles |
| `AppButton` | Primary, secondary, text y destructive; loading, disabled y pressed |
| `IconButton` | Área táctil 48 dp, label y feedback |
| `TextField` | Label, ayuda, error, disabled, prefijos/sufijos y teclado correcto |
| `AmountField` | Edición en unidad canónica, formato visual y moneda derivada |
| `SelectField` | Selección única mediante bottom sheet; búsqueda cuando haya listas largas |
| `DateTimeField` | Fecha, hora, timezone visible cuando sea relevante y validación |
| `FilterChip` | Estado seleccionado, contador y acción de limpiar |
| `BottomSheet` | Selecciones, filtros y acciones móviles; safe area y foco |
| `ConfirmDialog` | Acción destructiva, consecuencias y CTA explícito |
| `StatusBadge` | Texto, icono y color para estados financieros |
| `EmptyState` | Título, explicación breve y acción opcional |
| `ErrorState` | Mensaje accionable y reintento |
| `OfflineBanner` | Estado de conectividad sin prometer sincronización no verificada |
| `Skeleton` | Forma aproximada del contenido, sin saltos fuertes de layout |

### 6.2 Componentes financieros

| Componente | Información primaria | Acción |
| --- | --- | --- |
| `AccountCard` | Nombre, tipo, saldo y estado archivado | Ver historial o transferir |
| `TransactionListItem` | Nombre, cuenta/categoría, fecha, tipo y monto | Abrir detalle |
| `BillCard` | Nombre, monto, vencimiento, cuenta y estado | Marcar pagado o revisar |
| `BudgetCard` | Categoría, gastado/límite, restante y ritmo | Abrir movimientos filtrados |
| `GoalCard` | Meta, progreso, faltante y fecha objetivo | Ver aportes |
| `MetricCard` | Etiqueta, valor, delta y contexto de periodo | Drill-down opcional |
| `AccessibleChart` | Visual más resumen textual equivalente | Abrir detalle filtrado |

### 6.3 Estados requeridos por componente interactivo

Todo control debe definir:

- Default.
- Pressed.
- Focused.
- Disabled.
- Loading cuando realice una mutación.
- Error cuando aplique.
- Selected para tabs, chips y opciones.
- Read-only para rol `viewer` cuando sea necesario.

Los nombres de variantes deben ser semánticos, por ejemplo `state=selected`, `tone=negative`, `size=medium`; no `Property 1=yes`.

### 6.4 Deuda concreta en componentes actuales

| Archivo actual | Problema | Ajuste al tocarlo |
| --- | --- | --- |
| `src/components/Typography/index.tsx` | Fusiona estilos por spread y no conserva bien arrays | Usar arrays de estilos y API semántica tipada |
| `src/components/AppButton/index.tsx` | `Animated.Value` se crea en render; falta loading y disabled visual completo | Migrar a `Pressable`, estados y accesibilidad |
| `src/components/Inputs/AppTextInput/index.tsx` | Color de texto equivale al muted; icono password sin label | Separar input, placeholder y disabled; añadir accesibilidad |
| `src/components/Inputs/AppSelect/index.tsx` | Modal blanco dentro del tema dark y sin búsqueda/estado seleccionado robusto | Reemplazar por bottom sheet temático |
| `src/components/Inputs/AppComboBox/index.tsx` | Posicionamiento manual por coordenadas y ancho de pantalla | Usar sheet o menú anclado que respete safe area |
| `src/components/Inputs/AppDateField/index.tsx` | Locale fijo `es-ES`, solo fecha y sin error/helper | Usar locale del espacio y variante date-time |
| `src/components/TransactionCard/index.tsx` | Trunca por longitud; detalle modal y acciones compiten con el tap de tarjeta | Fila accesible, detalle como ruta y menú separado |
| `src/components/PaymentCard/index.tsx` | Muestra `createdAt` y no el vencimiento/estado | Reemplazar por `BillCard` conectado a `dueAt` |
| `src/components/NoData/index.tsx` | No distingue vacío, carga, error u offline | Dividir en estados semánticos |
| `src/components/NotificationCard/index.tsx` | Solo comunica urgencia roja y no define acción | Crear `AttentionCard` con tono, estado y CTA explícito |

No realizar una reescritura masiva de todos estos archivos en un solo PR. Cada módulo migra los componentes que usa y deja adaptadores temporales para pantallas aún no migradas.

## 7. Patrones globales de experiencia

### 7.1 Carga, vacío, error y offline

| Estado | Comportamiento |
| --- | --- |
| Primera carga | Skeleton del layout; no mostrar “sin datos” mientras la query sigue pendiente |
| Refresh | Mantener contenido anterior y mostrar progreso discreto |
| Vacío | Explicar qué falta y ofrecer la primera acción útil |
| Error recuperable | Mensaje cercano, motivo entendible y botón “Reintentar” |
| Offline con caché | Mostrar banner y datos guardados con fecha de última actualización si se conoce |
| Offline sin datos | Estado completo; no prometer una cola de sincronización no implementada |
| Mutación en curso | Deshabilitar CTA y controles relacionados; conservar valores del formulario |
| Mutación fallida | Mantener el formulario, mostrar error y permitir reintento |
| Éxito | Volver o actualizar la vista; feedback breve sin bloquear navegación |

Copys base:

- Vacío de movimientos: “Aún no tienes movimientos. Registra un ingreso, gasto o transferencia.”
- Vacío de obligaciones: “No tienes pagos programados. Agrega uno para anticipar su vencimiento.”
- Error: “No pudimos cargar la información. Inténtalo de nuevo.”
- Offline: “Sin conexión. Estás viendo la información disponible en este dispositivo.”

### 7.2 Formularios

- Una pantalla de formulario no debe compartir espacio permanente con el listado del módulo.
- Colocar primero la decisión que cambia el resto del formulario: tipo de movimiento, alcance de presupuesto o repetición.
- Mostrar solo campos aplicables; no deshabilitar grandes bloques sin explicación.
- El CTA principal puede ser sticky, pero debe moverse con el teclado y respetar safe area.
- Llevar el foco al primer error y anunciarlo al lector de pantalla.
- No seleccionar silenciosamente cuenta o categoría; se pueden mostrar recientes como sugerencias.
- Guardar el valor canónico, no la cadena formateada.
- En edición, preservar estados financieros; editar texto no debe reabrir una obligación pagada.
- Antes de abandonar con cambios, pedir confirmación.

### 7.3 Acciones destructivas

- `Eliminar` no debe compartir jerarquía visual con `Editar` en un popover genérico.
- Para históricos financieros, preferir anular, cancelar o archivar según el modelo.
- La confirmación debe nombrar el elemento y explicar la consecuencia.
- El CTA destructivo usa texto explícito como “Archivar cuenta” o “Anular movimiento”.
- Eliminar cuenta de usuario requiere reautenticación y un flujo separado del borrado de categorías o registros.

## 8. Especificación por módulo

### 8.1 Autenticación

Referencias Figma: `19:2382`, `19:2391`, `19:3239`.

Conservar:

- Tema dark, marca centrada y botones primario/secundario.
- Formularios de una sola columna.

Corregir:

- Reemplazar “Alcanza tu objetivo financiero” y “aumentar su riqueza”.
- Propuesta de landing:
  - Título: “Organiza tu dinero con claridad”.
  - Descripción: “Registra movimientos, anticipa pagos y controla tus presupuestos desde un solo lugar.”
  - CTA: “Crear cuenta”.
  - Secundario: “Iniciar sesión”.
- En Registro aparece una etiqueta `Contraseña` duplicada; los campos deben ser correo, contraseña y confirmar contraseña, salvo que el modelo requiera nombre.
- Ocultar Google y Apple hasta que funcionen y estén probados.
- Corregir el enlace “¿Olvidaste tu contraseña?” y ampliar su área táctil.
- Mostrar requisitos de contraseña antes del submit, sin revelar información sensible.
- Añadir verificación de correo, recuperación, sesión expirada, sin conexión y errores mapeados a mensajes entendibles.

Criterios de aceptación:

- No hay botones visibles sin acción.
- El teclado no cubre el CTA ni el error.
- Los labels permanecen visibles; placeholders no sustituyen labels.
- VoiceOver/TalkBack anuncia label, error y acción del icono de contraseña.

### 8.2 Inicio

Referencias Figma: `18:2003`, `18:2136`.

Orden objetivo, respetando el plan principal:

1. Selector de espacio y periodo.
2. Tarjeta `Saldo en cuentas`, con acceso “Ver cuentas”.
3. Resumen del mes: ingresos, gastos, neto y tasa de ahorro.
4. Obligaciones vencidas o próximas, con acción.
5. Presupuestos en riesgo o excedidos.
6. Meta prioritaria, si existe.
7. Movimientos recientes.
8. Máximo dos insights verificables.

Cambios frente al Figma actual:

- El donut de ingresos/gastos deja de ser el bloque dominante. Puede sustituirse por cuatro métricas y una visual compacta.
- “Saldo disponible” se renombra a “Saldo en cuentas” hasta que exista una proyección real de compromisos.
- “Transacciones recientes” se alimenta en orden descendente y muestra cuenta/categoría.
- La alerta roja solo se usa para vencido o error real; “vence pronto” usa warning.
- El FAB abre un action sheet accesible con “Registrar gasto”, “Registrar ingreso” y “Transferir”.
- No oscurecer la pantalla hasta volver ilegible el contexto; mantener scrim consistente.

Empty state inicial:

- Mostrar bienvenida breve.
- CTA principal “Crear primera cuenta”.
- Después de crear cuenta, CTA “Registrar primer movimiento”.
- No mostrar gráficos con ceros ficticios.

Criterios de aceptación:

- Cada cifra indica espacio y periodo.
- Cada tarjeta accionable navega con filtros correctos.
- No se presenta información histórica como saldo bancario.
- Home no requiere descargar todo el historial.

### 8.3 Cuentas

El Figma no contiene este módulo; esta especificación manda para PR-04.

Lista:

- Total del espacio.
- Cuentas activas agrupadas por tipo o en orden definido por el usuario.
- Nombre, tipo, saldo, moneda y si se incluye en el total.
- Acción principal “Agregar cuenta”.
- Cuenta archivada fuera de la lista principal, accesible mediante filtro.

Formulario:

1. Nombre.
2. Tipo: efectivo, corriente, ahorro o billetera.
3. Saldo inicial.
4. Color e icono opcionales.
5. Incluir en total.

Detalle:

- Saldo actual y periodo.
- Acciones `Registrar movimiento` y `Transferir`.
- Historial filtrado por cuenta.
- Editar y archivar en menú secundario.

Transferencia:

1. Monto.
2. Cuenta origen.
3. Cuenta destino.
4. Fecha y hora.
5. Nota opcional.

Criterios de aceptación:

- Origen y destino no pueden coincidir.
- Transferir no cambia el patrimonio total del espacio.
- Cuentas archivadas siguen visibles en históricos, pero no en selecciones nuevas.
- No se ofrecen tarjetas de crédito en v1.

### 8.4 Movimientos

Referencias Figma: `14:711`, `16:261`, `16:447`, `16:565`.

Lista objetivo:

- Encabezado con periodo y búsqueda.
- Segmentos: Todos, Ingresos, Gastos y Transferencias; usar scroll horizontal si no caben.
- Chips activos para cuenta, categoría, miembro y estado.
- Orden con etiquetas “Más recientes” y “Más antiguos”, no “ascendente/descendente”.
- Lista virtualizada y agrupada por fecha.
- Fila con nombre, cuenta/categoría, fecha, monto y tipo.

El filtro de categorías del Figma puede conservar el patrón de bottom sheet, con estos cambios:

- Mostrar contador de filtros activos.
- Incluir acción “Limpiar”.
- Aplicar solo al confirmar o aplicar de inmediato de forma consistente; no mezclar ambos modelos.
- Habilitar búsqueda si hay más de doce opciones.
- No usar un popover flotante para listas largas.

Formulario v2:

1. Selector gasto, ingreso o transferencia.
2. Monto.
3. Cuenta origen/destino según tipo.
4. Categoría cuando aplique.
5. Fecha y hora.
6. Comercio/pagador opcional.
7. Naturaleza fija/variable solo para gasto si se conserva.
8. Nota.
9. Hacer recurrente, creando una regla separada.

Detalle:

- Usar una ruta o sheet de detalle, no un modal reducido de “nota”.
- Mostrar tipo, estado, monto, cuenta, categoría, fecha, autor y entidad vinculada.
- Acciones: duplicar, editar y anular según reglas.
- Una transferencia muestra `Origen → Destino` y no usa categoría.

Criterios de aceptación:

- El FAB no tapa la última fila ni la navegación.
- Abrir el menú de una fila no activa el detalle de la fila.
- El filtro persiste solo dentro del espacio y periodo correspondientes.
- Las cifras de la lista coinciden con detalle y reportes.

### 8.5 Plan: obligaciones

Referencias Figma actuales: `17:1066`, `17:1309`.

`Pagos` pasa a `Plan`. El formulario y el listado dejan de convivir en una misma pantalla.

Pantalla principal:

- Segmentos progresivos: Obligaciones, Presupuestos y Metas.
- Solo mostrar segmentos disponibles por feature flag.
- Resumen: vencido, vence esta semana y total próximo.
- Grupos: Vencidas, Próximas, Futuras, Pagadas y Omitidas.
- CTA “Agregar obligación”.

`BillCard`:

- Nombre.
- Monto.
- Fecha de vencimiento.
- Estado textual e icono.
- Cuenta prevista y categoría.
- Acción “Marcar pagado” cuando corresponda.

Formulario:

1. Nombre.
2. Monto.
3. Vencimiento con fecha y hora.
4. Cuenta predeterminada opcional.
5. Una categoría.
6. Repetición: ninguna, semanal, mensual o anual.
7. Campos condicionales de recurrencia.
8. Recordatorios múltiples.
9. Nota opcional.

Estados y etiquetas:

| Estado | Etiqueta visible | Tono |
| --- | --- | --- |
| Programado futuro | Programado | Neutral |
| Vence hoy | Vence hoy | Warning |
| Vencido | Vencido | Negative |
| Pagado | Pagado | Positive |
| Omitido | Omitido | Muted |

Recordatorios:

- Antes de solicitar permisos, explicar el beneficio en contexto.
- Si el permiso está denegado, conservar la obligación y mostrar cómo abrir Ajustes.
- No mostrar “Generar alerta” como una promesa genérica; mostrar offsets concretos como “7 días antes” y “El mismo día”.

Criterios de aceptación:

- Marcar pagado crea una sola transacción vinculada.
- La UI cambia de estado solo después de confirmar la mutación.
- Editar nombre o nota no reabre un pago.
- El usuario puede deshacer con confirmación y consecuencia explicada.

### 8.6 Plan: presupuestos y metas

No existen en el Figma actual; se implementan en PR-08 y PR-10.

Presupuestos:

- Resumen de presupuesto total y por categoría.
- Cada tarjeta muestra gastado, límite, restante, ritmo y estado.
- El progreso debe incluir texto, no solo barra/color.
- `En riesgo` compara el gasto con el ritmo esperado del periodo.
- Tocar una categoría abre Movimientos con filtros aplicados.

Formulario de presupuesto:

1. Periodo.
2. Alcance total o categoría.
3. Categoría condicional.
4. Límite.
5. Repetir mensualmente.

Metas:

- Lista de metas activas, pausadas y completadas.
- Tarjeta con progreso, monto faltante y fecha objetivo.
- Aportar debe vincularse a una transferencia o contribución auditable.
- Eliminar una meta no elimina dinero ni movimientos.

### 8.7 Reportes

Referencia Figma: `18:2173`.

La pantalla actual es visualmente extensa y mezcla resumen, cuatro periodos, gráfico radial, tarjetas de categoría, artículos y exportación. Debe priorizar decisiones y drill-down.

Estructura objetivo:

1. Filtros persistentes: espacio, periodo, cuenta, categoría, miembro y estado.
2. Resumen: ingreso, gasto, neto y tasa de ahorro.
3. Comparación contra periodo anterior.
4. Tendencia mensual no apilada.
5. Gasto por categoría con lista textual equivalente.
6. Fijo/recurrente contra variable.
7. Presupuesto planeado contra real.
8. Exportación solo cuando exista y funcione.

Cambios obligatorios:

- No mostrar “Presupuesto mensual” con ingresos.
- No apilar ingreso y gasto como un único total visual.
- Reducir la altura inicial; cargar bloques progresivamente.
- Cada gráfico debe tener título, periodo, leyenda, valores y resumen textual.
- Tocar una barra o categoría abre Movimientos filtrados.
- Retirar “Te podría interesar” y el `Lorem ipsum` de la versión publicable.
- No generar consejos financieros editoriales sin fuentes y gobierno de contenido.
- Ocultar “Descargar reporte” mientras la exportación no exista.

Criterios de aceptación:

- Resumen textual y gráfico usan el mismo selector de datos.
- Funciona sin datos, con una categoría y con valores extremos.
- No depende únicamente de verde/rojo.
- Los labels del eje no se recortan con texto ampliado.

### 8.8 Configuración y categorías

Referencias Figma: `18:2559`, `18:2683`, `19:1575`.

Agrupar por secciones:

1. Espacio: nombre, moneda base, timezone y miembros.
2. Categorías: listar, crear, editar y archivar.
3. Notificaciones: permisos y preferencias verificables.
4. Apariencia: solo si existe más de un tema completo.
5. Datos y privacidad: exportar, política y eliminación de cuenta.
6. Sesión: cerrar sesión.

Categorías:

- Separar ingreso y gasto mediante tabs o filtro.
- Mostrar uso y estado archivado.
- Evitar duplicados normalizando nombre dentro del tipo.
- Usar catálogo Material, no emojis.
- Si una categoría está referenciada, archivar en lugar de borrar.

Moneda:

- La moneda base no es un selector cosmético.
- Si el cambio no está soportado después de registrar datos, mostrar valor de solo lectura y explicación.
- No cambiar únicamente símbolos de montos históricos.

Eliminación de cuenta:

- Abrir flujo dedicado.
- Explicar qué datos personales y espacios se afectan.
- Solicitar reautenticación y confirmación reforzada.
- No colocar una acción destructiva sin comportamiento al final de una pantalla vacía.

### 8.9 Espacios familiares

El Figma no contiene este módulo; aplica a PR-11.

Pantallas:

- Selector de espacio.
- Crear hogar.
- Miembros y roles.
- Invitar miembro.
- Solicitudes/invitaciones.
- Transferir propiedad o salir.

Reglas de UI:

- Mostrar rol junto a cada miembro.
- `Viewer` ve datos y filtros, pero no FAB ni acciones de edición.
- `Editor` no ve controles exclusivos del owner.
- Cambiar rol o retirar miembro requiere confirmación.
- Los movimientos compartidos muestran autor o pagador cuando aporte contexto.
- El espacio personal nunca aparece mezclado en listas del hogar.

### 8.10 Gastos entre amigos

Aplica a PR-12 y solo dentro de espacios `group`.

- No mezclar el balance “quién debe a quién” con el presupuesto familiar.
- Crear gasto compartido: pagador, monto, participantes y reparto.
- Modos iniciales: partes iguales o montos exactos.
- Mostrar validación de suma restante en tiempo real.
- Resumen por persona y sugerencias de liquidación.
- Liquidar crea un registro; no altera el gasto original.

## 9. Responsive, plataforma y accesibilidad

### 9.1 Tamaños

Validar como mínimo:

- 320 × 568.
- 360 × 800.
- 390 × 844.
- 430 × 932, referencia principal del Figma.
- Tablet si `supportsTablet` continúa activo.

No usar `width: 430`, posiciones absolutas de pantalla ni alturas derivadas del mockup. Usar ancho disponible, safe areas y un `maxWidth` razonable para formularios en tablet.

### 9.2 Teclado y safe areas

- Todos los formularios usan keyboard avoidance según plataforma.
- El CTA permanece accesible sin cubrir el último campo.
- Sheets y navegación respetan el inset inferior.
- Al abrir el teclado, el formulario hace scroll al campo enfocado.

### 9.3 Accesibilidad

- Targets táctiles de 48 dp.
- Escalado de texto sin cortar montos, tabs o cards.
- Label y hint en FAB, menús, eye icon, sort, filtros y gráficos.
- Orden de lectura igual a la jerarquía visual.
- Estado seleccionado comunicado mediante `accessibilityState`.
- Errores anunciados y asociados al campo.
- Charts con resumen textual y navegación alternativa.
- Estado financiero expresado con texto/icono además del color.
- Probar VoiceOver y TalkBack en los flujos críticos de PR-13.

## 10. Arquitectura UI en React Native

La migración debe acompañar la estructura por features del plan principal.

```text
src/
  shared/
    theme/
      colors.ts
      spacing.ts
      radius.ts
      typography.ts
    components/
      actions/
      feedback/
      fields/
      layout/
  features/
    accounts/ui/
    transactions/ui/
    bills/ui/
    budgets/ui/
    goals/ui/
    reports/ui/
    spaces/ui/
```

Reglas:

- Los tokens no conocen features.
- Los componentes financieros reciben modelos de presentación, no documentos Firestore.
- Los screens no calculan balance, presupuesto ni estado de obligación.
- Hooks de query entregan `data`, `isLoading`, `error`, `refetch` y estado de mutación.
- Adaptar componentes actuales de manera incremental; no mover archivos y rediseñar una pantalla en el mismo commit si dificulta la revisión.
- Evitar estilos inline repetidos en screens; permitir estilos contextuales pequeños.
- Los componentes de gráfico reciben datos ya normalizados y un resumen textual.

## 11. Integración con los PR del plan principal

Este anexo no añade una secuencia paralela. Las tareas de UI se ejecutan dentro de los PR originales.

| PR principal | Trabajo UI complementario | Referencia Figma |
| --- | --- | --- |
| PR-00 | Tests de componentes existentes y snapshots de pantallas; sin rediseño | Todas las vistas actuales |
| PR-01 | Smoke visual por salto de Expo; no cambiar estilos salvo incompatibilidad | Home, Movimientos, Plan, Reportes |
| PR-02 | Corregir auth, copy, botones muertos, estados de error y categorías básicas | `19:2382`, `19:2391`, `19:3239`, `19:1575` |
| PR-03 | Mapear errores de autorización; no ocultarlos como vacío | Estados globales |
| PR-04 | Introducir tokens semánticos incrementales, selector de espacio y UI de Cuentas | Nuevo diseño guiado por §8.3 |
| PR-05 | Migrar tab a Movimientos, formulario v2, detalle, filtros y lista virtualizada | `14:711`, `16:565` |
| PR-06 | Transformar Pagos en Plan/Obligaciones y separar formulario/lista | `17:1066`, `17:1309` |
| PR-07 | Estados de permisos y selección múltiple de recordatorios | Nuevo diseño guiado por §8.5 |
| PR-08 | UI de presupuestos, progreso y drill-down | Nuevo diseño guiado por §8.6 |
| PR-09 | Reestructurar Inicio con la jerarquía accionable | `18:2003` como identidad, no como contrato de datos |
| PR-10 | Simplificar Reportes, crear metas y retirar placeholders | `18:2173` |
| PR-11 | Selector completo de espacios, miembros y roles | Nuevo diseño guiado por §8.9 |
| PR-12 | Flujos de split, balance y liquidación | Nuevo diseño guiado por §8.10 |
| PR-13 | Dark/light definitivo, accesibilidad, dispositivos, contenido y stores | Todas las vistas |

Si el alcance visual vuelve grande un PR, dividirlo como `PR-XXA` para dominio/datos y `PR-XXB` para integración visual, sin cambiar el orden de dependencias ni hacer merge de una pantalla que dependa de datos simulados permanentes.

## 12. Pruebas y QA visual

### 12.1 Componentes

- Botón: pressed, disabled, loading y doble tap.
- Inputs: label, helper, error, keyboard y valor formateado.
- Selectores: selección, búsqueda, cerrar, safe area y lector de pantalla.
- Cards financieras: montos largos, nombres largos, estado y acción.
- Estados: loading, vacío, error, offline y reintento.
- Charts: resumen textual y navegación de drill-down.

### 12.2 Flujos por pantalla

- Crear cuenta y volver a Inicio con saldo actualizado.
- Crear ingreso, gasto y transferencia.
- Filtrar Movimientos y abrir detalle.
- Crear obligación, denegar notificaciones y continuar.
- Marcar obligación pagada y verificar feedback.
- Crear presupuesto y navegar desde su categoría.
- Cambiar espacio sin mostrar datos anteriores.
- Usar rol viewer sin controles de edición.
- Solicitar eliminación de cuenta.

### 12.3 Matriz visual mínima por PR

Cada pantalla tocada debe capturarse en:

- Android y iOS cuando el componente nativo difiera.
- 360 y 430 px de ancho.
- Texto al 100 % y ampliado.
- Con datos, vacío, loading y error.
- Teclado abierto si contiene formulario.
- Offline si consulta datos remotos.

### 12.4 Evidencia de diseño

En cada PR visual incluir:

- Nodo Figma usado como referencia, cuando exista.
- Captura antes/después.
- Lista de desviaciones intencionales.
- Estado de accesibilidad y tamaños probados.
- Copys nuevos o corregidos.
- Componentes nuevos y componentes reemplazados.

No modificar el Figma como parte de este anexo salvo que el usuario lo solicite. La implementación puede desviarse de los frames incompletos cuando lo exija el dominio, pero la desviación debe documentarse.

## 13. Criterios globales de terminado para UI

Una pantalla solo está terminada cuando:

- Consume el modelo del plan principal, no mocks permanentes.
- Tiene loading, vacío, error, offline y éxito aplicables.
- Funciona entre 320 y 430 px sin posiciones fijas de mockup.
- Respeta safe areas, teclado y escalado de texto.
- No contiene botones sin acción, `Lorem ipsum` ni promesas financieras.
- No usa color como único indicador.
- Sus acciones icon-only tienen nombre accesible.
- Evita doble envío y conserva datos si falla una mutación.
- Navega con espacio y filtros correctos.
- Tiene pruebas de componentes y smoke test del flujo.
- Incluye evidencia visual y desviaciones frente a Figma.

## 14. Fuera de alcance de este anexo

- Rediseñar el logotipo o la marca.
- Crear light mode parcial.
- Añadir más gráficos sin pregunta de usuario y drill-down.
- Publicar artículos o asesoría financiera.
- Sincronización bancaria, OCR o IA financiera.
- Diseñar tarjetas de crédito antes de modelar pasivos.
- Cambiar la secuencia de migración, seguridad o PR del plan principal.
- Modificar el Figma sin una solicitud explícita.

## 15. Checklist inmediato para el agente

- [ ] Confirmar que leyó el plan principal y este anexo.
- [ ] Confirmar HEAD y cambios locales antes de editar.
- [ ] Identificar el PR actual; no adelantar módulos.
- [ ] Abrir los nodos Figma correspondientes al PR.
- [ ] Registrar qué se conserva y qué se desvía.
- [ ] No copiar campos semánticamente incorrectos del Figma.
- [ ] Diseñar estados de carga, vacío, error, offline y permisos.
- [ ] Reutilizar Sora y la paleta dark mediante tokens semánticos.
- [ ] Probar 360/430 px, teclado y texto ampliado.
- [ ] Adjuntar capturas y criterios de aceptación al cierre.

## 16. Prompt de uso para el agente ejecutor

```text
Continúa Easy Expenses sobre origin/DEV siguiendo
PLAN_POTENCIACION_EASY_EXPENSES_DEV.md.

Antes de cualquier cambio visual, lee también
ANEXO_UI_UX_EASY_EXPENSES_DEV.md. Este anexo complementa el plan principal y
no altera su modelo, migración, seguridad ni orden de PR.

Ejecuta únicamente el siguiente PR pendiente. Para las pantallas afectadas:
1. identifica los nodos Figma citados;
2. conserva la identidad dark, Sora, cyan y superficies Zinc;
3. aplica la semántica y estructura descritas en el anexo, aunque el mockup
   existente contenga campos obsoletos;
4. implementa carga, vacío, error, offline, éxito, permisos y accesibilidad;
5. evita layouts fijos de 430 px y prueba 360/430 px con teclado y texto ampliado;
6. documenta toda desviación frente a Figma.

No muestres botones sin acción, datos simulados permanentes, Lorem ipsum ni
promesas financieras. No modifiques Figma ni despliegues Firebase sin una
solicitud explícita. Al terminar entrega pruebas, capturas, archivos
modificados, riesgos y criterios de aceptación verificados.
```

## 17. Decisión final

El plan principal permanece como fuente de verdad técnica y funcional. Este anexo se entrega por separado porque el Figma ahora accesible aporta información útil sobre identidad visual y pantallas actuales, pero está incompleto y conserva conceptos que el nuevo modelo debe reemplazar.

La combinación correcta es:

```text
Plan principal = qué construir, en qué orden y con qué modelo
Anexo UI/UX    = cómo presentarlo, operarlo y validarlo en pantalla
Figma actual   = referencia de identidad, no autoridad sobre datos incorrectos
```
