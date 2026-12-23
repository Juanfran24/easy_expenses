import { APP_NAME } from "../src/config/brand";

const STAGING = {
  APP_VARIANT: "alertsqa",
  EXPO_NO_DOTENV: "1",
  EXPO_PUBLIC_USE_FIREBASE_EMULATOR: undefined,
  EXPO_PUBLIC_PROJECT_ID: "easy-expenses-staging",
  EXPO_PUBLIC_AUTH_DOMAIN: "easy-expenses-staging.firebaseapp.com",
  EXPO_PUBLIC_API_KEY: "staging-key",
  EAS_BUILD_PROFILE: undefined,
  EXPO_PUBLIC_BANK_ALERTS_SMS: undefined,
};
type Env = Partial<Record<keyof typeof STAGING, string>>;
const NAMES = Object.keys(STAGING) as (keyof typeof STAGING)[];

const PRODUCTION_ID = "easy-expenses-api";
const NORMAL_APP = [APP_NAME, "platario", "app.platario"];
const QA_APP = [`${APP_NAME} Alertas QA`, "platarioalertsqa", "app.platario.alertsqa"];

/** Name, scheme and package that app.config.ts resolves with exactly `env`. */
function resolveApp(env: Env) {
  for (const name of NAMES) {
    if (env[name] === undefined) delete process.env[name];
    else process.env[name] = env[name];
  }
  let app: string[] = [];
  jest.isolateModules(() => {
    const { expo } = jest.requireActual("../app.config").default;
    app = [expo.name, expo.scheme, expo.android.package];
  });
  return app;
}

function errorOf(env: Env): string {
  try {
    resolveApp(env);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("app.config.ts did not throw");
}

describe("APP_VARIANT", () => {
  const original = NAMES.map((name) => [name, process.env[name]] as const);
  afterEach(() => {
    for (const [name, value] of original) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it.each([undefined, ""])("con %p da la app normal, sin exigir nada más", (value) => {
    expect(resolveApp({ APP_VARIANT: value })).toEqual(NORMAL_APP);
    expect(resolveApp({ APP_VARIANT: value, EXPO_PUBLIC_PROJECT_ID: PRODUCTION_ID })).toEqual(NORMAL_APP);
  });

  it.each(["alertqa", "ALERTSQA", " alertsqa", "alertsqa ", " "])("rechaza %p sin mostrar el valor", (value) => {
    const message = errorOf({ ...STAGING, APP_VARIANT: value });
    expect(message).toContain("APP_VARIANT");
    if (value.trim() && value.trim() !== "alertsqa") expect(message).not.toContain(value);
  });

  it.each(["1", "true"])("alertsqa contra staging, con EXPO_NO_DOTENV=%s", (value) => {
    expect(resolveApp({ ...STAGING, EXPO_NO_DOTENV: value })).toEqual(QA_APP);
  });

  it("alertsqa contra los emuladores no exige staging", () => {
    expect(resolveApp({ APP_VARIANT: "alertsqa", EXPO_PUBLIC_USE_FIREBASE_EMULATOR: "true" })).toEqual(QA_APP);
  });

  it.each<[keyof typeof STAGING, string | undefined]>([
    ["EXPO_PUBLIC_PROJECT_ID", PRODUCTION_ID],
    ["EXPO_PUBLIC_PROJECT_ID", undefined],
    ["EXPO_PUBLIC_AUTH_DOMAIN", `${PRODUCTION_ID}.firebaseapp.com`],
    ["EXPO_PUBLIC_AUTH_DOMAIN", undefined],
    ["EXPO_NO_DOTENV", undefined],
    ["EXPO_NO_DOTENV", "0"],
    ["EXPO_NO_DOTENV", "false"],
    ["EXPO_PUBLIC_API_KEY", undefined],
    ["EXPO_PUBLIC_API_KEY", " "],
  ])("alertsqa rechaza %s=%p", (name, value) => {
    const message = errorOf({ ...STAGING, [name]: value });
    expect(message).toContain(name);
    expect(message).not.toContain(PRODUCTION_ID);
  });

  it.each(["false", "TRUE", "1"])("EXPO_PUBLIC_USE_FIREBASE_EMULATOR=%s no exime de staging", (value) => {
    const env = { ...STAGING, EXPO_PUBLIC_USE_FIREBASE_EMULATOR: value, EXPO_PUBLIC_PROJECT_ID: PRODUCTION_ID };
    expect(errorOf(env)).toContain("EXPO_PUBLIC_PROJECT_ID");
  });

  it("el perfil production rechaza el canal SMS", () => {
    const message = errorOf({ EAS_BUILD_PROFILE: "production", EXPO_PUBLIC_BANK_ALERTS_SMS: "true" });
    expect(message).toContain("EXPO_PUBLIC_BANK_ALERTS_SMS");
    expect(message).toContain("EAS_BUILD_PROFILE");
  });

  // Same parsing as the plugin switch: only the exact "true" declares the channel.
  it.each([undefined, "", "false", "TRUE", "1"])("el perfil production acepta EXPO_PUBLIC_BANK_ALERTS_SMS=%p", (value) => {
    expect(resolveApp({ EAS_BUILD_PROFILE: "production", EXPO_PUBLIC_BANK_ALERTS_SMS: value })).toEqual(NORMAL_APP);
  });

  it.each([undefined, "development", "preview"])("con el perfil %p se puede compilar el canal SMS", (value) => {
    expect(resolveApp({ EAS_BUILD_PROFILE: value, EXPO_PUBLIC_BANK_ALERTS_SMS: "true" })).toEqual(NORMAL_APP);
  });
});
