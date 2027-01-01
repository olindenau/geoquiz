const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const KEEP_MARKER = '-keep class * extends expo.modules.interfaces.taskManager.TaskConsumer';
const KEEP_RULE = `# Keep task consumers created by reflection (Expo issue #56111).
-keep class * extends expo.modules.interfaces.taskManager.TaskConsumer {
  public <init>(android.content.Context, expo.modules.interfaces.taskManager.TaskManagerUtilsInterface);
  public static int VERSION;
}`;

module.exports = function withLocationNextProguard(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      if (config.modRequest.introspect) {
        return config;
      }

      const platformRoot =
        config.modRequest.platformProjectRoot ||
        path.join(config.modRequest.projectRoot, 'android');
      const target = path.join(platformRoot, 'app', 'proguard-rules.pro');
      const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';

      if (!current.includes(KEEP_MARKER)) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.appendFileSync(target, `${current ? '\n' : ''}${KEEP_RULE}\n`);
      }
      return config;
    },
  ]);
};
