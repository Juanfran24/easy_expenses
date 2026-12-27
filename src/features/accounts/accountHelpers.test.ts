import { Account } from "../../models/Account";
import {
  isAccountArchived,
  isUnassignedAccount,
  selectableAccounts,
} from "./accountHelpers";

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-1",
  name: "Nequi",
  type: "wallet",
  currency: "COP",
  openingBalanceMinor: 0,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

describe("isUnassignedAccount", () => {
  it("es true solo para el id determinista 'unassigned'", () => {
    expect(isUnassignedAccount(makeAccount({ id: "unassigned" }))).toBe(true);
    expect(isUnassignedAccount(makeAccount({ id: "acc-1" }))).toBe(false);
  });

  it("no se deja engañar por el nombre (el id es la fuente de verdad)", () => {
    expect(
      isUnassignedAccount(makeAccount({ id: "acc-1", name: "Sin asignar" }))
    ).toBe(false);
  });
});

describe("isAccountArchived", () => {
  it("refleja si archivedAt tiene valor", () => {
    expect(isAccountArchived(makeAccount({ archivedAt: null }))).toBe(false);
    expect(isAccountArchived(makeAccount({ archivedAt: new Date() }))).toBe(true);
  });
});

describe("selectableAccounts", () => {
  it("excluye cuentas archivadas", () => {
    const accounts = [
      makeAccount({ id: "a", archivedAt: null }),
      makeAccount({ id: "b", archivedAt: new Date() }),
    ];

    expect(selectableAccounts(accounts).map((a) => a.id)).toEqual(["a"]);
  });

  it("conserva una cuenta archivada si su id está en keepIds", () => {
    const accounts = [
      makeAccount({ id: "a", archivedAt: null }),
      makeAccount({ id: "b", archivedAt: new Date() }),
    ];

    expect(
      selectableAccounts(accounts, ["b"]).map((a) => a.id)
    ).toEqual(["a", "b"]);
  });
});
