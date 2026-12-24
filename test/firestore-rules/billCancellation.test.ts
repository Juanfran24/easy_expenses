// Ejecuta los repositorios reales contra las reglas de Personal: crear un pago, omitir una cuota, dejar de repetir y volver a repetir, también con otro teléfono a la vez.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, disableNetwork, doc, enableNetwork, getDocs, onSnapshot, setDoc } from "firebase/firestore";
import { UnconfirmedWriteError } from "../../src/data/firebase/documentAccess";
import {
  listBillOccurrences,
  removeScheduledBillOccurrences,
  skipBillOccurrence,
  stopRepeatingBill,
  updateBillOccurrence,
} from "../../src/data/firebase/repositories/billOccurrencesRepository";
import { payBillOccurrence, undoBillOccurrencePayment } from "../../src/data/firebase/repositories/billPaymentsRepository";
import { createBillWithFirstOccurrence, getBill, listBills, updateBill } from "../../src/data/firebase/repositories/billsRepository";
import { materializeBillOccurrences, reconcileBillOccurrencesOnEdit } from "../../src/features/recurrence/materializeBillOccurrences";

let mockDatabase: ReturnType<ReturnType<RulesTestEnvironment["authenticatedContext"]>["firestore"]>;
jest.mock("../../src/database", () => ({
  get database() { return mockDatabase; },
  auth: { currentUser: null },
}));

const SPACE = "space-1";
const OWNER = "owner";
const DAY = 86_400_000;
const NOW = new Date();
const inDays = (days: number) => new Date(NOW.getTime() + days * DAY);
const common = { createdAt: NOW, updatedAt: NOW, schemaVersion: 2 };
const weekly = { frequency: "weekly" as const, interval: 1, startsAt: inDays(1), endsAt: null, count: null };
const bill = (overrides = {}) => ({
  ...common, name: "Gimnasio", defaultAmountMinor: 90_000, currency: "COP", categoryId: "cat-1", defaultAccountId: null,
  recurrence: weekly, reminderOffsetsDays: [1], timezone: "America/Bogota", active: true, createdBy: OWNER, ...overrides,
});
const cuota = (dueAt: Date, overrides = {}) => ({
  ...common, billId: "bill-1", dueAt, amountMinor: 90_000, status: "scheduled", ...overrides,
});

let testEnv: RulesTestEnvironment;
const signIn = (uid: string) => { mockDatabase = testEnv.authenticatedContext(uid).firestore(); };
const seed = (documents: Record<string, object>) => testEnv.withSecurityRulesDisabled(async (context) => {
  await Promise.all(Object.entries(documents).map(([path, data]) =>
    setDoc(doc(context.firestore(), "spaces", SPACE, ...path.split("/")), data)));
});
const statuses = async () => Object.fromEntries((await getDocs(collection(mockDatabase, "spaces", SPACE, "billOccurrences")))
  .docs.map((document) => [document.id, document.get("status")]));

beforeAll(async () => {
  const { hostname, port } = new URL(`http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("Expected a local Firestore emulator.");
  testEnv = await initializeTestEnvironment({
    projectId: "demo-easy-expenses-bill-cancel",
    firestore: { host: hostname, port: Number(port), rules: readFileSync(resolve("firestore.rules"), "utf8") },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "spaces", SPACE), {
      ...common, name: "Personal", type: "personal", baseCurrency: "COP", timezone: "America/Bogota", ownerId: OWNER,
    });
  });
  const member = (role: string) => ({ role, displayNameSnapshot: role, joinedAt: NOW });
  await seed({ "members/owner": member("owner"), "members/viewer": member("viewer") });
  signIn(OWNER);
});

afterAll(() => testEnv.cleanup());

test("omitir dice qué avisos cancelar, se puede repetir y no admite una cuota pagada", async () => {
  await seed({
    "billOccurrences/unica": cuota(inDays(1), { notificationIds: ["aviso-1"] }),
    "billOccurrences/pagada": cuota(inDays(-1), { status: "paid", paidAt: NOW }),
  });
  await expect(skipBillOccurrence(SPACE, "unica")).resolves.toEqual([expect.objectContaining({ notificationIds: ["aviso-1"] })]);
  await expect(skipBillOccurrence(SPACE, "unica")).resolves.toHaveLength(1);
  await expect(skipBillOccurrence(SPACE, "pagada")).rejects.toThrow(/No se puede cambiar el estado/);
  expect(await statuses()).toEqual({ unica: "skipped", pagada: "paid" });
});

test("dejar de repetir confirma todo junto, también con muchas cuotas", async () => {
  const many = Array.from({ length: 60 }, (_, index) => index + 1);
  await seed({
    "bills/bill-1": bill(),
    "billOccurrences/pagada": cuota(inDays(-14), { status: "paid", paidAt: NOW }),
    "billOccurrences/vencida": cuota(inDays(-7)),
    "billOccurrences/hoy": cuota(NOW),
    "billOccurrences/ajena": cuota(inDays(7), { billId: "bill-2" }),
    ...Object.fromEntries(many.map((week) => [`billOccurrences/futura-${week}`, cuota(inDays(week * 7))])),
  });

  await stopRepeatingBill(SPACE, "bill-1", "keep");
  expect(await statuses()).toEqual({ pagada: "paid", vencida: "scheduled", hoy: "scheduled", ajena: "scheduled" });
  expect(await getBill(SPACE, "bill-1")).toMatchObject({ recurrence: null, active: true, name: "Gimnasio" });

  await stopRepeatingBill(SPACE, "bill-1", "skip");
  expect(await statuses()).toEqual({ pagada: "paid", vencida: "skipped", hoy: "skipped", ajena: "scheduled" });
});

test("desde el formulario conserva la cuota editada y, si se elige, la próxima", async () => {
  const cuotas = { "billOccurrences/a": cuota(inDays(1)), "billOccurrences/b": cuota(inDays(8)), "billOccurrences/c": cuota(inDays(15)) };
  await seed({ "bills/bill-1": bill(), ...cuotas });
  await stopRepeatingBill(SPACE, "bill-1", "keep", { occurrenceId: "b", scope: "onlyFuture" });
  expect(await statuses()).toEqual({ a: "scheduled", b: "scheduled" });
  await stopRepeatingBill(SPACE, "bill-1", "keep", { occurrenceId: "b", scope: "alsoNext" });
  expect(await statuses()).toEqual({ b: "scheduled" });
});

const draft = {
  name: "Internet", defaultAmountMinor: 85_000, currency: "COP" as const, categoryId: "cat-1", defaultAccountId: null,
  recurrence: null, reminderOffsetsDays: [1], timezone: "America/Bogota", note: "Contrato 1",
};
const seedCategory = () => seed({ "categories/cat-1": { ...common, name: "Servicios", type: "expense", icon: "wifi", color: "#37CAA0", createdBy: OWNER } });

test("guardar otra vez un pago ya guardado, con cambios, no lo duplica ni se rechaza", async () => {
  await seedCategory();
  const attempt = {};
  await createBillWithFirstOccurrence(SPACE, OWNER, { bill: draft, dueAt: inDays(3), attempt });
  await createBillWithFirstOccurrence(SPACE, OWNER, {
    bill: { ...draft, name: "Internet casa", defaultAmountMinor: 90_000, note: undefined }, dueAt: inDays(4), attempt,
  });
  const [saved, ...others] = await listBills(SPACE);
  expect(others).toEqual([]);
  expect(saved.name).toBe("Internet casa");
  expect(saved.note).toBeUndefined();
  expect(await listBillOccurrences(SPACE)).toEqual([
    expect.objectContaining({ billId: saved.id, dueAt: inDays(4), amountMinor: 90_000, status: "scheduled" }),
  ]);
});

test("quien solo mira no puede omitir ni dejar de repetir", async () => {
  await seed({ "bills/bill-1": bill(), "billOccurrences/futura": cuota(inDays(1)) });
  signIn("viewer");
  await expect(skipBillOccurrence(SPACE, "futura")).rejects.toMatchObject({ code: "permission-denied" });
  await expect(stopRepeatingBill(SPACE, "bill-1", "skip")).rejects.toMatchObject({ code: "permission-denied" });
  await expect(removeScheduledBillOccurrences(SPACE, ["futura"])).rejects.toMatchObject({ code: "permission-denied" });
  expect(await statuses()).toEqual({ futura: "scheduled" });
  signIn(OWNER);
  await expect(removeScheduledBillOccurrences(SPACE, ["futura"])).resolves.toHaveLength(1);
  expect((await getBill(SPACE, "bill-1")).recurrence).not.toBeNull();
});

test("materializar respeta las reglas y no recrea una fecha omitida", async () => {
  await seed({ "bills/bill-1": bill() });
  const current = await getBill(SPACE, "bill-1");
  const created = await materializeBillOccurrences(SPACE, current, 30);
  expect(created).toHaveLength(5);
  await skipBillOccurrence(SPACE, created[1].id);
  await expect(materializeBillOccurrences(SPACE, current, 30)).resolves.toEqual([]);
  expect((await statuses())[created[1].id]).toBe("skipped");
});

test("una materialización con la regla vieja no deja cuotas vivas, ni a la vez ni después", async () => {
  await seed({ "bills/bill-1": bill() });
  const stale = await getBill(SPACE, "bill-1");
  for (let round = 0; round < 8; round += 1) {
    await seed({ "bills/bill-1": bill({ recurrence: { ...weekly, startsAt: inDays(1 + round / 10) } }) });
    const [generated, stopped] = await Promise.allSettled([
      materializeBillOccurrences(SPACE, stale, 30 + round * 7),
      new Promise((next) => { setTimeout(next, round * 15); }).then(() => stopRepeatingBill(SPACE, "bill-1", "keep")),
    ]);
    expect([generated.status, stopped.status]).toEqual(["fulfilled", "fulfilled"]);
    expect((await listBillOccurrences(SPACE, "bill-1")).filter(({ status }) => status === "scheduled")).toEqual([]);
  }
  await expect(materializeBillOccurrences(SPACE, stale)).resolves.toEqual([]);
});

const dueDays = async () => (await listBillOccurrences(SPACE)).map(({ dueAt, status }) => [dueAt.toISOString(), status]);
const repeating = async () => {
  await seedCategory();
  const saved = await createBillWithFirstOccurrence(SPACE, OWNER, { bill: { ...draft, recurrence: weekly }, dueAt: inDays(1), attempt: {} });
  await materializeBillOccurrences(SPACE, saved.bill, 30);
  return { bill: saved.bill, first: saved.occurrence };
};

test("volver a repetir recupera las fechas que quitó el sistema, una sola vez, y respeta la omitida a mano", async () => {
  const { bill: saved, first } = await repeating();
  const [, second] = await listBillOccurrences(SPACE);
  await skipBillOccurrence(SPACE, second.id);
  const before = await dueDays();
  expect(before).toHaveLength(5);

  // También se borra la primera, que tiene un id distinto de las demás.
  await stopRepeatingBill(SPACE, saved.id, "keep");
  expect(await statuses()).toEqual({ [second.id]: "skipped" });

  await updateBill(SPACE, saved.id, { recurrence: weekly });
  await materializeBillOccurrences(SPACE, await getBill(SPACE, saved.id), 30);
  await materializeBillOccurrences(SPACE, await getBill(SPACE, saved.id), 30);
  expect(await dueDays()).toEqual(before);
  expect(Object.keys(await statuses())).not.toContain(first.id);
});

test("cambiar el día y volver al de antes no deja huecos ni toca lo que vence hoy o antes", async () => {
  await seedCategory();
  await seed({ "bills/bill-1": bill(), "billOccurrences/vencida": cuota(inDays(-7)), "billOccurrences/hoy": cuota(NOW) });
  await materializeBillOccurrences(SPACE, await getBill(SPACE, "bill-1"), 30);
  const before = await dueDays();
  const change = async (startsAt: Date) => {
    const recurrence = { ...weekly, startsAt };
    await updateBill(SPACE, "bill-1", { recurrence });
    await reconcileBillOccurrencesOnEdit(SPACE, { id: "bill-1", timezone: "America/Bogota" }, { newRecurrence: recurrence, scope: "alsoNext", horizonDays: 30 });
    await materializeBillOccurrences(SPACE, await getBill(SPACE, "bill-1"), 30);
  };
  await change(inDays(3));
  expect(await dueDays()).not.toEqual(before);
  await change(inDays(1));
  expect(await dueDays()).toEqual(before);
});

test("mover la primera cuota no la duplica al volver a abrir la app", async () => {
  const { bill: saved, first } = await repeating();
  await updateBillOccurrence(SPACE, first.id, { dueAt: inDays(3), series: saved });
  await updateBillOccurrence(SPACE, first.id, { dueAt: inDays(4), series: saved });
  await expect(materializeBillOccurrences(SPACE, saved, 30)).resolves.toEqual([]);
  expect(await listBillOccurrences(SPACE)).toHaveLength(5);
});

test("una cuota pagada y deshecha se puede quitar, recuperar y pagar otra vez", async () => {
  const { bill: saved } = await repeating();
  await seed({ "accounts/unassigned": {
    ...common, name: "Sin asignar", type: "cash", currency: "COP", openingBalanceMinor: 0, includeInTotal: false, sortOrder: 0, createdBy: OWNER,
  } });
  const [, second] = await listBillOccurrences(SPACE);
  const { transactionId } = await payBillOccurrence(SPACE, OWNER, { occurrenceId: second.id });
  await undoBillOccurrencePayment(SPACE, OWNER, { occurrenceId: second.id });
  await stopRepeatingBill(SPACE, saved.id, "keep");
  await updateBill(SPACE, saved.id, { recurrence: weekly });
  await materializeBillOccurrences(SPACE, await getBill(SPACE, saved.id), 30);

  const again = await payBillOccurrence(SPACE, OWNER, { occurrenceId: second.id });
  expect(again.transactionId).not.toBe(transactionId);
  const transactions = await getDocs(collection(mockDatabase, "spaces", SPACE, "transactions"));
  expect(transactions.docs.map((document) => document.get("status")).sort()).toEqual(["posted", "void"]);
});

test("si otro teléfono paga u omite mientras este deja de repetir, no se pierde ese cambio", async () => {
  await seed({ "accounts/unassigned": {
    ...common, name: "Sin asignar", type: "cash", currency: "COP", openingBalanceMinor: 0, includeInTotal: false, sortOrder: 0, createdBy: OWNER,
  } });
  for (let round = 0; round < 6; round += 1) {
    const { bill: saved } = await repeating();
    const [first, second] = await listBillOccurrences(SPACE, saved.id);
    const [paid, skipped, stopped] = await Promise.allSettled([
      payBillOccurrence(SPACE, OWNER, { occurrenceId: first.id }),
      skipBillOccurrence(SPACE, second.id),
      new Promise((next) => { setTimeout(next, round * 10); }).then(() => stopRepeatingBill(SPACE, saved.id, "keep")),
    ]);
    // Un choque puede rechazar el cierre completo; repetirlo termina el trabajo.
    if (stopped.status === "rejected") await stopRepeatingBill(SPACE, saved.id, "keep");
    const left = Object.fromEntries((await listBillOccurrences(SPACE, saved.id)).map(({ id, status }) => [id, status]));
    expect(left).toEqual({
      ...(paid.status === "fulfilled" && { [first.id]: "paid" }),
      ...(skipped.status === "fulfilled" && { [second.id]: "skipped" }),
    });
  }
});

// Al final: el emulador falla al borrar los datos (`clearFirestore`) después de cortar una escucha.
test("si la red se corta al crear, el primer envío y el reintento dejan un solo pago con una sola cuota", async () => {
  await seedCategory();
  const attempt = {};
  const input = { bill: draft, dueAt: inDays(3), attempt };
  // Con el formulario abierto, el espacio y la categoría ya están en memoria.
  const closeForm = await Promise.all([doc(mockDatabase, "spaces", SPACE), doc(mockDatabase, "spaces", SPACE, "categories", "cat-1")]
    .map((ref) => new Promise<() => void>((ready) => { const stop = onSnapshot(ref, () => ready(() => stop())); })));
  await disableNetwork(mockDatabase);
  await expect(createBillWithFirstOccurrence(SPACE, OWNER, input)).rejects.toBeInstanceOf(UnconfirmedWriteError);
  closeForm.forEach((stop) => stop());
  await enableNetwork(mockDatabase);
  await createBillWithFirstOccurrence(SPACE, OWNER, input);
  expect(await listBills(SPACE)).toHaveLength(1);
  expect(await listBillOccurrences(SPACE)).toHaveLength(1);
});
