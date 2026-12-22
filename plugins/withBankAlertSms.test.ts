import { AndroidConfig, type ConfigPlugin } from "expo/config-plugins";
import withBankAlertSms from "./withBankAlertSms";

type Manifest = AndroidConfig.Manifest.AndroidManifest;

const RECEIVER = "expo.modules.bankalerts.BankSmsReceiver";
const OTHER_RECEIVER = "com.example.OtherReceiver";

const baseManifest = (): Manifest => ({
  manifest: {
    $: { "xmlns:android": "http://schemas.android.com/apk/res/android" },
    "uses-permission": [{ $: { "android:name": "android.permission.INTERNET" } }],
    queries: [],
    application: [{ $: { "android:name": ".MainApplication" }, receiver: [{ $: { "android:name": OTHER_RECEIVER } }] }],
  },
});

// Runs the manifest mod that prebuild would run, over the manifest already on disk.
async function prebuild(manifest: Manifest, enabled: boolean): Promise<Manifest> {
  const config = (withBankAlertSms as ConfigPlugin<{ enabled: boolean }>)({ name: "app", slug: "app" }, { enabled });
  const mod = (config as any).mods.android.manifest;
  const result = await mod({ ...config, modResults: manifest, modRequest: {} });
  return result.modResults;
}

const permissions = (manifest: Manifest) => AndroidConfig.Permissions.getPermissions(manifest);
const receivers = ({ manifest }: Manifest) => manifest.application![0].receiver ?? [];
const receiverNames = (manifest: Manifest) => receivers(manifest).map(({ $ }) => $["android:name"]);

describe("withBankAlertSms", () => {
  it("con el interruptor declara el permiso y el receptor protegido", async () => {
    const manifest = await prebuild(baseManifest(), true);
    expect(permissions(manifest)).toEqual(["android.permission.INTERNET", "android.permission.RECEIVE_SMS"]);
    expect(receivers(manifest)).toHaveLength(2);
    expect(receivers(manifest)[1]).toEqual({
      $: {
        "android:name": RECEIVER,
        "android:exported": "true",
        "android:permission": "android.permission.BROADCAST_SMS",
      },
      "intent-filter": [{ action: [{ $: { "android:name": "android.provider.Telephony.SMS_RECEIVED" } }] }],
    });
  });

  it("sin el interruptor no cambia el manifiesto", async () => {
    expect(await prebuild(baseManifest(), false)).toEqual(baseManifest());
  });

  it("repetir prebuild con el interruptor no duplica nada", async () => {
    const once = await prebuild(baseManifest(), true);
    const twice = await prebuild(structuredClone(once), true);
    expect(twice).toEqual(once);
  });

  it("un prebuild sin el interruptor retira lo que añadió uno anterior", async () => {
    const manifest = await prebuild(await prebuild(baseManifest(), true), false);
    expect(permissions(manifest)).toEqual(["android.permission.INTERNET"]);
    expect(receiverNames(manifest)).toEqual([OTHER_RECEIVER]);
  });

  it("funciona en una app sin otros receptores", async () => {
    const manifest = baseManifest();
    delete manifest.manifest.application![0].receiver;
    expect(receiverNames(await prebuild(manifest, true))).toEqual([RECEIVER]);
    expect(await prebuild(manifest, false)).not.toHaveProperty("manifest.application.0.receiver");
  });
});

describe("app.config", () => {
  const original = process.env.EXPO_PUBLIC_BANK_ALERTS_SMS;
  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_BANK_ALERTS_SMS;
    else process.env.EXPO_PUBLIC_BANK_ALERTS_SMS = original;
  });

  it.each([["true", true], ["TRUE", false], ["1", false], ["", false], [undefined, false]])(
    "EXPO_PUBLIC_BANK_ALERTS_SMS=%s pasa enabled=%s", (value, enabled) => {
      if (value === undefined) delete process.env.EXPO_PUBLIC_BANK_ALERTS_SMS;
      else process.env.EXPO_PUBLIC_BANK_ALERTS_SMS = value;
      let plugins: unknown[] = [];
      jest.isolateModules(() => { plugins = jest.requireActual("../app.config").default.expo.plugins; });
      expect(plugins).toContainEqual(["./plugins/withBankAlertSms", { enabled }]);
    });

  it.each([
    [undefined, "Easy expenses", "myapp", "com.easyexpenses.app"],
    ["", "Easy expenses", "myapp", "com.easyexpenses.app"],
    ["alertsqa", "Easy Expenses Alertas QA", "easyexpensesalertsqa", "com.easyexpenses.app.alertsqa"],
  ])("APP_VARIANT=%s da la app «%s»", (value, name, scheme, androidPackage) => {
    const previous = process.env.APP_VARIANT;
    try {
      if (value === undefined) delete process.env.APP_VARIANT;
      else process.env.APP_VARIANT = value;
      jest.isolateModules(() => {
        const { expo } = jest.requireActual("../app.config").default;
        expect([expo.name, expo.scheme, expo.android.package]).toEqual([name, scheme, androidPackage]);
      });
    } finally {
      if (previous === undefined) delete process.env.APP_VARIANT;
      else process.env.APP_VARIANT = previous;
    }
  });
});
