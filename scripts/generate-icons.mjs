import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import pngToIcoModule from "png-to-ico";
import { APP_ICONS, DEFAULT_APP_ICON } from "../shared/appIcons.ts";

const pngToIco = pngToIcoModule.default ?? pngToIcoModule;
const artworkDir = new URL("../src/assets/app-icons/", import.meta.url);
const classicPath = fileURLToPath(new URL("../assets/app-icon.png", import.meta.url));
const markSource = new URL(
  "../assets/app-icon-variants/legacy-flat/flat-cobalt-mark.png",
  import.meta.url
);
const markSourcePath = fileURLToPath(markSource);
const buildDir = new URL("../build/", import.meta.url);
const rendererAssetsDir = new URL("../src/assets/", import.meta.url);
const docsAssetsDir = new URL("../docs/", import.meta.url);
const linuxIconsDir = new URL("../build/icons/", import.meta.url);
const appIconsDir = new URL("../build/app-icons/", import.meta.url);
const iconsetDir = new URL("../build/icon.iconset/", import.meta.url);
const icoPngDir = new URL("../build/ico-png/", import.meta.url);

/** The previous artwork is full-bleed; it gets the same margin and corners as the drawn icons. */
const renderClassic = async (size) => {
  const inner = Math.round((size * 824) / 1024);
  const radius = Math.round(inner * 0.2237);
  const mask = Buffer.from(
    `<svg width="${inner}" height="${inner}"><rect width="${inner}" height="${inner}" rx="${radius}" fill="#fff"/></svg>`
  );
  const artwork = await sharp(classicPath)
    .resize(inner, inner)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([
    { input: artwork, gravity: "centre" }
  ]);
};

/** `edgeToEdge` drops the macOS margin for Windows, Linux and the web. */
const renderIcon = async (id, size, outputUrl, edgeToEdge = false) => {
  let image;
  if (id === "classic") {
    image = await renderClassic(1024);
  } else {
    const small = new URL(`${id}-small.svg`, artworkDir);
    const file = size <= 48 && existsSync(small) ? small : new URL(`${id}.svg`, artworkDir);
    image = sharp(fileURLToPath(file));
  }
  let pixels = sharp(await image.png().toBuffer());
  if (edgeToEdge) pixels = pixels.extract({ left: 80, top: 80, width: 864, height: 864 });
  await pixels.resize(size, size, { kernel: sharp.kernel.lanczos3 }).png({ compressionLevel: 9 }).toFile(fileURLToPath(outputUrl));
};

const renderPng = (size, outputUrl) => renderIcon(DEFAULT_APP_ICON, size, outputUrl, true);

/** An .icns file is a list of PNGs with a four-letter type and a length each. */
const writeIcns = async (entries, outputUrl) => {
  const chunks = [];
  for (const [type, file] of entries) {
    const png = await readFile(file);
    const head = Buffer.alloc(8);
    head.write(type, 0, "ascii");
    head.writeUInt32BE(png.length + 8, 4);
    chunks.push(head, png);
  }
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(8);
  head.write("icns", 0, "ascii");
  head.writeUInt32BE(body.length + 8, 4);
  await writeFile(outputUrl, Buffer.concat([head, body]));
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
await mkdir(appIconsDir, { recursive: true });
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
      theme_color: "#4d6b55",
      background_color: "#fdfcf8",
      display: "standalone"
    },
    null,
    2
  )}\n`
);

const icnsSizes = [
  ["icp4", 16],
  ["icp5", 32],
  ["ic11", 32],
  ["ic12", 64],
  ["ic07", 128],
  ["ic13", 256],
  ["ic08", 256],
  ["ic14", 512],
  ["ic09", 512],
  ["ic10", 1024]
];

for (const [, size] of icnsSizes) {
  await renderIcon(DEFAULT_APP_ICON, size, new URL(`${size}.png`, iconsetDir));
}
await writeIcns(
  icnsSizes.map(([type, size]) => [type, new URL(`${size}.png`, iconsetDir)]),
  new URL("../build/icon.icns", import.meta.url)
);

for (const { id } of APP_ICONS) {
  await renderIcon(id, 512, new URL(`${id}.png`, appIconsDir));
}
await renderIcon("classic", 256, new URL("classic.png", artworkDir));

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
