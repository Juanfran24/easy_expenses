# ADR-0014: Metas de ahorro con ledger de aportes auditable

- **Estado**: aceptada; los puntos sobre borrar aportes, revisados el 2026-12-24 (ver al final)
- **Fecha**: 2026-08-18
- **Sesión**: S-10.3 / U-10.3

## Contexto

El plan §9 declara `SavingsGoal`, pero no incluye `icon`/`color` ni define la forma del documento en `spaces/{spaceId}/goalContributions`. A la vez, el plan §8.8 y la ficha S-10.3 exigen color e icono, progreso auditable sin duplicar dinero, aportes explícitos y transferencias reales hacia una cuenta vinculada. El anexo visual también define `GoalCard` como componente financiero.

## Decisión

1. `SavingsGoal` incorpora `icon` y `color` como strings requeridos, siguiendo el patrón de `SpaceCategory` documentado en ADR-0008.
2. `GoalContribution` es un ledger append-only con `source: "transfer" | "manual"`. Una entrada manual registra progreso auditable sin tocar saldos; una entrada transfer referencia obligatoriamente la transacción y la cuenta de origen.
3. `contributeToGoal` escribe la `FinanceTransaction` de transferencia y el `GoalContribution` en un único `writeBatch`, con el mismo criterio de atomicidad de `payBillOccurrence`. El mismo batch completa automáticamente la meta cuando corresponde.
4. La meta prioritaria se elige entre metas activas por menor monto restante; los empates se resuelven por fecha objetivo más próxima (sin fecha al final) y luego por creación más antigua. El algoritmo vive en `priorityGoalSelector.ts`, un selector puro reutilizado por Home.

## Consecuencias

- El progreso se deriva siempre del ledger y nunca de un contador mutable en la meta.
- El saldo real sigue derivándose únicamente de transacciones; un aporte manual no representa movimiento de dinero.
- Borrar una meta no borra contribuciones ni transacciones históricas, que permanecen auditables aunque su `goalId` quede huérfano.
- Los aportes no admiten update ni delete en reglas de Firestore.

## Alternativas consideradas

- Guardar un acumulado en `SavingsGoal`: descartado porque duplicaría el ledger y permitiría divergencias.
- Representar todo aporte como transacción: descartado porque el aporte manual existe precisamente para registrar progreso que no pasó por una transferencia modelada.
- Elegir la meta prioritaria directamente en `HomeV2`: descartado para mantener la regla de negocio reusable y comprobable sin UI.

## Revisión del 2026-12-24: un aporte se puede deshacer

**Por qué.** Un aporte equivocado no tenía arreglo: las reglas prohibían borrarlo. Además, si se anulaba desde Movimientos la transferencia que lo creó, el dinero volvía a la cuenta y la meta lo seguía contando.

**Qué cambia.**

1. Un aporte sigue sin poder modificarse, pero quien edita el espacio puede borrarlo. Si vino de una transferencia, las reglas solo lo permiten cuando esa transferencia queda anulada en la misma operación o ya lo estaba.
2. `undoGoalContribution` borra el aporte y anula su transferencia en una sola transacción. Si el aporte ya no existe, termina sin escribir nada.
3. Anular la transferencia desde Movimientos hace lo mismo. El aporte se busca por `transactionId`, solo en transferencias.
4. Una meta `completed` vuelve a `active` si el resto de aportes no alcanza el objetivo. Las pausadas y archivadas conservan su estado.
5. No se pueden editar el importe, el tipo ni las cuentas de una transferencia ligada a un aporte, porque dejarían de coincidir con él. La fecha y la nota sí.

**Qué se conserva.** El progreso se sigue calculando desde los aportes, sin acumulados. La transferencia anulada permanece en el historial; de un aporte manual deshecho no queda rastro, porque nunca movió dinero.

**Límite.** Las reglas no pueden buscar aportes, así que no impiden que un cliente modificado anule la transferencia sin borrar el aporte. La app lo hace siempre en la misma operación, y deshacer el aporte después lo corrige.
