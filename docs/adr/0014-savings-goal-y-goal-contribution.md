# ADR-0014: Metas de ahorro con ledger de aportes auditable

- **Estado**: aceptada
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
