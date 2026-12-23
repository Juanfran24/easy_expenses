import { FirebaseError } from "firebase/app";
import { sendEmailVerification, sendPasswordResetEmail, type User } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { sendPasswordReset, sendVerification } from "./repository";

jest.mock("@/src/database", () => ({ auth: { name: "auth" } }));
jest.mock("@/src/data/firebase/householdFunctions", () => ({ getHouseholdFunctions: () => "functions" }));
jest.mock("firebase/auth", () => ({ sendEmailVerification: jest.fn(), sendPasswordResetEmail: jest.fn() }));
const mockCall = jest.fn();
jest.mock("firebase/functions", () => ({ httpsCallable: jest.fn(() => mockCall) }));

const user = { uid: "u1" } as User;
const failure = (code: string) => new FirebaseError(code, code);

beforeEach(() => {
  mockCall.mockReset().mockResolvedValue({ data: { accepted: true } });
  jest.mocked(sendEmailVerification).mockReset().mockResolvedValue(undefined);
  jest.mocked(sendPasswordResetEmail).mockReset().mockResolvedValue(undefined);
});

it("pide los correos con diseño propio y no repite el de Firebase", async () => {
  await sendVerification(user);
  await sendPasswordReset("a@a.com");
  expect(jest.mocked(httpsCallable).mock.calls[0].slice(0, 2)).toEqual(["functions", "sendAccountEmail"]);
  expect(mockCall.mock.calls).toEqual([[{ kind: "verify", expectedUid: "u1" }], [{ kind: "reset", email: "a@a.com" }]]);
  expect(sendEmailVerification).not.toHaveBeenCalled();
  expect(sendPasswordResetEmail).not.toHaveBeenCalled();
});

it.each(["functions/unavailable", "functions/failed-precondition", "functions/not-found", "functions/deadline-exceeded"])(
  "usa el correo de Firebase ante %s", async (code) => {
    mockCall.mockRejectedValue(failure(code));
    await sendVerification(user);
    await sendPasswordReset("a@a.com");
    expect(sendEmailVerification).toHaveBeenCalledWith(user);
    expect(sendPasswordResetEmail).toHaveBeenCalledWith({ name: "auth" }, "a@a.com");
  });

it("no usa Firebase para saltarse el límite", async () => {
  mockCall.mockRejectedValue(failure("functions/resource-exhausted"));
  await expect(sendPasswordReset("a@a.com")).rejects.toMatchObject({ code: "functions/resource-exhausted" });
  await expect(sendVerification(user)).rejects.toMatchObject({ code: "functions/resource-exhausted" });
  expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  expect(sendEmailVerification).not.toHaveBeenCalled();
});

it("con el respaldo tampoco revela si la cuenta existe, pero sí la falta de conexión", async () => {
  mockCall.mockRejectedValue(failure("functions/internal"));
  jest.mocked(sendPasswordResetEmail).mockRejectedValueOnce(failure("auth/user-not-found"));
  await expect(sendPasswordReset("a@a.com")).resolves.toBeUndefined();
  jest.mocked(sendPasswordResetEmail).mockRejectedValueOnce(failure("auth/network-request-failed"));
  await expect(sendPasswordReset("a@a.com")).rejects.toMatchObject({ code: "auth/network-request-failed" });
});
