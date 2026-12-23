const { AndroidConfig, withAndroidStyles } = require("expo/config-plugins");

/**
 * Android's three-button bar takes its background from the phone's light or dark
 * mode, so on a phone in light mode it was white under a dark app. The app is
 * always dark: without the system's contrast layer the bar shows the app behind
 * it, with light buttons.
 *
 * @type {import("expo/config-plugins").ConfigPlugin}
 */
const withDarkNavigationBar = (config) =>
  withAndroidStyles(config, (mod) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    const values = [
      { name: "android:enforceNavigationBarContrast", targetApi: "29" },
      { name: "android:windowLightNavigationBar", targetApi: "27" },
    ];
    for (const { name, targetApi } of values) {
      mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, { add: true, parent, name, targetApi, value: "false" });
    }
    return mod;
  });

module.exports = withDarkNavigationBar;
