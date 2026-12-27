import { Bill } from "../../models/Bill";
import {
  materializeBillOccurrences,
  planBillOccurrenceMaterialization,
  planBillOccurrenceReconciliation,
  reconcileBillOccurrencesOnEdit,
} from "./materializeBillOccurrences";
import {
  createMissingBillOccurrences,
  listBillOccurrences,
  removeScheduledBillOccurrences,
} from "../../data/firebase/repositories/billOccurrencesRepository";

jest.mock("../../data/firebase/repositories/billOccurrencesRepository", () => ({
  createMissingBillOccurrences: jest.fn(),
  listBillOccurrences: jest.fn(),
  removeScheduledBillOccurrences: jest.fn(),
}));

const mockedListBillOccurrences = listBillOccurrences as jest.Mock;
const mockedCreateMissing = createMissingBillOccurrences as jest.Mock;
const mockedRemove = removeScheduledBillOccurrences as jest.Mock;

beforeEach(() => {
  mockedListBillOccurrences.mockReset();
  mockedCreateMissing.mockReset();
  mockedRemove.mockReset().mockResolvedValue([]);
});

describe("planBillOccurrenceReconciliation", () => {
  const now = new Date("2026-01-14T15:00:00.000Z");
  const newRecurrence = {
    frequency: "monthly" as const,
    interval: 1,
    dayOfMonth: 20,
    startsAt: new Date("2026-01-20T15:00:00.000Z"),
    endsAt: null,
    count: null,
  };
  const scheduled = [
    { id: "occ-nearest", dueAt: new Date("2026-01-15T15:00:00.000Z") },
    { id: "occ-stale", dueAt: new Date("2026-02-15T15:00:00.000Z") },
    { id: "occ-valid", dueAt: new Date("2026-02-20T15:00:00.000Z") },
  ];

  it("onlyFuture conserva solo la ocurrencia más próxima y cancela las posteriores obsoletas", () => {
    const stale = planBillOccurrenceReconciliation(billBase, newRecurrence, scheduled, {
      now,
      horizonEnd: new Date("2026-04-01T00:00:00.000Z"),
      scope: "onlyFuture",
    });

    expect(stale).toEqual([scheduled[1]]);
  });

  it("alsoNext incluye la ocurrencia más próxima en la reconciliación", () => {
    const stale = planBillOccurrenceReconciliation(billBase, newRecurrence, scheduled, {
      now,
      horizonEnd: new Date("2026-04-01T00:00:00.000Z"),
      scope: "alsoNext",
    });

    expect(stale).toEqual([scheduled[0], scheduled[1]]);
  });

  it.each([
    ["alsoNext", ["mañana", "marzo"]],
    ["onlyFuture", ["marzo"]],
  ] as const)("con %s nunca quita lo que vence hoy o antes en la zona del pago, ni cuenta como el siguiente", (scope, expected) => {
    const stale = planBillOccurrenceReconciliation(billBase, newRecurrence, [
      { id: "atrasada", dueAt: new Date("2026-01-02T15:00:00.000Z") },
      // En UTC ya es el 16, pero en Bogotá sigue siendo hoy.
      { id: "hoy", dueAt: new Date("2026-01-16T04:00:00.000Z") },
      { id: "mañana", dueAt: new Date("2026-01-16T15:00:00.000Z") },
      { id: "marzo", dueAt: new Date("2026-03-15T15:00:00.000Z") },
    ], { now: new Date("2026-01-15T14:00:00.000Z"), horizonEnd: new Date("2026-04-01T00:00:00.000Z"), scope });

    expect(stale.map(({ id }) => id)).toEqual(expected);
  });

  it("conserva una cuota movida mientras su fecha original siga en la serie, y no juzga lo que está más allá del horizonte", () => {
    const stale = planBillOccurrenceReconciliation(billBase, newRecurrence, [
      { id: "movida", dueAt: new Date("2026-02-23T15:00:00.000Z"), cycleDueAt: new Date("2026-02-20T15:00:00.000Z") },
      { id: "lejana", dueAt: new Date("2026-06-20T15:00:00.000Z") },
    ], { now, horizonEnd: new Date("2026-04-01T00:00:00.000Z"), scope: "alsoNext" });

    expect(stale).toEqual([]);
  });

  it("excluye la ocurrencia editada y solo quita las programadas obsoletas", async () => {
    jest.useFakeTimers({ now });
    mockedListBillOccurrences.mockResolvedValue([
      { ...scheduled[0], status: "scheduled" },
      { ...scheduled[1], status: "scheduled" },
      { id: "occ-paid", dueAt: scheduled[2].dueAt, status: "paid" },
    ]);
    await reconcileBillOccurrencesOnEdit(
      "space-1",
      { id: "bill-1", timezone: "America/Bogota" },
      {
        newRecurrence,
        scope: "alsoNext",
        excludeOccurrenceId: "occ-nearest",
        horizonDays: 36_500,
      }
    );

    jest.useRealTimers();
    expect(mockedRemove).toHaveBeenCalledTimes(1);
    expect(mockedRemove).toHaveBeenCalledWith("space-1", ["occ-stale"]);
  });
});

const billBase = {
  id: "bill-1",
  timezone: "America/Bogota",
  defaultAmountMinor: 50_000,
};

describe("planBillOccurrenceMaterialization", () => {
  it("no recrea la fecha original de una cuota que se movió de día", () => {
    const planned = planBillOccurrenceMaterialization({
      ...billBase,
      recurrence: { frequency: "monthly", interval: 1, dayOfMonth: 5, startsAt: new Date("2026-01-05T15:00:00.000Z"), endsAt: null, count: null },
    }, [
      { dueAt: new Date("2026-01-08T15:00:00.000Z"), cycleDueAt: new Date("2026-01-05T15:00:00.000Z") },
    ], { horizonEnd: new Date("2026-02-28T00:00:00.000Z") });

    expect(planned.map(({ id }) => id)).toEqual(["bill-1_2026-02-05"]);
  });

  it("no genera nada si la obligación no tiene recurrencia", () => {
    const plan = planBillOccurrenceMaterialization(
      { ...billBase, recurrence: null },
      [],
      { horizonEnd: new Date("2027-01-01") }
    );
    expect(plan).toEqual([]);
  });

  it("genera candidatos con id determinista para fechas sin ocurrencia existente", () => {
    const bill = {
      ...billBase,
      recurrence: {
        frequency: "monthly" as const,
        interval: 1,
        dayOfMonth: 15,
        startsAt: new Date("2026-01-15T15:00:00.000Z"),
        endsAt: null,
        count: null,
      },
    };

    const plan = planBillOccurrenceMaterialization(bill, [], {
      horizonEnd: new Date("2026-04-01T00:00:00Z"),
    });

    expect(plan).toHaveLength(3); // ene, feb, mar
    expect(plan[0]).toMatchObject({ billId: "bill-1", amountMinor: 50_000 });
    expect(plan[0].id).toBe("bill-1_2026-01-15");
    expect(plan[1].id).toBe("bill-1_2026-02-15");
  });

  it("no duplica la fecha ya cubierta por la primera ocurrencia creada a mano (id aleatorio, misma fecha)", () => {
    const startsAt = new Date("2026-01-15T15:00:00.000Z");
    const bill = {
      ...billBase,
      recurrence: {
        frequency: "monthly" as const,
        interval: 1,
        dayOfMonth: 15,
        startsAt,
        endsAt: null,
        count: null,
      },
    };
    // Ocurrencia con id aleatorio (creada por CreateBillV2), misma fecha que
    // el primer cálculo del generador (startsAt).
    const existing = [{ dueAt: startsAt }];

    const plan = planBillOccurrenceMaterialization(bill, existing, {
      horizonEnd: new Date("2026-04-01T00:00:00Z"),
    });

    expect(plan).toHaveLength(2); // feb y mar; enero ya existe
    expect(plan.every((c) => c.dueAt > startsAt)).toBe(true);
  });

  it("ejecutar el plan dos veces sobre el mismo estado produce el mismo resultado (idempotente)", () => {
    const bill = {
      ...billBase,
      recurrence: {
        frequency: "weekly" as const,
        interval: 1,
        weekday: 3,
        startsAt: new Date("2026-01-07T13:00:00.000Z"),
        endsAt: null,
        count: null,
      },
    };
    const params = { horizonEnd: new Date("2026-02-01T00:00:00Z") };

    const first = planBillOccurrenceMaterialization(bill, [], params);
    const second = planBillOccurrenceMaterialization(bill, [], params);

    expect(first).toEqual(second);
  });
});

describe("materializeBillOccurrences", () => {
  const recurringBill: Bill = {
    id: "bill-1",
    name: "Arriendo",
    defaultAmountMinor: 50_000,
    currency: "COP",
    categoryId: "cat-1",
    defaultAccountId: null,
    recurrence: {
      frequency: "monthly",
      interval: 1,
      dayOfMonth: 15,
      startsAt: new Date("2026-01-15T15:00:00.000Z"),
      endsAt: null,
      count: null,
    },
    reminderOffsetsDays: [],
    timezone: "America/Bogota",
    active: true,
    createdBy: "u1",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    schemaVersion: 2,
  };

  it("no consulta ni escribe nada si la obligación no tiene recurrencia", async () => {
    const bill: Bill = { ...recurringBill, recurrence: null };
    const result = await materializeBillOccurrences("space-1", bill);

    expect(result).toEqual([]);
    expect(mockedListBillOccurrences).not.toHaveBeenCalled();
    expect(mockedCreateMissing).not.toHaveBeenCalled();
  });

  it("no genera ocurrencias para una obligación inactiva", async () => {
    const bill: Bill = { ...recurringBill, active: false };
    const result = await materializeBillOccurrences("space-1", bill);

    expect(result).toEqual([]);
    expect(mockedListBillOccurrences).not.toHaveBeenCalled();
  });

  it("detener la obligación no crea ni muta ocurrencias scheduled/paid existentes", async () => {
    const persisted = [
      { id: "occ-scheduled", status: "scheduled", dueAt: new Date("2026-09-15") },
      {
        id: "occ-paid",
        status: "paid",
        dueAt: new Date("2026-08-15"),
        paidAt: new Date("2026-08-14"),
        linkedTransactionId: "tx-1",
      },
    ];
    const before = persisted.map((occurrence) => ({ ...occurrence }));
    mockedListBillOccurrences.mockResolvedValue(persisted);

    const result = await materializeBillOccurrences("space-1", {
      ...recurringBill,
      active: false,
    });
    const readBack = persisted.map((occurrence) => ({ ...occurrence }));

    expect(result).toEqual([]);
    expect(mockedCreateMissing).not.toHaveBeenCalled();
    expect(mockedRemove).not.toHaveBeenCalled();
    expect(readBack).toEqual(before);
    expect(readBack[1]).toEqual(before[1]);
  });

  // El repositorio planifica con la obligación que lee en su transacción.
  const createFrom = (stored: Bill) =>
    mockedCreateMissing.mockImplementation(async (_spaceId, _billId, plan) => plan(stored));

  it("crea solo las ocurrencias faltantes dentro del horizonte", async () => {
    mockedListBillOccurrences.mockResolvedValue([]);
    createFrom(recurringBill);

    const result = await materializeBillOccurrences("space-1", recurringBill, 60);

    expect(mockedListBillOccurrences).toHaveBeenCalledWith("space-1", "bill-1");
    expect(mockedCreateMissing).toHaveBeenCalledWith("space-1", "bill-1", expect.any(Function));
    expect(result.length).toBeGreaterThan(0);
  });

  it("si la regla cambió mientras tanto, genera las fechas de la vigente y no las de la que tenía en memoria", async () => {
    mockedListBillOccurrences.mockResolvedValue([]);
    createFrom({ ...recurringBill, defaultAmountMinor: 60_000, recurrence: { ...recurringBill.recurrence!, dayOfMonth: 20 } });

    const result = await materializeBillOccurrences("space-1", recurringBill, 60);

    expect(result.length).toBeGreaterThan(0);
    expect(result.every(({ id, amountMinor }) => id.endsWith("-20") && amountMinor === 60_000)).toBe(true);
  });

  it("una fecha omitida no se vuelve a crear", async () => {
    mockedListBillOccurrences.mockResolvedValue([]);
    createFrom(recurringBill);
    const all = await materializeBillOccurrences("space-1", recurringBill, 60);
    const [omitted] = all;
    mockedListBillOccurrences.mockResolvedValue([{ dueAt: omitted.dueAt, status: "skipped" }]);

    const result = await materializeBillOccurrences("space-1", recurringBill, 60);

    expect(result.map(({ id }) => id)).toEqual(all.slice(1).map(({ id }) => id));
  });

  it("ejecutar la materialización dos veces no duplica: la segunda vez no hay nada nuevo que crear", async () => {
    // Primera corrida: no hay ocurrencias, se generan candidatos.
    mockedListBillOccurrences.mockResolvedValueOnce([]);
    createFrom(recurringBill);
    const firstRun = await materializeBillOccurrences("space-1", recurringBill, 60);
    expect(firstRun.length).toBeGreaterThan(0);

    // Segunda corrida: ahora el repositorio "ya tiene" esas ocurrencias.
    mockedListBillOccurrences.mockResolvedValueOnce(
      firstRun.map((occurrence) => ({ dueAt: occurrence.dueAt }))
    );
    mockedCreateMissing.mockClear();
    const secondRun = await materializeBillOccurrences("space-1", recurringBill, 60);

    expect(secondRun).toEqual([]);
    expect(mockedCreateMissing).not.toHaveBeenCalled();
  });
});
