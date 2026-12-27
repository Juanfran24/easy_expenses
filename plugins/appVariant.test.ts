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
const PRODUCTION_ID = "easy-expenses-api";
/** What the EAS builder has for the store bundle, with invented identifiers. */
const PRODUCTION = {
  EAS_BUILD_PROFILE: "production",
  EXPO_PUBLIC_API_KEY: "production-key",
  EXPO_PUBLIC_AUTH_DOMAIN: `${PRODUCTION_ID}.firebaseapp.com`,
  EXPO_PUBLIC_PROJECT_ID: PRODUCTION_ID,
  EXPO_PUBLIC_STORAGE_BUCKET: `${PRODUCTION_ID}.firebasestorage.app`,
  EXPO_PUBLIC_MESSAGING_SENDER_ID: "123456789012",
  EXPO_PUBLIC_APP_ID: "1:123456789012:web:0a1b2c",
  EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB: "123456789012-abc.apps.googleusercontent.com",
  EXPO_PUBLIC_PRIVACY_POLICY_URL: "https://platario.app/privacidad",
  EXPO_PUBLIC_BANK_ALERTS_SMS: "false",
  EXPO_PUBLIC_BANK_ALERT_QA: undefined,
};
type Name = keyof typeof STAGING | keyof typeof PRODUCTION;
type Env = Partial<Record<Name, string>>;
const NAMES = Object.keys({ ...STAGING, ...PRODUCTION }) as Name[];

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

/** What a build for testing has: a project that is not production. */
const TESTING = { EXPO_PUBLIC_PROJECT_ID: "easy-expenses-staging", EXPO_PUBLIC_AUTH_DOMAIN: "easy-expenses-staging.firebaseapp.com" };

describe("APP_VARIANT", () => {
  const original = NAMES.map((name) => [name, process.env[name]] as const);
  let warn: jest.SpyInstance;
  beforeEach(() => {
    delete (globalThis as { platarioProjectNotice?: string }).platarioProjectNotice;
    warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    warn.mockRestore();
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
    const message = errorOf({ ...PRODUCTION, EXPO_PUBLIC_BANK_ALERTS_SMS: "true" });
    expect(message).toContain("EXPO_PUBLIC_BANK_ALERTS_SMS");
    expect(message).toContain("EAS_BUILD_PROFILE");
  });

  // Same parsing as the plugin switch: only the exact "true" declares the channel.
  it.each([undefined, "", "false", "TRUE", "1"])("el perfil production acepta EXPO_PUBLIC_BANK_ALERTS_SMS=%p", (value) => {
    expect(resolveApp({ ...PRODUCTION, EXPO_PUBLIC_BANK_ALERTS_SMS: value })).toEqual(NORMAL_APP);
  });

  it.each<[Name, (string | undefined)[]]>([
    ["EXPO_PUBLIC_API_KEY", [undefined, "", " "]],
    ["EXPO_PUBLIC_PROJECT_ID", [undefined, "easy-expenses-staging", "demo-easy-expenses-rc0"]],
    ["EXPO_PUBLIC_AUTH_DOMAIN", [undefined, "easy-expenses-staging.firebaseapp.com", "localhost"]],
    ["EXPO_PUBLIC_STORAGE_BUCKET", [undefined, "easy-expenses-staging.firebasestorage.app"]],
    ["EXPO_PUBLIC_MESSAGING_SENDER_ID", [undefined, " "]],
    // Both start with the project number, so another project's value shows.
    ["EXPO_PUBLIC_APP_ID", [undefined, "1:999999999999:web:0a1b2c"]],
    ["EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB", [undefined, "999999999999-abc.apps.googleusercontent.com"]],
    ["EXPO_PUBLIC_PRIVACY_POLICY_URL", [
      undefined, "platario.app/privacidad", "http://platario.app/privacidad",
      "https://staging.platario.app/privacidad", "https://easy-expenses-STAGING.web.app/privacidad",
    ]],
    ["EXPO_PUBLIC_USE_FIREBASE_EMULATOR", ["true"]],
    ["EXPO_PUBLIC_BANK_ALERT_QA", ["true"]],
  ])("el perfil production se detiene si %s falta o no es de producción", (name, values) => {
    for (const value of values) {
      const message = errorOf({ ...PRODUCTION, [name]: value });
      expect(message).toContain(name);
      if (value?.trim() && value !== "true") expect(message).not.toContain(value);
    }
  });

  it("el perfil production nombra a la vez todo lo que falta", () => {
    const message = errorOf({ EAS_BUILD_PROFILE: "production" });
    const required = Object.keys(PRODUCTION).filter((name) => name !== "EAS_BUILD_PROFILE" && !name.includes("BANK_ALERT"));
    expect(required).toHaveLength(8);
    for (const name of required) expect(message).toContain(name);
  });

  it("el perfil production rechaza la app de pruebas, aunque apunte bien a staging", () => {
    expect(errorOf({ ...STAGING, EAS_BUILD_PROFILE: "production" })).toContain("APP_VARIANT");
    expect(errorOf({ ...PRODUCTION, APP_VARIANT: "alertsqa", EXPO_PUBLIC_USE_FIREBASE_EMULATOR: "true" })).toContain("APP_VARIANT");
  });

  it.each(["false", ""])("el perfil production acepta las opciones de prueba apagadas con %p", (value) => {
    const env = { ...PRODUCTION, APP_VARIANT: "", EXPO_PUBLIC_USE_FIREBASE_EMULATOR: value, EXPO_PUBLIC_BANK_ALERT_QA: value };
    expect(resolveApp(env)).toEqual(NORMAL_APP);
  });

  // EAS CLI evaluates the file on the computer without the profile name.
  it("sin perfil no exige variables ni un proyecto concreto", () => {
    expect(resolveApp({})).toEqual(NORMAL_APP);
    expect(resolveApp({ EXPO_PUBLIC_USE_FIREBASE_EMULATOR: "true", EXPO_PUBLIC_BANK_ALERT_QA: "true" })).toEqual(NORMAL_APP);
    expect(resolveApp({ EXPO_PUBLIC_BANK_ALERTS_SMS: "true" })).toEqual(NORMAL_APP);
  });

  describe.each(["development", "preview", "otro"])("perfil %s", (profile) => {
    const env = { ...TESTING, EAS_BUILD_PROFILE: profile };

    it("compila contra otro proyecto o contra los emuladores, también con el canal SMS", () => {
      expect(resolveApp(env)).toEqual(NORMAL_APP);
      expect(resolveApp({ ...env, EXPO_PUBLIC_BANK_ALERTS_SMS: "true" })).toEqual(NORMAL_APP);
      expect(resolveApp({ EAS_BUILD_PROFILE: profile, EXPO_PUBLIC_USE_FIREBASE_EMULATOR: "true" })).toEqual(NORMAL_APP);
    });

    it.each<[Name, string | undefined]>([
      ["EXPO_PUBLIC_PROJECT_ID", undefined],
      ["EXPO_PUBLIC_PROJECT_ID", " "],
      ["EXPO_PUBLIC_PROJECT_ID", PRODUCTION_ID],
      ["EXPO_PUBLIC_PROJECT_ID", ` ${PRODUCTION_ID} `],
      ["EXPO_PUBLIC_AUTH_DOMAIN", undefined],
      ["EXPO_PUBLIC_AUTH_DOMAIN", `${PRODUCTION_ID}.firebaseapp.com`],
    ])("se detiene con %s=%p", (name, value) => {
      const message = errorOf({ ...env, [name]: value });
      expect(message).toContain(name);
      expect(message).toContain("docs/ENTORNOS.md");
      expect(message).not.toContain(PRODUCTION_ID);
    });
  });

  describe("aviso al compilar en el equipo", () => {
    const notice = (env: Env) => {
      resolveApp(env);
      return warn.mock.calls.flat().join("\n");
    };

    it("dice con claridad que apunta a producción, una sola vez", () => {
      expect(notice({ EXPO_PUBLIC_PROJECT_ID: PRODUCTION_ID })).toMatch(/PRODUCCIÓN.*easy-expenses-api/);
      resolveApp({ EXPO_PUBLIC_PROJECT_ID: PRODUCTION_ID });
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it.each<[string, Env, RegExp]>([
      ["otro proyecto", TESTING, /easy-expenses-staging/],
      ["los emuladores", { EXPO_PUBLIC_PROJECT_ID: PRODUCTION_ID, EXPO_PUBLIC_USE_FIREBASE_EMULATOR: "true" }, /emuladores/],
      ["ninguno", {}, /EXPO_PUBLIC_PROJECT_ID/],
    ])("nombra %s, sin alarmar con producción", (_name, env, expected) => {
      const message = notice(env);
      expect(message).toMatch(expected);
      expect(message).not.toContain("PRODUCCIÓN");
    });

    it("no aparece en la variante de pruebas ni en los servidores de EAS", () => {
      expect(notice(STAGING)).toBe("");
      expect(notice(PRODUCTION)).toBe("");
      expect(notice({ ...TESTING, EAS_BUILD_PROFILE: "preview" })).toBe("");
    });
  });

  it("cada perfil de eas.json usa las variables de su propio entorno", () => {
    const { build } = jest.requireActual("../eas.json");
    for (const profile of ["development", "preview", "production"]) expect(build[profile].environment).toBe(profile);
  });
});
