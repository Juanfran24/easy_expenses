import { Account } from "../../models/Account";
import { ACCOUNT_TYPE_OPTIONS, groupAccountsByType } from "./accountPresentation";

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-x",
  name: "Cuenta",
  type: "cash",
  currency: "COP",
  openingBalanceMinor: 0,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

describe("ACCOUNT_TYPE_OPTIONS", () => {
  it("declara las cuatro opciones de ADR-0004, en el mismo orden de agrupación", () => {
    expect(ACCOUNT_TYPE_OPTIONS).toEqual([
      { label: "Efectivo", value: "cash" },
      { label: "Cuenta bancaria", value: "checking" },
      { label: "Ahorro", value: "savings" },
      { label: "Billetera digital", value: "wallet" },
    ]);
  });
});

describe("groupAccountsByType", () => {
  it("agrupa por tipo en el orden fijo, sin grupos vacíos", () => {
    const accounts = [
      makeAccount({ id: "a1", type: "savings", sortOrder: 0 }),
      makeAccount({ id: "a2", type: "cash", sortOrder: 1 }),
    ];

    const groups = groupAccountsByType(accounts);

    expect(groups.map((g) => g.type)).toEqual(["cash", "savings"]);
    expect(groups.find((g) => g.type === "checking")).toBeUndefined();
  });

  it("dentro de cada grupo, ordena por sortOrder ascendente", () => {
    const accounts = [
      makeAccount({ id: "a1", type: "wallet", sortOrder: 2, name: "Segunda" }),
      makeAccount({ id: "a2", type: "wallet", sortOrder: 1, name: "Primera" }),
    ];

    const groups = groupAccountsByType(accounts);

    expect(groups[0].accounts.map((a) => a.name)).toEqual(["Primera", "Segunda"]);
  });

  it("lista vacía produce cero grupos", () => {
    expect(groupAccountsByType([])).toEqual([]);
  });
});
