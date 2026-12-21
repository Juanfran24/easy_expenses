const partsToRecord = (parts) => parts.reduce((acc, part) => {
    if (part.type !== "literal")
        acc[part.type] = part.value;
    return acc;
}, {});
const CIVIL_FORMAT_OPTIONS = {
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
};
// Componentes de pared (wall-clock) de `date` tal como se ven en `timezone`.
const civilComponentsInTimeZone = (date, timezone) => {
    const formatter = new globalThis.Intl.DateTimeFormat("en-US", { ...CIVIL_FORMAT_OPTIONS, timeZone: timezone });
    const parts = partsToRecord(formatter.formatToParts(date));
    return {
        year: Number(parts.year),
        month: Number(parts.month) - 1,
        day: Number(parts.day),
        hour: Number(parts.hour),
        minute: Number(parts.minute),
        second: Number(parts.second),
        ms: date.getMilliseconds(),
    };
};
// Offset (minutos) entre UTC y `timezone` en el instante `date`: la
// diferencia entre cómo se leen sus componentes en esa zona (tratados como
// si fueran UTC) y el instante real.
const timeZoneOffsetMinutes = (date, timezone) => {
    const components = civilComponentsInTimeZone(date, timezone);
    const asUtc = Date.UTC(components.year, components.month, components.day, components.hour, components.minute, components.second, components.ms);
    return (asUtc - date.getTime()) / 60000;
};
// Inverso de civilComponentsInTimeZone: dados componentes de pared que
// deben leerse en `timezone`, halla el instante UTC real que produce esa
// lectura. Sin librería de fechas, JS no ofrece esta conversión directa —
// se resuelve por aproximación sucesiva: una primera adivinanza tratando
// los componentes como UTC, corregida por el offset real de la zona en ese
// instante; se repite hasta que el offset deja de cambiar (a lo sumo un par
// de vueltas, salvo justo en el instante de un cambio de horario).
const zonedComponentsToUtc = (components, timezone) => {
    const naiveUtcMs = Date.UTC(components.year, components.month, components.day, components.hour, components.minute, components.second, components.ms);
    let offset = timeZoneOffsetMinutes(new Date(naiveUtcMs), timezone);
    let result = new Date(naiveUtcMs - offset * 60000);
    for (let i = 0; i < 3; i += 1) {
        const nextOffset = timeZoneOffsetMinutes(result, timezone);
        if (nextOffset === offset)
            break;
        offset = nextOffset;
        result = new Date(naiveUtcMs - offset * 60000);
    }
    if (result.getTime() + timeZoneOffsetMinutes(result, timezone) * 60000 === naiveUtcMs) return result;

    // En una hora inexistente, aplicar el offset previo al salto. Así
    // 00:30 pasa a 01:30 del mismo día, en vez de 23:30 del día anterior.
    const previousOffset = timeZoneOffsetMinutes(new Date(naiveUtcMs - 86400000), timezone);
    return new Date(naiveUtcMs - previousOffset * 60000);
};

function combineDateAndTimeInZone(date, time, timezone) {
    const { year, month, day } = civilComponentsInTimeZone(date, timezone);
    return zonedComponentsToUtc({ ...civilComponentsInTimeZone(time, timezone), year, month, day }, timezone);
}
// Suma días de calendario a componentes civiles usando aritmética pura de
// fecha (Date.UTC como pizarra neutra, nunca un instante real) — por eso es
// segura frente a DST: no hay zona horaria involucrada en este paso.
const addDaysToComponents = (components, days) => {
    const base = new Date(Date.UTC(components.year, components.month, components.day, components.hour, components.minute, components.second, components.ms));
    base.setUTCDate(base.getUTCDate() + days);
    return {
        year: base.getUTCFullYear(),
        month: base.getUTCMonth(),
        day: base.getUTCDate(),
        hour: base.getUTCHours(),
        minute: base.getUTCMinutes(),
        second: base.getUTCSeconds(),
        ms: base.getUTCMilliseconds(),
    };
};
const addMonthsToComponents = (components, months) => {
    const totalMonths = components.month + months;
    const year = components.year + Math.floor(totalMonths / 12);
    const month = ((totalMonths % 12) + 12) % 12;
    return { ...components, year, month };
};
// Último día válido de year/month0 — resuelve el caso "días 28-31" (cierre
// de S-07.1): un `dayOfMonth`/día de ancla que no existe en un mes más
// corto (30, 29 o 28 días) se recorta al último día real de ESE mes, sin
// desplazar la serie a meses siguientes (mismo criterio que la mayoría de
// calendarios: el 31 de enero mensual cae el 28/29 de febrero, y vuelve al
// 31 en marzo — no se queda "atascado" en 28).
const lastDayOfMonth = (year, month0) => new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
const clampDay = (year, month0, day) => Math.min(day, lastDayOfMonth(year, month0));
// Día de la semana (0 domingo … 6 sábado, misma convención que
// Date.getDay()/converters/bill.ts) de una fecha de calendario pura, sin
// componente horario ni zona.
const weekdayOfComponents = (components) => new Date(Date.UTC(components.year, components.month, components.day)).getUTCDay();
// Límite defensivo de vueltas del generador (una `RecurringRule` semanal
// sin `endsAt` ni `count` avanza una vez por semana hasta el horizonte, muy
// por debajo de este límite) — evita un bucle infinito ante una regla
// corrupta que ninguna invariante haya atrapado antes.
const MAX_ITERATIONS = 2000;
// Genera las fechas de ocurrencia de `rule` desde su `startsAt` hasta el
// primero de: `horizonEnd`, `rule.endsAt` o `rule.count` ocurrencias.
// **Idempotente por construcción**: es una función pura que siempre deriva
// la misma serie completa a partir de `rule` — ejecutarla varias veces
// nunca cambia el resultado (plan §8.4: "ejecutar la regla varias veces no
// duplica ocurrencias"). La deduplicación real contra lo ya materializado
// es responsabilidad del llamador (features/recurrence/materializeBill
// Occurrences.ts, materializeRecurringOccurrences.ts), comparando estas
// fechas contra las ocurrencias ya persistidas.
const computeRecurrenceOccurrenceDates = (rule, params) => {
    const { timezone, horizonEnd } = params;
    const anchor = civilComponentsInTimeZone(rule.startsAt, timezone);
    const results = [];
    // Para "weekly", el ancla real de la serie es la primera fecha >= startsAt
    // cuyo día de la semana sea `rule.weekday` (si no se fija, se repite el
    // propio día de startsAt) — el usuario elige el día de la semana de forma
    // independiente en el formulario (CreateBillV2), no necesariamente igual
    // al de `dueAt`/`startsAt` (anexo/CreateBillV2#WEEKDAY_OPTIONS).
    let weeklyAnchor = anchor;
    if (rule.frequency === "weekly" && rule.weekday !== undefined) {
        const startWeekday = weekdayOfComponents(anchor);
        const diffDays = (rule.weekday - startWeekday + 7) % 7;
        weeklyAnchor = addDaysToComponents(anchor, diffDays);
    }
    for (let cycle = 0; cycle < MAX_ITERATIONS; cycle += 1) {
        let candidateComponents;
        if (rule.frequency === "weekly") {
            candidateComponents = addDaysToComponents(weeklyAnchor, cycle * rule.interval * 7);
        }
        else if (rule.frequency === "monthly") {
            const targetMonth = addMonthsToComponents(anchor, cycle * rule.interval);
            const day = rule.dayOfMonth ?? anchor.day;
            candidateComponents = { ...targetMonth, day: clampDay(targetMonth.year, targetMonth.month, day) };
        }
        else {
            const year = anchor.year + cycle * rule.interval;
            candidateComponents = { ...anchor, year, day: clampDay(year, anchor.month, anchor.day) };
        }
        const candidateDate = zonedComponentsToUtc(candidateComponents, timezone);
        if (candidateDate > horizonEnd)
            break;
        if (rule.endsAt && candidateDate > rule.endsAt)
            break;
        if (candidateDate >= rule.startsAt) {
            if (rule.count != null && results.length >= rule.count)
                break;
            results.push(candidateDate);
        }
    }
    return results;
};
module.exports = { computeRecurrenceOccurrenceDates, combineDateAndTimeInZone, zonedComponentsToUtc, civilComponentsInTimeZone };
