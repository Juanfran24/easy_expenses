# ADR-0006: Estructura Firestore v2 por espacio; colecciones legado v1 coexisten durante la migración

- **Estado**: aceptada
- **Fecha**: 2026-08-12
- **Sesión**: S-04.0

## Contexto

Plan §10 fija el árbol de colecciones completo del modelo v2 y aclara que
`spaceRefs` es un índice denormalizado mientras la membresía autoritativa
vive en `spaces/{spaceId}/members/{uid}`. §12.3 (estrategia de cutover)
exige *"crear modelos, repositorios y reglas v2 sin cambiar la UI
productiva"* como primer paso, y mantener *"lectura legado solo durante una
ventana definida"* antes de retirar el esquema anterior. §12.1 exige que la
migración sea auditable (`legacyId`, `migratedAt`, `schemaVersion`).

Estado real del código (2026-08-12): `firebase.json`, `firestore.rules` y
`firestore.indexes.json` ya están versionados en el repo desde PR-03.
[`firestore.rules:16-40`](../../firestore.rules) define deny-by-default y
solo tres bloques `match` reales: `/transactions/{transactionId}`,
`/categories/{categoryId}`, `/payments/{paymentId}`, cada uno con
validadores de forma estrictos (`*CreateValid`/`*UpdateValid`) atados a los
campos del esquema v1 actual.
[`firestore.indexes.json`](../../firestore.indexes.json) solo indexa esas
tres colecciones raíz por `userId`. El propio comentario en
`firestore.rules:3-15` ya anticipa esta ADR: *"Money/Account/Space (PR-04
en adelante) traen su propio endurecimiento en S-04.6."* No existe hoy
ningún documento bajo `spaces/`, `users/{uid}/spaceRefs/` ni ninguna
subcolección del árbol v2.

## Decisión

Se adopta la estructura exacta de plan §10 como árbol destino:

```text
users/{uid}
users/{uid}/spaceRefs/{spaceId}

spaces/{spaceId}
spaces/{spaceId}/members/{uid}
spaces/{spaceId}/accounts/{accountId}
spaces/{spaceId}/categories/{categoryId}
spaces/{spaceId}/transactions/{transactionId}
spaces/{spaceId}/bills/{billId}
spaces/{spaceId}/billOccurrences/{occurrenceId}
spaces/{spaceId}/recurringRules/{ruleId}
spaces/{spaceId}/recurringOccurrences/{occurrenceId}
spaces/{spaceId}/budgets/{budgetId}
spaces/{spaceId}/goals/{goalId}
spaces/{spaceId}/goalContributions/{contributionId}
spaces/{spaceId}/sharedExpenses/{expenseId}
spaces/{spaceId}/sharedExpenses/{expenseId}/splits/{uid}
spaces/{spaceId}/settlements/{settlementId}

spaceInvites/{inviteId}
migrationRuns/{runId}
```

- Las colecciones raíz legado (`transactions`, `categories`, `payments`,
  ya versionadas desde PR-03) **no se tocan en esta ADR ni en S-04.6**:
  siguen sirviendo a las pantallas actuales hasta que cada una migre en su
  propio PR (transacciones y categorías en PR-05, pagos en PR-06), según la
  ventana de coexistencia de plan §12.3. `spaces/{spaceId}/categories/` es
  una colección v2 nueva con el mismo nombre pero ruta distinta a la raíz
  `categories` v1 — ambas coexisten sin conflicto mientras dure la
  migración.
- S-04.6 añade bloques `match` nuevos solo para las cuatro colecciones que
  S-04.3/S-04.4 realmente implementan en este PR: `spaces`,
  `spaces/{spaceId}/members`, `spaces/{spaceId}/accounts` y
  `spaces/{spaceId}/categories`. No se despliega a producción — destino es
  emulador y, si corresponde, staging, según la regla general de esta
  sesión y del plan §2.4.
- `schemaVersion: 2` en cada documento nuevo es el marcador explícito que
  distingue un documento v2 de cualquier resto legado, incluso si en el
  futuro compartieran nombre de colección.

## Consecuencias

- S-04.6 tiene un árbol de referencia inequívoco sin releer el plan
  completo.
- El riesgo "Reglas bloquean queries válidas" (plan §18) se mitiga
  acotando S-04.6 a las cuatro colecciones que este PR realmente
  implementa; el resto del árbol (`bills`, `budgets`, `goals`,
  `sharedExpenses`, `settlements`, `spaceInvites`) se protege en sus
  propios PRs — S-04.6 no adelanta reglas para colecciones que todavía no
  existen.
- Queda pendiente y fuera de esta ADR: el backend de invitaciones
  (`spaceInvites`, plan §10.2) y `migrationRuns` (plan §12.1) — se fijan
  cuando sus sesiones (S-05.1, PR-11) los implementen.

## Alternativas consideradas

Ninguna evaluada en esta sesión: la estructura ya viene fijada por el plan
técnico (§10) antes de esta ADR. Si en el futuro se quisiera reabrir la
decisión, corresponde una ADR nueva que reemplace explícitamente a esta
(`ADR-0006`), no una edición silenciosa.
