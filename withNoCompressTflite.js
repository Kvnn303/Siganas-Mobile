const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withNoCompressTflite(config) {
  return withAppBuildGradle(config, (config) => {
    const language = config.modResults.language;
    let buildGradle = config.modResults.contents;

    if (language === 'groovy') {
      if (!buildGradle.includes("noCompress 'tflite'") && !buildGradle.includes('noCompress "tflite"')) {
        buildGradle = buildGradle.replace(
          /android\s*\{/,
          "android {\n    aaptOptions {\n        noCompress 'tflite', 'lite'\n    }\n    packagingOptions {\n        jniLibs {\n            useLegacyPackaging = true\n        }\n    }"
        );
      }
    } else if (language === 'kotlin') {
      if (!buildGradle.includes("noCompress += listOf(\"tflite\"")) {
        buildGradle = buildGradle.replace(
          /android\s*\{/,
          "android {\n    aaptOptions {\n        noCompress += listOf(\"tflite\", \"lite\")\n    }\n    packaging {\n        jniLibs {\n            useLegacyPackaging = true\n        }\n    }"
        );
      }
    }

    config.modResults.contents = buildGradle;
    return config;
  });
};
