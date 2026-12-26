import React from "react";
import renderer, { act } from "react-test-renderer";
import { AccessibilityInfo, Image, Platform, UIManager } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { launchBrand } from "../components/LaunchSplash/brand";
import RootLayout from "./index";

// No se importa Lottie desde el test: la fábrica detecta la evaluación del
// módulo por el código de producción, y un fallo no se guarda en caché.
const mockEvaluateLottie = jest.fn(() => { throw new Error("Lottie module unavailable"); });
jest.mock("lottie-react-native", () => mockEvaluateLottie());
jest.mock("../context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "verified" }, workspaceStatus: "loading", handleLogout: jest.fn() }),
}));
jest.mock("../database", () => ({ auth: { currentUser: { uid: "verified" } } }));
jest.mock("../features/account-deletion/device", () => ({ resumeAcceptedDeletions: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../features/spaces", () => ({ useUserSpaces: jest.fn() }));
// Covered by its own tests; here it would need the full spaces module.
jest.mock("../features/bank-alerts/BankAlertNotificationHost", () => ({ BankAlertNotificationHost: () => null }));
jest.mock("../features/notifications/BillReminderNotificationHost", () => ({ BillReminderNotificationHost: () => null }));
jest.mock("../features/spaces/hooks/useActiveHouseholdAccess", () => ({ useActiveHouseholdAccess: jest.fn() }));
jest.mock("../navigation", () => () => null);
jest.mock("../navigation/auth", () => () => null);
jest.mock("../store", () => ({ useStore: jest.fn() }));

let tree: renderer.ReactTestRenderer | undefined;
afterEach(() => {
  if (tree) act(() => tree?.unmount());
  tree = undefined;
  jest.restoreAllMocks();
});

it.each([
  { reduced: false, registered: false, evaluations: 0 },
  { reduced: true, registered: true, evaluations: 0 },
  { reduced: false, registered: true, evaluations: 1 },
])("mantiene el PNG: movimiento reducido=$reduced, vista registrada=$registered", async ({ reduced, registered, evaluations }) => {
  mockEvaluateLottie.mockClear();
  jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(reduced);
  jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(registered);
  await act(async () => {
    tree = renderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}>
        <RootLayout />
      </SafeAreaInsetsContext.Provider>,
    );
  });
  expect(mockEvaluateLottie).toHaveBeenCalledTimes(evaluations);
  expect(tree!.root.findByType(Image).props.source).toBe(launchBrand.mark);
});
