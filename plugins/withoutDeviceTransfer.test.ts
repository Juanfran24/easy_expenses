import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type ConfigPlugin } from "expo/config-plugins";

import withoutDeviceTransfer from "./withoutDeviceTransfer";

const DOMAINS = [
  "root", "file", "database", "sharedpref", "external",
  "device_root", "device_file", "device_database", "device_sharedpref",
];

describe("withoutDeviceTransfer", () => {
  let platformProjectRoot: string;
  beforeEach(() => { platformProjectRoot = mkdtempSync(join(tmpdir(), "transfer-")); });
  afterEach(() => rmSync(platformProjectRoot, { recursive: true, force: true }));

  it("excluye todo de la copia en la nube y del paso a otro teléfono, también al repetir prebuild", async () => {
    const config: any = (withoutDeviceTransfer as ConfigPlugin)({ name: "app", slug: "app" });
    // What expo-secure-store left in an android/ folder from an earlier prebuild.
    let modResults: any = { manifest: { application: [{ $: {
      "android:name": ".MainApplication", "android:dataExtractionRules": "@xml/secure_store_data_extraction_rules",
    } }] } };
    for (let run = 0; run < 2; run += 1) {
      ({ modResults } = await config.mods.android.manifest({ ...config, modRequest: {}, modResults }));
      await config.mods.android.dangerous({ ...config, modRequest: { platformProjectRoot } });
    }

    expect(modResults.manifest.application[0].$["android:dataExtractionRules"]).toBe("@xml/no_data_extraction");
    const rules = readFileSync(join(platformProjectRoot, "app/src/main/res/xml/no_data_extraction.xml"), "utf8");
    expect(rules).not.toContain("<include");
    for (const section of ["cloud-backup", "device-transfer"]) {
      const body = rules.split(`<${section}>`)[1].split(`</${section}>`)[0];
      expect([...body.matchAll(/<exclude domain="(\w+)" path="\."\/>/g)].map(([, domain]) => domain)).toEqual(DOMAINS);
    }
  });
});

it("app.config apaga las copias y deja las reglas de este plugin en lugar de las de expo-secure-store", () => {
  let expo: any;
  jest.isolateModules(() => { expo = jest.requireActual("../app.config").default.expo; });
  expect(expo.android.allowBackup).toBe(false);
  expect(expo.plugins).toContain("./plugins/withoutDeviceTransfer");
  expect(expo.plugins).toContainEqual(["expo-secure-store", { configureAndroidBackup: false }]);
});
