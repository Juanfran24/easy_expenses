import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import {
  BILL_GROUP_ORDER,
  BILL_GROUP_LABELS,
  groupBillOccurrences,
  joinBillOccurrencesWithBills,
} from "./billGrouping";

const bill = (overrides: Partial<Bill> = {}): Bill => ({
  id: "bill-1",
  name: "Arriendo",
  defaultAmountMinor: 1_500_000,
  currency: "COP",
  categoryId: "cat-rent",
  defaultAccountId: "acc-1",
  recurrence: null,
  reminderOffsetsDays: [],
  timezone: "America/Bogota",
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const occurrence = (overrides: Partial<BillOccurrence> = {}): BillOccurrence => ({
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-14T12:00:00Z"),
  amountMinor: 1_500_000,
  status: "scheduled",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const TZ = "America/Bogota";
// Mediodía UTC = 07:00 en America/Bogota (UTC-5) del mismo día calendario.
const NOW = new Date("2026-08-14T12:00:00Z");

describe("joinBillOccurrencesWithBills", () => {
  it("añade nombre, moneda, categoría, cuenta y estado efectivo de su Bill", () => {
    const [joined] = joinBillOccurrencesWithBills(
      [occurrence({ dueAt: NOW })],
      [bill()],
      TZ,
      NOW
    );

    expect(joined).toMatchObject({
      billName: "Arriendo",
      currency: "COP",
      categoryId: "cat-rent",
      defaultAccountId: "acc-1",
      effectiveStatus: "due",
    });
  });

  it("descarta una ocurrencia cuyo Bill todavía no cargó (carrera de queries independientes)", () => {
    const joined = joinBillOccurrencesWithBills(
      [occurrence({ billId: "bill-huerfana" })],
      [bill()],
      TZ,
      NOW
    );

    expect(joined).toHaveLength(0);
  });

  it("una ocurrencia pagada conserva su estado persistido sin importar dueAt", () => {
    const [joined] = joinBillOccurrencesWithBills(
      [occurrence({ status: "paid", dueAt: new Date("2020-01-01") })],
      [bill()],
      TZ,
      NOW
    );

    expect(joined.effectiveStatus).toBe("paid");
  });

  it("compara el día calendario en la zona horaria del espacio, no en UTC", () => {
    // 2026-08-14T23:30:00-05:00 (Bogotá) = 2026-08-15T04:30:00Z: mismo
    // instante cae en días UTC distintos según se mire con o sin timezone.
    const dueLateInBogota = new Date("2026-08-15T04:30:00Z");
    const nowInBogota = new Date("2026-08-14T23:00:00-05:00");

    const [joined] = joinBillOccurrencesWithBills(
      [occurrence({ dueAt: dueLateInBogota })],
      [bill()],
      TZ,
      nowInBogota
    );

    // En Bogotá ambos instantes caen el 14 de agosto: "due" (vence hoy), no
    // "scheduled" (que sería el resultado de comparar en UTC puro, donde
    // dueAt ya cayó el día 15).
    expect(joined.effectiveStatus).toBe("due");
  });
});

describe("groupBillOccurrences", () => {
  it("asigna cada ocurrencia al grupo de su estado efectivo", () => {
    const overdue = occurrence({ id: "occ-overdue", dueAt: new Date("2026-08-10T12:00:00Z") });
    const due = occurrence({ id: "occ-due", dueAt: NOW });
    const scheduled = occurrence({ id: "occ-scheduled", dueAt: new Date("2026-08-20T12:00:00Z") });
    const paid = occurrence({ id: "occ-paid", status: "paid", paidAt: NOW });
    const skipped = occurrence({ id: "occ-skipped", status: "skipped" });

    const joined = joinBillOccurrencesWithBills(
      [overdue, due, scheduled, paid, skipped],
      [bill()],
      TZ,
      NOW
    );
    const groups = groupBillOccurrences(joined);

    expect(groups.overdue.map((o) => o.id)).toEqual(["occ-overdue"]);
    expect(groups.due.map((o) => o.id)).toEqual(["occ-due"]);
    expect(groups.scheduled.map((o) => o.id)).toEqual(["occ-scheduled"]);
    expect(groups.paid.map((o) => o.id)).toEqual(["occ-paid"]);
    expect(groups.skipped.map((o) => o.id)).toEqual(["occ-skipped"]);
  });

  it("ordena cada grupo por dueAt ascendente (la más próxima primero)", () => {
    const later = occurrence({ id: "occ-later", dueAt: new Date("2026-09-01T12:00:00Z") });
    const sooner = occurrence({ id: "occ-sooner", dueAt: new Date("2026-08-20T12:00:00Z") });

    const joined = joinBillOccurrencesWithBills([later, sooner], [bill()], TZ, NOW);
    const groups = groupBillOccurrences(joined);

    expect(groups.scheduled.map((o) => o.id)).toEqual(["occ-sooner", "occ-later"]);
  });

  it("un grupo sin ocurrencias queda como arreglo vacío, no undefined", () => {
    const groups = groupBillOccurrences([]);

    BILL_GROUP_ORDER.forEach((key) => {
      expect(groups[key]).toEqual([]);
    });
  });
});

describe("BILL_GROUP_ORDER / BILL_GROUP_LABELS", () => {
  it("cubre los 5 grupos de la pantalla en el orden del anexo §8.5", () => {
    expect(BILL_GROUP_ORDER).toEqual(["overdue", "due", "scheduled", "paid", "skipped"]);
    expect(BILL_GROUP_LABELS).toEqual({
      overdue: "Vencidas",
      due: "Próximas",
      scheduled: "Futuras",
      paid: "Pagadas",
      skipped: "Omitidas",
    });
  });
});
