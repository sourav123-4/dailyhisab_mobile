const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod, withStringsXml, AndroidConfig } = require('expo/config-plugins');

// Long-press the app icon: Add expense, Voice entry, Scan & pay. Each opens a dailyhisab:// link
// that the app routes in HisabAppContext (see src/utils/quickActions.ts).
const SHORTCUTS = [
  { id: 'add_expense', url: 'dailyhisab://add', short: 'Add expense', long: 'Add an expense', icon: '@mipmap/ic_launcher' },
  { id: 'voice_entry', url: 'dailyhisab://voice', short: 'Voice entry', long: 'Add entries by voice', icon: '@mipmap/ic_launcher' },
  { id: 'scan_pay', url: 'dailyhisab://pay', short: 'Scan & pay', long: 'Scan a UPI QR and pay', icon: '@mipmap/ic_launcher' },
];

function shortcutsXml(packageName) {
  const items = SHORTCUTS.map(s => `  <shortcut
    android:shortcutId="${s.id}"
    android:enabled="true"
    android:icon="${s.icon}"
    android:shortcutShortLabel="@string/shortcut_${s.id}_short"
    android:shortcutLongLabel="@string/shortcut_${s.id}_long">
    <intent
      android:action="android.intent.action.VIEW"
      android:data="${s.url}"
      android:targetPackage="${packageName}"
      android:targetClass="${packageName}.MainActivity" />
  </shortcut>`).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>\n<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">\n${items}\n</shortcuts>\n`;
}

module.exports = function withQuickActions(config) {
  config = withStringsXml(config, mod => {
    SHORTCUTS.forEach(s => {
      mod.modResults = AndroidConfig.Strings.setStringItem(
        [
          { $: { name: `shortcut_${s.id}_short` }, _: s.short },
          { $: { name: `shortcut_${s.id}_long` }, _: s.long },
        ],
        mod.modResults,
      );
    });
    return mod;
  });

  config = withDangerousMod(config, ['android', async mod => {
    const dir = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'shortcuts.xml'), shortcutsXml(mod.android?.package || config.android.package));
    return mod;
  }]);

  return withAndroidManifest(config, mod => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    const meta = (activity['meta-data'] ??= []);
    if (!meta.some(m => m.$['android:name'] === 'android.app.shortcuts')) {
      meta.push({ $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' } });
    }
    return mod;
  });
};
