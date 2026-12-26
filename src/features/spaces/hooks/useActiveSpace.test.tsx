// U-04.4 — cruza `activeSpaceId` (Zustand) contra `useUserSpaces()` (React
// Query). Resuelve el pendiente que U-04.2 dejó explícito para el slot
// `activeSpaceLabel` de `AppTopBar`.

import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useStore } from "@/src/store";
import { Space, SpaceRef } from "@/src/models/Space";
import {
  listUserSpaceRefs,
  getSpace,
} from "@/src/data/firebase/repositories/spacesRepository";
import { useActiveSpace, UseActiveSpaceResult } from "./useActiveSpace";
import { rememberHouseholdExit } from "./useUserSpaces";
import type { User } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { ZodError } from "zod";

let mockUser: User;

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: mockUser }),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
  getSpaceRefFromServer: jest.fn(),
}));
// storeTestHelpers importa el store real, que importa services/transactions
// y services/payments a nivel de módulo (mismo motivo documentado en
// Configuration/Accounts/index.test.tsx): sin mockearlos, arrastran
// src/database y su AsyncStorage nativo, no disponible bajo Jest.
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

const makeSpace = (overrides: Partial<Space> = {}): Space => ({
  id: "space-personal",
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

// `latest` se actualiza en un efecto (después del commit), nunca durante el
// render del propio Harness — reasignar una variable externa en el cuerpo
// del componente es un side effect impuro que el lint de reglas de hooks
// rechaza (react-hooks/globals). `act()` sigue flushing efectos de forma
// síncrona, así que `latest` refleja el resultado más reciente al salir.
let latest: UseActiveSpaceResult | undefined;
const captureLatest = (result: UseActiveSpaceResult) => {
  latest = result;
};

const Harness = () => {
  const result = useActiveSpace();
  useEffect(() => {
    captureLatest(result);
  });
  return null;
};

describe("useActiveSpace", () => {
  beforeEach(() => {
    mockUser = { uid: "u1" } as User;
    resetStore();
    latest = undefined;
    mockedListRefs.mockReset();
    mockedGetSpace.mockReset();
  });

  it("una referencia obsoleta a un Hogar retirado no oculta Personal", async () => {
    const { getSpaceRefFromServer } = jest.requireMock("@/src/data/firebase/repositories/spacesRepository");
    getSpaceRefFromServer.mockResolvedValueOnce(null);
    mockedListRefs.mockResolvedValue([
      { spaceId: "space-personal", role: "owner" },
      { spaceId: "removed", role: "editor" },
    ]);
    mockedGetSpace.mockImplementation(async (id: string) => {
      if (id === "removed") throw new FirebaseError("permission-denied", "removed");
      return makeSpace();
    });
    seedStore({ activeSpaceId: "space-personal" });
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
    });
    expect(latest?.spaces).toEqual([{ space: makeSpace(), role: "owner" }]);
    act(() => tree.unmount());
  });

  it("un espacio con datos ilegibles no oculta los demás", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    mockedListRefs.mockResolvedValue([{ spaceId: "space-personal", role: "owner" }, { spaceId: "roto", role: "editor" }]);
    mockedGetSpace.mockImplementation(async (id: string) => {
      if (id === "roto") throw new ZodError([{ code: "custom", path: ["timezone"], message: "falta" }]);
      return makeSpace();
    });
    seedStore({ activeSpaceId: "space-personal" });
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
    });
    expect(latest?.spaces).toEqual([{ space: makeSpace(), role: "owner" }]);
    expect(logged.mock.calls[0][0]).toContain("spaces/roto. timezone: falta");
    logged.mockRestore();
    act(() => tree.unmount());
  });

  it("resuelve el espacio activo cuando activeSpaceId coincide con uno de los espacios del usuario", async () => {
    const refs: SpaceRef[] = [{ spaceId: "space-personal", role: "owner" }];
    mockedListRefs.mockResolvedValue(refs);
    mockedGetSpace.mockResolvedValue(makeSpace());
    seedStore({ activeSpaceId: "space-personal" });

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
    });

    expect(latest?.isLoading).toBe(false);
    expect(latest?.activeSpace).toEqual({ space: makeSpace(), role: "owner" });
    expect(latest?.spaces).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("sin activeSpaceId (antes de que AuthProvider lo fije): activeSpace null y no queda en loading perpetuo", async () => {
    mockedListRefs.mockResolvedValue([{ spaceId: "space-personal", role: "owner" }]);
    mockedGetSpace.mockResolvedValue(makeSpace());
    // activeSpaceId ya es null por defecto tras resetStore().

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
    });

    expect(latest?.activeSpace).toBeNull();
    expect(latest?.isLoading).toBe(false);
    act(() => tree.unmount());
  });

  it("mientras useUserSpaces sigue cargando, isLoading es true y activeSpace es null", () => {
    mockedListRefs.mockReturnValue(new Promise(() => {})); // nunca resuelve en este test
    seedStore({ activeSpaceId: "space-personal" });

    const queryClient = createTestQueryClient();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });
    try {
      expect(latest?.isLoading).toBe(true);
      expect(latest?.activeSpace).toBeNull();
    } finally {
      act(() => tree.unmount());
      queryClient.clear();
    }
  });

  it("activeSpaceId que todavía no aparece en spaces (transición): isLoading true, sin mezclar datos", async () => {
    mockedListRefs.mockResolvedValue([{ spaceId: "space-personal", role: "owner" }]);
    mockedGetSpace.mockResolvedValue(makeSpace());
    seedStore({ activeSpaceId: "space-huerfano" });

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
    });

    expect(latest?.activeSpace).toBeNull();
    expect(latest?.isLoading).toBe(true);
    act(() => tree.unmount());
  });

  it("switchSpace delega en setActiveSpaceId del store y el siguiente render resuelve el nuevo espacio", async () => {
    const personal = makeSpace();
    const hogar = makeSpace({ id: "space-hogar", name: "Casa", type: "household" });
    mockedListRefs.mockResolvedValue([
      { spaceId: "space-personal", role: "owner" },
      { spaceId: "space-hogar", role: "editor" },
    ]);
    mockedGetSpace.mockImplementation((spaceId: string) =>
      Promise.resolve(spaceId === "space-hogar" ? hogar : personal)
    );
    seedStore({ activeSpaceId: "space-personal" });

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
    });
    expect(latest?.activeSpace?.space.id).toBe("space-personal");

    act(() => latest!.switchSpace("space-hogar"));

    expect(useStore.getState().activeSpaceId).toBe("space-hogar");
    expect(latest?.activeSpace?.space.id).toBe("space-hogar");
    expect(latest?.activeSpace?.role).toBe("editor");
    act(() => tree.unmount());
  });

  it("no vuelve a mostrar un Hogar abandonado si Firestore aún devuelve su referencia de caché", async () => {
    mockedListRefs.mockResolvedValue([
      { spaceId: "space-personal", role: "owner" },
      { spaceId: "space-hogar", role: "editor" },
    ]);
    mockedGetSpace.mockImplementation((id: string) => Promise.resolve(makeSpace({ id })));
    rememberHouseholdExit(mockUser, "space-hogar");
    seedStore({ activeSpaceId: "space-personal" });

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
    });
    expect(latest?.spaces.map(({ space }) => space.id)).toEqual(["space-personal"]);
    expect(latest?.activeSpace?.space.id).toBe("space-personal");
    act(() => tree.unmount());
  });
});
