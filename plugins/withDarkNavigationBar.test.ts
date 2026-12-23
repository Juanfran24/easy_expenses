import type { ExpoConfig } from "expo/config";

const withDarkNavigationBar = require("./withDarkNavigationBar");

it("deja la barra de navegación sin capa clara y con botones claros, sin duplicar al repetir prebuild", async () => {
  const config = withDarkNavigationBar({ name: "app", slug: "app" } as ExpoConfig);
  let modResults: any = { resources: { style: [{ $: { name: "AppTheme", parent: "x" }, item: [] }] } };
  for (let run = 0; run < 2; run += 1) {
    ({ modResults } = await config.mods.android.styles({ ...config, modRequest: {}, modResults }));
  }
  const items = modResults.resources.style.map((style: any) => [style.$.name, style.item.map((item: any) => [item.$.name, item._])]);
  expect(items).toEqual([
    ["AppTheme", [["android:enforceNavigationBarContrast", "false"], ["android:windowLightNavigationBar", "false"]]],
    ["Theme.App.SplashScreen", [["android:windowLightNavigationBar", "false"]]],
  ]);
});
