// Monta public/perro-strip.png con los fotogramas de perra-frames/ (01.png,
// 02.png…). Todos deben medir lo mismo y tener fondo transparente.
// Uso: node scripts/make-dog-frames.mjs [carpeta]
import { readdirSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import sharp from "sharp"

const [dir = "perra-frames"] = process.argv.slice(2)
const TARGET_H = 168
const PAD = 4

const files = readdirSync(dir)
  .filter((f) => /^\d+\.png$/.test(f))
  .sort((a, b) => parseInt(a) - parseInt(b))
if (!files.length) throw new Error(`No hay fotogramas en ${dir}`)

const frames = await Promise.all(
  files.map((f) =>
    sharp(join(dir, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  ),
)
const { width, height } = frames[0].info

// Un único recorte para todos: así la perra no salta entre fotogramas.
let [x0, y0, x1, y1] = [width, height, 0, 0]
frames.forEach(({ data, info }, n) => {
  if (info.width !== width || info.height !== height)
    throw new Error(`${files[n]} no mide ${width} x ${height}`)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 32) continue
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  }
})
const left = Math.max(0, x0 - PAD)
const top = Math.max(0, y0 - PAD)
const box = {
  left,
  top,
  width: Math.min(width, x1 + PAD + 1) - left,
  height: Math.min(height, y1 + PAD + 1) - top,
}

const frameW = Math.round((box.width * TARGET_H) / box.height)
const cells = await Promise.all(
  frames.map(({ data }) =>
    sharp(data, { raw: { width, height, channels: 4 } })
      .extract(box)
      .resize(frameW, TARGET_H, { fit: "fill" })
      .png()
      .toBuffer(),
  ),
)

await sharp({
  create: {
    width: frameW * cells.length,
    height: TARGET_H,
    channels: 4,
    background: "#0000",
  },
})
  .composite(cells.map((input, n) => ({ input, left: n * frameW, top: 0 })))
  .png({ compressionLevel: 9, palette: true, quality: 90 })
  .toFile("public/perro-strip.png")

writeFileSync(
  "src/data/dogSprite.ts",
  `// Generado por scripts/make-dog-frames.mjs. No lo edites a mano.\nexport const DOG_FRAMES = ${cells.length}\nexport const DOG_ASPECT = ${(frameW / TARGET_H).toFixed(4)}\n`,
)
const kb = (statSync("public/perro-strip.png").size / 1024).toFixed(0)
console.log(
  `public/perro-strip.png: ${cells.length} fotogramas de ${frameW} x ${TARGET_H} (${kb} KB)`,
)
