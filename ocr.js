// Six separate, dark handwritten digits on a plain light label.
// Small convolutional model trained on MNIST and rendered type specimens.
// All image processing and inference stay on this device.
let model
async function weights() {
  if (!model) {
    const response = await fetch('./digits.bin')
    if (!response.ok) throw Error('model')
    model = new Float32Array(await response.arrayBuffer())
  }
  return model
}
function classify(input, w) {
  let offset = 0
  function take(n) {
    offset += n
    return w.subarray(offset - n, offset)
  }
  function layer(data, side, cin, cout, pool = 2) {
    const kernel = take(cin * cout * 9),
      bias = take(cout)
    const half = side / pool,
      out = new Float32Array(half * half * cout)
    for (let f = 0; f < cout; f++)
      for (let y = 0; y < side; y++)
        for (let x = 0; x < side; x++) {
          let score = bias[f]
          for (let c = 0; c < cin; c++)
            for (let j = -1; j <= 1; j++) {
              if (y + j < 0 || y + j >= side) continue
              const k = ((f * cin + c) * 3 + j + 1) * 3,
                at = (c * side + y + j) * side + x
              if (x) score += data[at - 1] * kernel[k]
              score += data[at] * kernel[k + 1]
              if (x + 1 < side) score += data[at + 1] * kernel[k + 2]
            }
          const to = (f * half + Math.floor(y / pool)) * half + Math.floor(x / pool)
          if (score > out[to]) out[to] = score
        }
    return out
  }
  function dense(data, n, relu) {
    const kernel = take(data.length * n),
      out = take(n).slice()
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < data.length; j++) out[i] += kernel[i * data.length + j] * data[j]
      if (relu && out[i] < 0) out[i] = 0
    }
    return out
  }
  const c1 = layer(input, 24, 1, 8)
  const c2 = layer(c1, 12, 8, 24)
  const logits = dense(dense(layer(c2, 6, 24, 32, 1), 72, true), 10, false)
  if (offset !== w.length) throw Error('Unexpected weights')
  const max = Math.max(...logits)
  return Array.from(logits, (v) => Math.exp(v - max))
}
function segment(gray, width, height, threshold) {
  const seen = new Uint8Array(gray.length),
    queue = new Int32Array(gray.length),
    boxes = []
  for (let i = 0; i < gray.length; i++) {
    if (seen[i] || gray[i] > threshold) continue
    let x0 = width,
      x1 = 0,
      y0 = height,
      y1 = 0,
      len = 1
    queue[0] = i
    seen[i] = 1
    for (let j = 0; j < len; j++) {
      const p = queue[j],
        x = p % width,
        y = Math.floor(p / width)
      x0 = Math.min(x, x0)
      y0 = Math.min(y, y0)
      x1 = Math.max(x, x1)
      y1 = Math.max(y, y1)
      for (let v = Math.max(0, y - 1); v <= Math.min(y + 1, height - 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(x + 1, width - 1); u++) {
          const z = v * width + u
          if (!seen[z] && gray[z] <= threshold) {
            seen[z] = 1
            queue[len++] = z
          }
        }
      }
    }
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1
    if (h >= 8 && w < h * 1.7 && len >= 11 && w < width * 0.3 && h < height * 0.99)
      boxes.push({ x0, y0, w, h, len })
  }
  boxes.sort((a, b) => b.h - a.h)
  if (boxes.length < 6) return null
  const six = boxes.slice(0, 6).sort((a, b) => a.x0 - b.x0)
  const ref = boxes[2].h
  if (
    six.some((b) => b.h < 0.48 * ref || b.h > ref * 1.9 || Math.abs(b.y0 - boxes[2].y0) > ref * 0.8)
  )
    return null
  return six.map((b) => {
    const out = new Float32Array(24 * 24)
    const scale = 18 / Math.max(b.w, b.h)
    const w = Math.max(2, Math.round(b.w * scale)),
      h = Math.round(b.h * scale)
    // Average four sub-pixels to preserve thin lines after scaling.
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        for (const v of [0.2, 0.7])
          for (const u of [0.2, 0.7]) {
            const src =
              (b.y0 + Math.floor(((y + v) * b.h) / h)) * width +
              b.x0 +
              Math.floor(((x + u) * b.w) / w)
            if (gray[src] <= threshold)
              out[(y + ((24 - h) >> 1)) * 24 + x + ((24 - w) >> 1)] += 0.25
          }
      }
    return out
  })
}
export function frame(source, crop = false) {
  const sw = source.videoWidth || source.width,
    sh = source.videoHeight || source.height
  if (!sw || !sh) throw Error('No image')
  const w = crop ? Math.min(sw, sh) * 0.88 : sw,
    h = crop ? w / 4 : sh
  const canvas = document.createElement('canvas')
  const ratio = Math.min(1, 1000 / w, 850 / h)
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, canvas.width, canvas.height)
  return canvas
}
export async function readCode(canvas) {
  const weightsData = await weights()
  const { width, height } = canvas
  const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
  const gray = new Uint8Array(width * height),
    hist = new Uint32Array(256)
  let sum = 0
  for (let i = 0; i < gray.length; i++) {
    const v = ((3 * pixels[i * 4] + 6 * pixels[i * 4 + 1] + pixels[i * 4 + 2]) / 10) | 0
    gray[i] = v
    hist[v]++
    sum += v
  }
  // Otsu threshold, with two extra exposures for uneven light.
  let best = 0,
    t = 125,
    count = 0,
    total = 0
  for (let v = 0; v < 255; v++) {
    count += hist[v]
    total += v * hist[v]
    if (!count || count === gray.length) continue
    const score = (total * gray.length - sum * count) ** 2 / (count * (gray.length - count))
    if (score > best) {
      best = score
      t = v
    }
  }
  const scores = Array.from({ length: 6 }, () => Array(10).fill(0))
  let tries = 0,
    previous
  for (const cutoff of [...new Set([t, Math.min(225, t + 28), Math.max(0, t - 20)])]) {
    const digits = segment(gray, width, height, cutoff)
    if (!digits) continue
    if (previous && digits.every((d, k) => d.every((x, i) => previous[k][i] === x))) continue
    previous = digits
    tries++
    digits.forEach((digit, k) => {
      const normal = classify(digit, weightsData)
      const thick = digit.map((v, i) => Math.max(v, digit[i - 1] || 0, digit[i - 24] || 0))
      const extra = classify(thick, weightsData)
      normal.forEach((s, n) => (scores[k][n] += s + extra[n] * 0.6))
    })
  }
  return tries ? scores.map((s) => s.indexOf(Math.max(...s))).join('') : ''
}
