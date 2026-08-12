# ADR-0005: Space con tipos personal/household/group y roles owner/editor/viewer; moneda y zona horaria fijas al crear

- **Estado**: aceptada
- **Fecha**: 2026-08-12
- **Sesión**: S-04.0

## Contexto

Plan §8.9 fija: *"Introducir `Space` con tipos `personal`, `household` y
después `group`... Todo usuario recibe un espacio personal al registrarse o
migrar. Roles: `owner`, `editor`, `viewer`."* §9 declara los modelos
`Space` (`type`, `baseCurrency`, `timezone`, `ownerId`) y `SpaceMember`
(`uid`, `role`, `displayNameSnapshot`, `joinedAt`). §10.1 fija la matriz de
permisos completa por rol. §10 fija la estructura: `users/{uid}/spaceRefs/
{spaceId}` como índice denormalizado, con la membresía autoritativa en
`spaces/{spaceId}/members/{uid}`, y exige que *"cualquier backend que acepte
una invitación debe actualizar ambos documentos de forma atómica."*

Estado real del código (2026-08-12): no existe ningún concepto de espacio
hoy. El modelo es 100% plano por usuario — las tres colecciones raíz
(`transactions`, `categories`, `payments`) se filtran únicamente por
`where("userId", "==", user.uid)` (confirmado en
[`src/services/transactions.ts`](../../src/services/transactions.ts) y
reglas equivalentes en `firestore.rules`). No hay ningún documento de
espacio, membresía ni referencia cruzada.

## Decisión

- Se adopta `Space` con `type: "personal" | "household" | "group"` y
  `SpaceMember` con `role: "owner" | "editor" | "viewer"`, tal como los
  define el plan §9, sin variación.
- Todo usuario recibe un espacio `personal` automáticamente al registrarse
  (S-04.3) o al migrar (PR-05); es su espacio por defecto y no puede
  eliminarse mientras sea el único que tiene.
- La matriz de permisos del plan §10.1 se adopta literalmente: owner y
  editor pueden crear/editar finanzas y archivar cuenta/categoría; solo
  owner invita/retira miembros, cambia roles (sin poder quitar el último
  owner) y elimina el espacio; viewer solo lee.
- **`baseCurrency` y `timezone` se fijan al crear el espacio y no son
  editables después** (decisión propia de esta ADR — el plan no lo dice
  explícitamente). Razón: cambiar la moneda base retroactivamente
  invalidaría todo monto ya persistido bajo
  [[0003-money-unidad-minima-y-exponente]] (una sola moneda por espacio);
  cambiar la zona horaria desplazaría retroactivamente los límites de
  periodo ya calculados para presupuestos y reportes (plan §9.1, §8.5). Si
  un usuario necesita otra moneda o zona horaria, crea un espacio nuevo.
- `users/{uid}/spaceRefs/{spaceId}` es un índice denormalizado de lectura;
  la membresía autoritativa vive en `spaces/{spaceId}/members/{uid}` (plan
  §10). Cualquier operación que otorgue o retire acceso (aceptar
  invitación, cambiar rol, salir del espacio) escribe ambos documentos de
  forma atómica (batch/transacción) — nunca uno sin el otro.

## Consecuencias

- S-04.3 implementa `Space`, `SpaceMember`, la creación automática del
  espacio personal, `activeSpaceId` en Zustand, y el selector de espacio en
  UI (aunque solo haya uno todavía).
- El selector de moneda de Configuración (hoy deshabilitado) pasa a
  reflejar `activeSpace.baseCurrency` en solo lectura desde S-04.3 en
  adelante; sigue sin quedar habilitado para edición.
- La invitación y gestión de miembros con roles reales es PR-11 (S-11.x);
  S-04.3 solo crea al owner (el propio usuario) como único miembro.
- Fuera de alcance de esta ADR: `household`/`group` con más de un miembro
  (PR-11) y el backend de invitaciones (plan §10.2). Esta ADR solo fija el
  modelo de un solo miembro por espacio; la colaboración multiusuario tiene
  su propia sesión y, si hace falta, su propia ADR de detalle.

## Alternativas consideradas

- **Permitir editar `baseCurrency`/`timezone` con un flujo de
  "recalcular".** Descartado por complejidad y riesgo de corromper
  históricos en silencio (recalcular montos ya publicados o desplazar
  límites de presupuesto ya cerrados). Si se prioriza en el futuro,
  requiere su propia ADR con un plan de re-denominación explícito, no una
  extensión de esta.
