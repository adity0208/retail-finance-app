// All monetary values are integer paise. Photos live separately so a sale
// never needs to rewrite the image library.
export const today = () => {
  const d = new Date()
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const sum = (a, f) => a.reduce((v, i) => v + f(i), 0)
export const subtotal = (lines) => sum(lines, (l) => l.price * l.qty)
export const count = (lines, code) => sum(lines, (l) => (!code || l.code === code ? l.qty : 0))
export function oneDigitApart(a, b) {
  let differences = 0
  for (let n = 0; n < 6; n++) if (a[n] !== b[n] && ++differences > 1) return false
  return differences === 1
}
export function newCode(items) {
  const occupied = new Set(items.map((i) => i.code))
  if (occupied.size >= 900000) throw Error('No free codes')
  const prefix = new Set(items.map((i) => i.code.slice(0, 3)))
  const random = new Uint32Array(1)
  for (let n = 0; ; n++) {
    const code = String(100000 + (crypto.getRandomValues(random)[0] % 900000))
    if (occupied.has(code)) continue
    if (n < 8 && prefix.has(code.slice(0, 3))) continue
    if (n < 24 && items.some((i) => oneDigitApart(i.code, code))) continue
    return code
  }
}
const num = (x) => Number.isSafeInteger(x) && x >= 0
const str = (x) => typeof x === 'string' && x.trim().length > 0 && x.length <= 100
const bool = (x) => typeof x === 'boolean'
const check = (value) => {
  if (!value) throw Error('Invalid records')
}
export function migrate(raw) {
  const state = { version: 2, items: [], bills: [], cart: [], hi: false, rev: 0 }
  if (!raw) return state
  const old = JSON.parse(raw)
  check(bool(old.hi) && Array.isArray(old.items) && Array.isArray(old.sales))
  state.hi = old.hi
  for (const i of old.items) {
    check(num(i.p) && i.p > 0 && num(i.q) && str(i.name) && str(i.h))
    state.items.push({
      name: i.name,
      h: i.h,
      code: newCode(state.items),
      price: i.p * 100,
      cost: null,
      qty: i.q,
      art: state.items.length % 4,
      photo: false,
    })
  }
  for (const s of old.sales) {
    check(num(s.k) && num(s.p) && num(s.q))
    const i = state.items[s.k],
      line = { code: i.code, name: i.name, qty: s.q, price: s.p * 100, cost: null, list: s.p * 100 }
    state.bills.push({
      id: state.bills.length + 1,
      day: s.day,
      time: '',
      total: line.price * line.qty,
      lines: [line],
      upi: s.upi,
      void: s.void,
    })
  }
  validate(state)
  return state
}
const amount = (x) => num(x) && x > 0 && x <= 99999999
const cost = (x) => x === null || (num(x) && x <= 99999999)
export function validate(s) {
  check(
    s.version === 2 &&
      bool(s.hi) &&
      Array.isArray(s.items) &&
      Array.isArray(s.bills) &&
      Array.isArray(s.cart),
  )
  const codes = new Set()
  for (const i of s.items) {
    check(
      str(i.name) &&
        str(i.h) &&
        typeof i.code === 'string' &&
        /^[1-9]\d{5}$/.test(i.code) &&
        !codes.has(i.code) &&
        num(i.qty) &&
        amount(i.price) &&
        cost(i.cost) &&
        num(i.art) &&
        bool(i.photo),
    )
    codes.add(i.code)
  }
  function checkLines(lines) {
    check(Array.isArray(lines))
    for (const l of lines)
      check(
        str(l.name) &&
          codes.has(l.code) &&
          amount(l.price) &&
          amount(l.list) &&
          l.price <= l.list &&
          cost(l.cost) &&
          num(l.qty) &&
          l.qty > 0,
      )
    check(num(subtotal(lines)))
  }
  checkLines(s.cart)
  for (const i of s.items) check(count(s.cart, i.code) <= i.qty)
  s.bills.forEach((b, k) => {
    checkLines(b.lines)
    check(
      b.id === k + 1 &&
        typeof b.day === 'string' &&
        /^\d{4}-\d\d-\d\d$/.test(b.day) &&
        typeof b.time === 'string' &&
        b.time.length <= 15 &&
        bool(b.upi) &&
        bool(b.void) &&
        num(b.total) &&
        b.total > 0 &&
        b.total <= subtotal(b.lines),
    )
  })
}
let db
const request = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
export async function init() {
  const open = indexedDB.open('kushwaha-register', 1)
  open.onupgradeneeded = () => {
    open.result.createObjectStore('shop')
    open.result.createObjectStore('photos')
  }
  db = await request(open)
  const s = await request(db.transaction('shop').objectStore('shop').get('data'))
  if (s) {
    validate(s)
    return s
  }
  const first = migrate(localStorage.getItem('thread1'))
  return commit(first)
}
export function commit(next, photos = [], replace = false) {
  validate(next)
  const rev = next.rev
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['shop', 'photos'], 'readwrite')
    const shop = tx.objectStore('shop'),
      images = tx.objectStore('photos')
    const read = shop.get('data')
    tx.onabort = () => reject(tx.error || Error('Conflict'))
    tx.oncomplete = () => resolve(next)
    read.onsuccess = () => {
      if ((read.result?.rev ?? 0) !== rev) {
        tx.abort()
        return
      }
      try {
        if (replace) images.clear()
        for (const [key, blob] of photos) images.put(blob, key)
        next.rev = rev + 1
        shop.put(next, 'data')
      } catch {
        tx.abort()
      }
    }
  })
}
export const photo = (code) => request(db.transaction('photos').objectStore('photos').get(code))
function dataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
export async function backup(s) {
  const photos = {}
  for (const i of s.items) if (i.photo) photos[i.code] = await dataURL(await photo(i.code))
  return new Blob([JSON.stringify({ state: s, photos })], { type: 'application/json' })
}
export async function readBackup(file) {
  const raw = await file.text(),
    saved = JSON.parse(raw)
  const state = saved.state || migrate(raw)
  validate(state)
  const images = []
  for (const i of state.items)
    if (i.photo) {
      const url = saved.photos[i.code]
      check(typeof url === 'string' && url.startsWith('data:image/jpeg;base64,'))
      const blob = await (await fetch(url)).blob()
      const img = await createImageBitmap(blob)
      img.close()
      images.push([i.code, blob])
    }
  return { state, images }
}
export function checkout(state, upi, total) {
  const lines = state.cart
  check(lines.length && num(total) && total > 0 && total <= subtotal(lines))
  for (const line of lines) {
    const i = state.items.find((p) => p.code === line.code)
    check(i && i.qty >= line.qty)
    i.qty -= line.qty
  }
  const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  state.bills.push({
    id: state.bills.length + 1,
    day: today(),
    time,
    total,
    lines,
    upi,
    void: false,
  })
  state.cart = []
}
export function undo(state) {
  const last = state.bills.at(-1)
  check(last && !last.void)
  for (const line of last.lines) state.items.find((i) => i.code === line.code).qty += line.qty
  last.void = true
}
