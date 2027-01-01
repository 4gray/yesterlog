// Builds the home screen widgets that nsh.json packs into the app, into widget/out:
//   node companion/widget/build.mjs ios      # needs Xcode
//   node companion/widget/build.mjs android  # needs a JDK and the Android SDK
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const here = import.meta.dirname;
const out = join(here, "out");
const run = (command, args) => execFileSync(command, args, { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" }).trim();
const sources = (folder, ending) =>
  readdirSync(folder, { recursive: true }).filter((name) => name.endsWith(ending)).map((name) => join(folder, name));
const fresh = (folder) => {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  return folder;
};

const buildIos = () => {
  const plist = join(here, "ios/Info.plist");
  const oldest = /<key>MinimumOSVersion<\/key>\s*<string>(.+)<\/string>/.exec(readFileSync(plist, "utf8"))[1];
  for (const [sdk, suffix, platform] of [["iphoneos", "", "iPhoneOS"], ["iphonesimulator", "-simulator", "iPhoneSimulator"]]) {
    const bundle = fresh(join(out, sdk, "TodayWidget.appex"));
    cpSync(plist, join(bundle, "Info.plist"));
    // App Store Connect reads which system and tools a bundle was built with from its Info.plist.
    const version = run("xcrun", ["--sdk", sdk, "--show-sdk-version"]);
    run("plutil", ["-insert", "CFBundleSupportedPlatforms", "-json", JSON.stringify([platform]), join(bundle, "Info.plist")]);
    for (const [key, value] of [["DTPlatformName", sdk], ["DTPlatformVersion", version], ["DTSDKName", `${sdk}${version}`]]) {
      run("plutil", ["-insert", key, "-string", value, join(bundle, "Info.plist")]);
    }
    run("xcrun", [
      "--sdk", sdk, "swiftc", "-O", "-parse-as-library", "-application-extension", "-module-name", "TodayWidget",
      "-target", `arm64-apple-ios${oldest}${suffix}`,
      // An extension starts in Foundation's main, which then runs the widget.
      "-Xlinker", "-e", "-Xlinker", "_NSExtensionMain",
      "-o", join(bundle, "TodayWidget"), ...sources(join(here, "ios"), ".swift")
    ]);
  }
};

const buildAndroid = () => {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(homedir(), "Library/Android/sdk");
  const android = process.env.ANDROID_JAR ?? join(sdk, "platforms/android-36/android.jar");
  if (!existsSync(android)) throw new Error(`No ${android}: sdkmanager "platforms;android-36"`);
  const classes = fresh(join(out, "classes"));
  run("javac", ["--release", "11", "-nowarn", "-classpath", android, "-d", classes, ...sources(join(here, "android"), ".java")]);
  run("jar", ["cf", join(out, "widget.jar"), "-C", classes, "."]);
};

const build = { ios: buildIos, android: buildAndroid }[process.argv[2]];
if (!build) throw new Error("Say which: ios or android");
build();
