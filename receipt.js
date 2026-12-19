import { subtotal } from './store.js'
export const money = (n) =>
  '₹' +
  (n / 100).toLocaleString('en-IN', {
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })
export const plain = (n) => String(n / 100)
export const billId = (b) => String(b.id).padStart(5, '0')
export const humanDate = (day) => day.split('-').reverse().join('/')
const brand = 'KUSHWAHA GARMENTS',
  address = 'K 222 World Bank Barra Kanpur'
// Use a single receipt layout for screen, WhatsApp picture and text fallback.
// Never serialize stock records or purchase prices into the customer copy.
function layout(b) {
  const rows = []
  const center = (s, style = 'center') => rows.push({ s, style })
  const pair = (s, r, style = 'row') => rows.push({ s, r, style })
  const stars = () => center('* '.repeat(19).trim(), 'stars')
  center(brand, 'brand')
  center(address, 'address')
  stars()
  center(b.upi ? 'UPI RECEIPT' : 'CASH RECEIPT', 'title')
  stars()
  pair('Bill #' + billId(b), humanDate(b.day) + (b.time ? '  ' + b.time : ''), 'meta')
  if (b.void) center('CANCELLED', 'title')
  pair('Description', 'Price', 'head')
  for (const l of b.lines) {
    pair(l.name, money(l.qty * l.price))
    pair(
      l.code + '   ' + l.qty + ' × ' + money(l.price),
      l.price < l.list ? '−' + money((l.list - l.price) * l.qty) + ' off' : '',
      'meta',
    )
  }
  stars()
  const sub = subtotal(b.lines)
  if (sub !== b.total) {
    pair('Subtotal', money(sub))
    pair('Extra discount', '−' + money(sub - b.total))
  }
  pair('Total', money(b.total), 'total')
  pair(b.void ? 'Cancelled' : b.upi ? 'Paid by UPI' : 'Paid in cash', b.void ? '—' : money(b.total))
  stars()
  center('THANK YOU!', 'title')
  return rows
}
export const billText = (b) =>
  layout(b)
    .map((o) => o.s + (o.r ? '   ' + o.r : ''))
    .join('\n')
export function imageBill(b) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const draw = (paint) => {
    let y = 38
    for (const { s, r, style } of layout(b)) {
      const size =
        { brand: 55, address: 32, stars: 32, title: 40, meta: 27, head: 34, total: 54 }[style] || 33
      const bold = ['brand', 'head', 'total', 'title'].includes(style)
      ctx.font =
        (bold ? 'bold ' : '') +
        size +
        'px ' +
        (style === 'brand' || style === 'address' ? 'Arial, sans-serif' : 'monospace')
      if ('letterSpacing' in ctx)
        ctx.letterSpacing = (style === 'brand' ? 4 : style === 'title' ? 5 : 0) + 'px'
      ctx.fillStyle = style === 'meta' ? '#434343' : '#171717'
      ctx.textBaseline = 'top'
      if (style === 'head' || style === 'stars') y += 14
      if (r === undefined) {
        ctx.textAlign = 'center'
        if (paint) ctx.fillText(s, 450, y, 830)
        y += size * 1.4
      } else {
        ctx.textAlign = 'right'
        if (paint) ctx.fillText(r, 852, y, 390)
        const room = 780 - Math.min(ctx.measureText(r).width, 390)
        ctx.textAlign = 'left'
        let line = ''
        const letters =
          typeof Intl.Segmenter === 'function'
            ? Array.from(new Intl.Segmenter().segment(s), (v) => v.segment)
            : [...s]
        for (const ch of letters) {
          if (ctx.measureText(line + ch).width > room) {
            if (paint) ctx.fillText(line, 48, y)
            y += size * 1.4
            line = ''
          }
          line += ch
        }
        if (paint) ctx.fillText(line, 48, y)
        y += size * 1.5
      }
    }
    return Math.ceil(y + 32)
  }
  const height = draw(false)
  const scale = Math.min(1, 8000 / height)
  canvas.width = Math.ceil(900 * scale)
  canvas.height = Math.ceil(height * scale)
  ctx.scale(scale, scale)
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 900, height)
  draw(true)
  return canvas
}
export function download(blob, name) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
export async function shareText(text) {
  if (navigator.share) {
    try {
      await navigator.share({ text })
      return
    } catch (e) {
      if (e.name === 'AbortError') return
    }
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener')
}
