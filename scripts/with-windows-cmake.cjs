const {
  withProjectBuildGradle,
  withGradleProperties,
} = require('expo/config-plugins');
const marker =
  '// Academy Mate: keep native object paths within the Windows path limit.';
const gradleFix = `
${marker}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { subproject ->
    subproject.afterEvaluate {
      def androidExtension = subproject.extensions.findByName('android')
      if (androidExtension != null) {
        androidExtension.defaultConfig.externalNativeBuild.cmake.arguments.add('-DCMAKE_OBJECT_PATH_MAX=250')
      }
    }
  }
}
`;
module.exports = function withWindowsCmakePaths(config) {
  config = withGradleProperties(config, (config) => {
    const key = 'android.overridePathCheck';
    config.modResults = config.modResults.filter(
      (item) => !(item.type === 'property' && item.key === key),
    );
    config.modResults.push({ type: 'property', key, value: 'true' });
    return config;
  });
  return withProjectBuildGradle(config, (config) => {
    if (!config.modResults.contents.includes(marker))
      config.modResults.contents =
        gradleFix + '\n' + config.modResults.contents;
    return config;
  });
};
