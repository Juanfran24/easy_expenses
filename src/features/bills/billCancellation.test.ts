import type { BillOccurrence } from "../../models/BillOccurrence";
import { nextPendingAfter, summarizeStopRepeating } from "./billCancellation";

const TZ = "America/Bogota";
const NOW = new Date("2026-08-15T01:00:00Z"); // 14 de agosto, 20:00 en Bogotá.

const occurrence = (id: string, dueAt: string, overrides: Partial<BillOccurrence> = {}): BillOccurrence => ({
  id,
  billId: "bill-1",
  dueAt: new Date(dueAt),
  amountMinor: 50_000,
  status: "scheduled",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});
const ids = (items: BillOccurrence[]) => items.map(({ id }) => id);

describe("summarizeStopRepeating", () => {
  it("separa lo que vence hoy o antes de lo posterior, y suma solo lo primero", () => {
    const summary = summarizeStopRepeating({ id: "bill-1" }, [
      occurrence("octubre", "2026-10-14T12:00:00Z"),
      occurrence("julio", "2026-07-14T12:00:00Z", { amountMinor: 40_000 }),
      occurrence("hoy", "2026-08-14T12:00:00Z"),
      occurrence("septiembre", "2026-09-14T12:00:00Z"),
    ], NOW, TZ);

    expect(ids(summary.due)).toEqual(["julio", "hoy"]);
    expect(ids(summary.upcoming)).toEqual(["septiembre", "octubre"]);
    expect(summary.dueTotalMinor).toBe(90_000);
  });

  it("decide qué día es hoy con la zona del espacio, aunque la hora de la cuota no haya llegado", () => {
    const tonight = [occurrence("esta noche", "2026-08-15T04:00:00Z")];
    const tomorrow = [occurrence("mañana", "2026-08-15T12:00:00Z")];

    expect(ids(summarizeStopRepeating({ id: "bill-1" }, tonight, NOW, TZ).due)).toEqual(["esta noche"]);
    expect(ids(summarizeStopRepeating({ id: "bill-1" }, tomorrow, NOW, TZ).upcoming)).toEqual(["mañana"]);
    expect(ids(summarizeStopRepeating({ id: "bill-1" }, tomorrow, NOW, "UTC").due)).toEqual(["mañana"]);
  });

  it("ignora lo pagado, lo omitido y las cuotas de otros pagos", () => {
    expect(summarizeStopRepeating({ id: "bill-1" }, [
      occurrence("pagada", "2026-07-14T12:00:00Z", { status: "paid" }),
      occurrence("omitida", "2026-09-14T12:00:00Z", { status: "skipped" }),
      occurrence("ajena", "2026-07-14T12:00:00Z", { billId: "bill-2" }),
    ], NOW, TZ)).toEqual({ upcoming: [], due: [], dueTotalMinor: 0 });
  });
});

describe("nextPendingAfter", () => {
  const august = occurrence("agosto", "2026-08-14T12:00:00Z");

  it("devuelve la siguiente cuota pendiente del mismo pago, sin importar el orden de la lista", () => {
    expect(nextPendingAfter(august, [
      occurrence("noviembre", "2026-11-14T12:00:00Z"),
      occurrence("octubre", "2026-10-14T12:00:00Z"),
      occurrence("septiembre", "2026-09-14T12:00:00Z", { status: "skipped" }),
      occurrence("ajena", "2026-08-20T12:00:00Z", { billId: "bill-2" }),
      august,
      occurrence("julio", "2026-07-14T12:00:00Z"),
    ])?.id).toBe("octubre");
  });

  it("devuelve null si no queda ninguna pendiente después", () => {
    expect(nextPendingAfter(august, [
      august,
      occurrence("julio", "2026-07-14T12:00:00Z"),
      occurrence("septiembre", "2026-09-14T12:00:00Z", { status: "paid" }),
    ])).toBeNull();
  });
});
