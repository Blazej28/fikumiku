// Cuts assets/fiku-zrodlo.webp into animation layers in public/postac/.
// Run: node scripts/fiku-layers.mjs
import sharp from "sharp";

const SRC = "assets/fiku-zrodlo.webp";
// Crop window (source pixels) shared by every layer; matches VIEW in src/components/Fiku.tsx.
const CROP = { left: 220, top: 30, width: 790, height: 1118 };
const SPARK = { x0: 780, y0: 80, x1: 1000, y1: 365 };
const SCALE = 0.6;

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const white = (i) => data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235;
const seen = new Uint8Array(W * H);
const st = [];
for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
while (st.length) {
  const p = st.pop();
  if (seen[p] || !white(p * 4)) continue;
  seen[p] = 1;
  data[p * 4 + 3] = 0;
  const x = p % W, y = (p / W) | 0;
  if (x > 0) st.push(p - 1);
  if (x < W - 1) st.push(p + 1);
  if (y > 0) st.push(p - W);
  if (y < H - 1) st.push(p + W);
}
for (let p = 0; p < W * H; p++) {
  if (seen[p]) continue;
  const i = p * 4, m = Math.min(data[i], data[i + 1], data[i + 2]);
  if (m > 200 && [p - 1, p + 1, p - W, p + W].some((q) => q >= 0 && q < W * H && seen[q])) data[i + 3] = Math.round((255 * (255 - m)) / 55);
}

const body = Buffer.from(data), spark = Buffer.alloc(data.length);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (x >= SPARK.x0 && x <= SPARK.x1 && y >= SPARK.y0 && y <= SPARK.y1) {
      data.copy(spark, i, i, i + 4);
      body[i + 3] = 0;
    }
    if (y >= CROP.top + CROP.height) body[i + 3] = 0; // drop the painted shadow, Fiku.tsx draws its own
  }

const out = (buf, file) =>
  sharp(buf, { raw: { width: W, height: H, channels: 4 } })
    .extract(CROP)
    .resize(Math.round(CROP.width * SCALE))
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(`public/postac/${file}`);
await out(body, "fiku-cialo.webp");
await out(spark, "fiku-iskry.webp");
console.log("ok");
