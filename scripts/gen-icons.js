// Generator sekali-pakai buat icon & splash — bukan bagian dari build pipeline.
// PNG dibangun manual (tanpa dependency gambar) biar bisa jalan di environment manapun.
// Bentuk logo: pin/teardrop putih dengan centang hijau di dalamnya, mengikuti
// desain "App Icon" dari Claude Design (lihat GigWork Screens.dc.html — fungsi pin()).
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function crc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

// pixelFn(x, y) -> [r,g,b,a], dengan 2x2 supersampling biar tepi nggak terlalu kasar
function buildPng(size, pixelFn) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  let offset = 0;
  for (let y = 0; y < size; y++) {
    raw[offset++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < 2; sy++) {
        for (let sx = 0; sx < 2; sx++) {
          const [pr, pg, pb, pa = 255] = pixelFn(x + (sx + 0.5) / 2, y + (sy + 0.5) / 2);
          r += pr; g += pg; b += pb; a += pa;
        }
      }
      raw[offset++] = Math.round(r / 4);
      raw[offset++] = Math.round(g / 4);
      raw[offset++] = Math.round(b / 4);
      raw[offset++] = Math.round(a / 4);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const GREEN = [22, 163, 74]; // #16A34A
const WHITE = [255, 255, 255];

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const apx = px - ax, apy = py - ay;
  const ab2 = abx * abx + aby * aby;
  let t = ab2 ? (apx * abx + apy * aby) / ab2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * abx, cy = ay + t * aby;
  const dx = px - cx, dy = py - cy;
  return Math.sqrt(dx * dx + dy * dy);
}

// Pin = lingkaran (kubah atas) digabung segitiga meruncing ke bawah (badan pin),
// mendekati path SVG asli "M50 4 C27 4 10 21 10 43 C10 67 34 90 50 108 ..."
function makePinGlyph({ centerX, glyphTop, glyphHeight, glyphWidth }) {
  const R = glyphWidth / 2;
  const circleCenterY = glyphTop + R;
  const apexY = glyphTop + glyphHeight;

  function insidePin(x, y) {
    const dxC = x - centerX, dyC = y - circleCenterY;
    if (dxC * dxC + dyC * dyC <= R * R) return true;
    if (y < circleCenterY || y > apexY) return false;
    const t = (y - circleCenterY) / (apexY - circleCenterY);
    const halfWidthAtY = R * (1 - t);
    return Math.abs(x - centerX) <= halfWidthAtY;
  }

  // Centang hijau di dalam pin, proporsi mendekati polyline asli '33,44 45,56 68,28'
  // dinormalisasi ke viewBox 0..80 (lebar pin) / 0..104 (tinggi pin) lalu di-scale.
  const nx = (fx) => centerX - glyphWidth / 2 + (fx / 80) * glyphWidth;
  const ny = (fy) => glyphTop + (fy / 104) * glyphHeight;
  const p1 = [nx(33 - 10), ny(44 - 4)];
  const p2 = [nx(45 - 10), ny(56 - 4)];
  const p3 = [nx(68 - 10), ny(28 - 4)];
  const strokeWidth = glyphWidth * 0.09;

  function insideCheck(x, y) {
    return (
      distToSegment(x, y, p1[0], p1[1], p2[0], p2[1]) <= strokeWidth / 2 ||
      distToSegment(x, y, p2[0], p2[1], p3[0], p3[1]) <= strokeWidth / 2
    );
  }

  return { insidePin, insideCheck };
}

function generateIcon(size) {
  const glyphHeight = size * 0.56;
  const glyphWidth = glyphHeight * (80 / 104);
  const glyphTop = (size - glyphHeight) / 2;
  const glyph = makePinGlyph({ centerX: size / 2, glyphTop, glyphHeight, glyphWidth });

  return buildPng(size, (x, y) => {
    if (glyph.insideCheck(x, y)) return [...GREEN, 255];
    if (glyph.insidePin(x, y)) return [...WHITE, 255];
    return [...GREEN, 255];
  });
}

function generateAdaptiveIconForeground(size) {
  const glyphHeight = size * 0.34;
  const glyphWidth = glyphHeight * (80 / 104);
  const glyphTop = (size - glyphHeight) / 2;
  const glyph = makePinGlyph({ centerX: size / 2, glyphTop, glyphHeight, glyphWidth });

  return buildPng(size, (x, y) => {
    if (glyph.insideCheck(x, y)) return [...GREEN, 255];
    if (glyph.insidePin(x, y)) return [...WHITE, 255];
    return [0, 0, 0, 0];
  });
}

function inRoundedBox(x, y, size, margin, radius) {
  const left = margin, top = margin, right = size - margin, bottom = size - margin;
  if (x < left || x >= right || y < top || y >= bottom) return false;
  const cx = x < left + radius ? left + radius : x > right - radius ? right - radius : x;
  const cy = y < top + radius ? top + radius : y > bottom - radius ? bottom - radius : y;
  if ((x < left + radius || x > right - radius) && (y < top + radius || y > bottom - radius)) {
    const dx = x - cx, dy = y - cy;
    return dx * dx + dy * dy <= radius * radius;
  }
  return true;
}

// Splash: emblem persegi translucent (mirip kotak ikon 88px di desain splash screen)
// dengan pin+centang di tengahnya. Transparan di luar supaya backgroundColor
// (#16A34A) dari plugin expo-splash-screen yang tampil sebagai latar penuh.
function generateSplashIcon(size) {
  const margin = size * 0.22;
  const radius = size * 0.1;
  const glyphHeight = size * 0.36;
  const glyphWidth = glyphHeight * (80 / 104);
  const glyphTop = (size - glyphHeight) / 2;
  const glyph = makePinGlyph({ centerX: size / 2, glyphTop, glyphHeight, glyphWidth });

  return buildPng(size, (x, y) => {
    if (glyph.insideCheck(x, y)) return [...GREEN, 255];
    if (glyph.insidePin(x, y)) return [...WHITE, 255];
    if (inRoundedBox(x, y, size, margin, radius)) return [...WHITE, 46]; // ~18% opacity
    return [0, 0, 0, 0];
  });
}

const assetsDir = path.join(__dirname, "..", "assets");
fs.mkdirSync(assetsDir, { recursive: true });
fs.writeFileSync(path.join(assetsDir, "icon.png"), generateIcon(1024));
fs.writeFileSync(path.join(assetsDir, "adaptive-icon.png"), generateAdaptiveIconForeground(1024));
fs.writeFileSync(path.join(assetsDir, "splash-icon.png"), generateSplashIcon(512));

console.log("Generated assets/icon.png, assets/adaptive-icon.png, assets/splash-icon.png");
