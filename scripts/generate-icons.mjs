import { existsSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import sharp from "sharp";
import pngToIcoModule from "png-to-ico";

const execFileAsync = promisify(execFile);
const pngToIco = pngToIcoModule.default ?? pngToIcoModule;
const source = new URL("../assets/app-icon.png", import.meta.url);
const sourcePath = fileURLToPath(source);
const markSource = new URL(
  "../assets/app-icon-variants/legacy-flat/flat-cobalt-mark.png",
  import.meta.url
);
const markSourcePath = fileURLToPath(markSource);
const buildDir = new URL("../build/", import.meta.url);
const rendererAssetsDir = new URL("../src/assets/", import.meta.url);
const docsAssetsDir = new URL("../docs/", import.meta.url);
const linuxIconsDir = new URL("../build/icons/", import.meta.url);
const iconsetDir = new URL("../build/icon.iconset/", import.meta.url);
const icoPngDir = new URL("../build/ico-png/", import.meta.url);

const renderPng = async (size, outputUrl) => {
  const cornerRadius = Math.max(1, (size * 190) / 1254);
  const alphaMask = Buffer.from(
    `<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${cornerRadius}" fill="#fff"/></svg>`
  );

  await sharp(sourcePath)
    .resize(size, size, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3
    })
    .ensureAlpha()
    .composite([{ input: alphaMask, blend: "dest-in" }])
    .png({ compressionLevel: 9 })
    .toFile(fileURLToPath(outputUrl));
};

const renderTransparentPng = async (inputPath, size, outputUrl) => {
  await sharp(inputPath)
    .resize(size, size, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3
    })
    .ensureAlpha()
    .png({ compressionLevel: 9 })
    .toFile(fileURLToPath(outputUrl));
};

await mkdir(buildDir, { recursive: true });
await mkdir(rendererAssetsDir, { recursive: true });
await mkdir(docsAssetsDir, { recursive: true });
await rm(linuxIconsDir, { recursive: true, force: true });
await mkdir(linuxIconsDir, { recursive: true });
await mkdir(iconsetDir, { recursive: true });
await mkdir(icoPngDir, { recursive: true });

await renderPng(1024, new URL("../build/icon.png", import.meta.url));
await renderPng(256, new URL("../src/assets/app-icon.png", import.meta.url));
await renderPng(512, new URL("../docs/app-icon.png", import.meta.url));
await renderTransparentPng(
  markSourcePath,
  512,
  new URL("../docs/app-mark.png", import.meta.url)
);

const webIconSizes = [
  [16, "favicon-16x16.png"],
  [32, "favicon-32x32.png"],
  [48, "favicon-48x48.png"],
  [180, "apple-touch-icon.png"],
  [192, "app-icon-192.png"],
  [512, "app-icon-512.png"],
  [1024, "app-icon-1024.png"]
];

for (const [size, filename] of webIconSizes) {
  await renderPng(size, new URL(filename, rendererAssetsDir));
}

// Icons for the in-app picker: 412px art centred on 512px, the macOS Dock margin.
const pickerSourceDir = new URL("../src/assets/app-icons/", import.meta.url);
const pickerOutputDir = new URL("../build/app-icons/", import.meta.url);
await rm(pickerOutputDir, { recursive: true, force: true });
await mkdir(pickerOutputDir, { recursive: true });

const renderPickerPng = (input, id) =>
  sharp(input)
    .resize(412, 412)
    .extend({ top: 50, bottom: 50, left: 50, right: 50, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(fileURLToPath(new URL(`${id}.png`, pickerOutputDir)));

await renderPickerPng(fileURLToPath(new URL("app-icon-1024.png", rendererAssetsDir)), "classic");
for (const file of await readdir(pickerSourceDir)) {
  await renderPickerPng(fileURLToPath(new URL(file, pickerSourceDir)), file.replace(".svg", ""));
}

const linuxIconSizes = [16, 24, 32, 48, 64, 128, 256, 512, 1024];

for (const size of linuxIconSizes) {
  await renderPng(size, new URL(`${size}x${size}.png`, linuxIconsDir));
}

await writeFile(
  new URL("../src/assets/site.webmanifest", import.meta.url),
  `${JSON.stringify(
    {
      name: "Yesterlog",
      short_name: "Yesterlog",
      description: "Local-first work memory for developers who use Jira",
      icons: [
        {
          src: "/src/assets/app-icon-192.png",
          sizes: "192x192",
          type: "image/png"
        },
        {
          src: "/src/assets/app-icon-512.png",
          sizes: "512x512",
          type: "image/png"
        }
      ],
      theme_color: "#0b8fbd",
      background_color: "#061325",
      display: "standalone"
    },
    null,
    2
  )}\n`
);

const iconsetSizes = [
  [16, "icon_16x16.png"],
  [32, "icon_16x16@2x.png"],
  [32, "icon_32x32.png"],
  [64, "icon_32x32@2x.png"],
  [128, "icon_128x128.png"],
  [256, "icon_128x128@2x.png"],
  [256, "icon_256x256.png"],
  [512, "icon_256x256@2x.png"],
  [512, "icon_512x512.png"],
  [1024, "icon_512x512@2x.png"]
];

for (const [size, filename] of iconsetSizes) {
  await renderPng(size, new URL(filename, iconsetDir));
}

if (existsSync("/usr/bin/iconutil")) {
  await execFileAsync("iconutil", [
    "-c",
    "icns",
    fileURLToPath(iconsetDir),
    "-o",
    fileURLToPath(new URL("../build/icon.icns", import.meta.url))
  ]);
} else {
  console.warn("iconutil not found; skipping build/icon.icns generation.");
}

const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoPngPaths = [];

for (const size of icoSizes) {
  const output = new URL(`icon-${size}.png`, icoPngDir);
  await renderPng(size, output);
  icoPngPaths.push(fileURLToPath(output));
}

const icoBuffer = await pngToIco(icoPngPaths);
await writeFile(new URL("../build/icon.ico", import.meta.url), icoBuffer);
await writeFile(new URL("../src/assets/favicon.ico", import.meta.url), icoBuffer);

await rm(iconsetDir, { recursive: true, force: true });
await rm(icoPngDir, { recursive: true, force: true });

console.log("Generated Electron, renderer, and favicon icons.");
