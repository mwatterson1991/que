// Raises every CocoaPods target to at least iOS 15.1.
//
// The EAS "latest" build image moved to Xcode 27 (iOS 27.1 SDK), which
// refuses deployment targets below 15.0. A few pods still declare older
// ones (ReachabilitySwift 12.0, RNSVG 12.4, async-storage 13.4,
// react-native-view-shot 9.0), so the archive failed. This bumps them in
// the generated Podfile's post_install hook.
const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MIN = "15.1";
const MARKER = "# que: min pod deployment target";

const SNIPPET = `
    ${MARKER}
    installer.pods_project.targets.each do |t|
      t.build_configurations.each do |c|
        current = c.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current && current.to_f < ${MIN}
          c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${MIN}'
        end
      end
    end
`;

function patchPodfile(src) {
  if (src.includes(MARKER)) return src;
  const header = "post_install do |installer|";
  const start = src.indexOf(header);
  if (start === -1) {
    throw new Error("withPodDeploymentTarget: no post_install hook in Podfile");
  }
  // Insert just before the hook's closing `end` (two-space indent in the
  // Expo template) so it runs after react_native_post_install.
  const after = src.slice(start);
  const m = after.match(/\n  end\n/);
  if (m) {
    const at = start + m.index + 1;
    return src.slice(0, at) + SNIPPET.slice(1) + src.slice(at);
  }
  const at = start + header.length;
  return src.slice(0, at) + SNIPPET + src.slice(at);
}

const withPodDeploymentTarget = (config) =>
  withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, "Podfile");
      fs.writeFileSync(file, patchPodfile(fs.readFileSync(file, "utf8")));
      return cfg;
    },
  ]);

module.exports = withPodDeploymentTarget;
module.exports.patchPodfile = patchPodfile;
