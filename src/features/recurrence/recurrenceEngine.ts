import { RecurrenceRule } from "../../models/Bill";
import { dateKeyInTimeZone } from "../../utils";

export type RecurrenceEditScope = "onlyFuture" | "alsoNext";

// Plan §8.4: "RecurringRule conserva una plantilla y genera ocurrencias
// pendientes idempotentes... identificadores deterministas por regla y
// fecha para no duplicar." Un solo motor puro, compartido por los dos
// consumidores del plan (BillOccurrence para obligaciones, RecurringOccurrence
// para ingresos/gastos que no son facturas, plan §8.4) porque ambos leen la
// misma forma `RecurrenceRule` (Bill.ts) — `Bill.recurrence` la embebe,
// `RecurringRule` (nueva colección) la contiene igual, ver models/Bill.ts.
//
// Sin librería de fechas en el proyecto (mismo criterio que
// features/bills/billInvariants.ts): la aritmética de calendario (sumar
// días/meses/años, hallar el día de la semana) se hace sobre componentes
// civiles (año/mes/día/hora/min/seg) usando Date.UTC como "pizarra neutra"
// — nunca representa un instante real hasta que zonedComponentsToUtc lo
// convierte usando la zona horaria del ESPACIO (plan §9.1: "las fechas de
// periodo se calculan en la zona horaria del espacio, no con el huso local
// implícito del dispositivo"). Esto es lo que hace segura la generación
// frente a un cambio de horario (DST): la cierre de S-07.1 exige probarlo
// explícitamente con una zona horaria que sí lo tenga (el proyecto real solo
// usa America/Bogota, sin DST, pero el motor no puede asumir eso).

interface CivilComponents {
  year: number;
  month: number; // 0-11
  day: number;
  hour: number;
  minute: number;
  second: number;
  ms: number;
}

const partsToRecord = (parts: Intl.DateTimeFormatPart[]): Record<string, string> =>
  parts.reduce<Record<string, string>>((acc, part) => {
    if (part.type !== "literal") acc[part.type] = part.value;
    return acc;
  }, {});

const CIVIL_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
};

// Componentes de pared (wall-clock) de `date` tal como se ven en `timezone`.
const civilComponentsInTimeZone = (date: Date, timezone: string): CivilComponents => {
  const formatter = new Intl.DateTimeFormat("en-US", { ...CIVIL_FORMAT_OPTIONS, timeZone: timezone });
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
const timeZoneOffsetMinutes = (date: Date, timezone: string): number => {
  const components = civilComponentsInTimeZone(date, timezone);
  const asUtc = Date.UTC(
    components.year,
    components.month,
    components.day,
    components.hour,
    components.minute,
    components.second,
    components.ms
  );
  return (asUtc - date.getTime()) / 60000;
};

// Inverso de civilComponentsInTimeZone: dados componentes de pared que
// deben leerse en `timezone`, halla el instante UTC real que produce esa
// lectura. Sin librería de fechas, JS no ofrece esta conversión directa —
// se resuelve por aproximación sucesiva: una primera adivinanza tratando
// los componentes como UTC, corregida por el offset real de la zona en ese
// instante; se repite hasta que el offset deja de cambiar (a lo sumo un par
// de vueltas, salvo justo en el instante de un cambio de horario).
const zonedComponentsToUtc = (components: CivilComponents, timezone: string): Date => {
  const naiveUtcMs = Date.UTC(
    components.year,
    components.month,
    components.day,
    components.hour,
    components.minute,
    components.second,
    components.ms
  );
  let offset = timeZoneOffsetMinutes(new Date(naiveUtcMs), timezone);
  let result = new Date(naiveUtcMs - offset * 60000);
  for (let i = 0; i < 3; i += 1) {
    const nextOffset = timeZoneOffsetMinutes(result, timezone);
    if (nextOffset === offset) break;
    offset = nextOffset;
    result = new Date(naiveUtcMs - offset * 60000);
  }
  return result;
};

// Suma días de calendario a componentes civiles usando aritmética pura de
// fecha (Date.UTC como pizarra neutra, nunca un instante real) — por eso es
// segura frente a DST: no hay zona horaria involucrada en este paso.
const addDaysToComponents = (components: CivilComponents, days: number): CivilComponents => {
  const base = new Date(
    Date.UTC(
      components.year,
      components.month,
      components.day,
      components.hour,
      components.minute,
      components.second,
      components.ms
    )
  );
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

const addMonthsToComponents = (components: CivilComponents, months: number): CivilComponents => {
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
const lastDayOfMonth = (year: number, month0: number): number =>
  new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();

const clampDay = (year: number, month0: number, day: number): number =>
  Math.min(day, lastDayOfMonth(year, month0));

// Día de la semana (0 domingo … 6 sábado, misma convención que
// Date.getDay()/converters/bill.ts) de una fecha de calendario pura, sin
// componente horario ni zona.
const weekdayOfComponents = (components: CivilComponents): number =>
  new Date(Date.UTC(components.year, components.month, components.day)).getUTCDay();

export interface RecurrenceGenerationParams {
  /** Zona horaria del espacio (plan §9.1) — nunca la del dispositivo. */
  timezone: string;
  /** Ninguna ocurrencia se genera después de este instante. */
  horizonEnd: Date;
}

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
export const computeRecurrenceOccurrenceDates = (
  rule: RecurrenceRule,
  params: RecurrenceGenerationParams
): Date[] => {
  const { timezone, horizonEnd } = params;
  const anchor = civilComponentsInTimeZone(rule.startsAt, timezone);
  const results: Date[] = [];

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
    let candidateComponents: CivilComponents;

    if (rule.frequency === "weekly") {
      candidateComponents = addDaysToComponents(weeklyAnchor, cycle * rule.interval * 7);
    } else if (rule.frequency === "monthly") {
      const targetMonth = addMonthsToComponents(anchor, cycle * rule.interval);
      const day = rule.dayOfMonth ?? anchor.day;
      candidateComponents = { ...targetMonth, day: clampDay(targetMonth.year, targetMonth.month, day) };
    } else {
      const year = anchor.year + cycle * rule.interval;
      candidateComponents = { ...anchor, year, day: clampDay(year, anchor.month, anchor.day) };
    }

    const candidateDate = zonedComponentsToUtc(candidateComponents, timezone);

    if (candidateDate > horizonEnd) break;
    if (rule.endsAt && candidateDate > rule.endsAt) break;

    if (candidateDate >= rule.startsAt) {
      if (rule.count != null && results.length >= rule.count) break;
      results.push(candidateDate);
    }
  }

  return results;
};

// Id determinista por regla y fecha (plan §8.4) — la clave de calendario se
// calcula en la zona horaria del ESPACIO, no la del dispositivo (mismo
// criterio que deriveBillOccurrenceEffectiveStatus), así que dos
// materializaciones del mismo ciclo, aunque corran en dispositivos con
// husos distintos, producen el mismo id y nunca duplican el documento.
export const buildRecurrenceOccurrenceId = (
  parentId: string,
  date: Date,
  timezone: string
): string => `${parentId}_${dateKeyInTimeZone(date, timezone)}`;
