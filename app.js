import {
  init,
  commit,
  checkout,
  undo,
  oneDigitApart,
  newCode,
  photo,
  backup,
  readBackup,
  count,
  subtotal,
  sum,
  today,
} from './store.js'
import {
  billId,
  plain,
  money,
  humanDate,
  billText,
  imageBill,
  shareText,
  download,
} from './receipt.js'
import { art } from './art.js'
import { frame, readCode } from './ocr.js'

const $ = (s) => document.querySelector(s),
  main = $('main'),
  box = $('dialog')
const audio = new Audio('sale.wav')
const iconPaths = {
  shop: 'M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 0 1 8 0v4',
  stock: 'M3 4h18v5H3zM5 9v12h14V9M10 13h4',
  receipt: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 13h6',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  add: 'M12 4v16M4 12h16',
  close: 'M6 6l12 12M18 6 6 18',
  right: 'M9 5l7 7-7 7',
  tick: 'M4 12l5 5L20 6',
  back: 'M12 5l-7 7 7 7M5 12h16',
  share: 'M12 15V3M7 8l5-5 5 5M5 12H3v9h18v-9h-2',
  gallery: 'M3 4h18v16H3zM4 18l6-7 4 4 2-2 5 5M16 8h.1',
  undo: 'M9 5l-6 6 6 6M4 11h10q7 0 7 8',
  cart: 'M2 4h3l3 12h11l3-9H6M9 20h1M18 20h1',
  language: 'M2 6h12M8 3v3M5 9q2 5 7 7M11 6q-1 7-8 11M12 21l5-12 5 12M14 17h6',
}
const icon = (k) =>
  k
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      iconPaths[k] +
      '"/></svg>'
    : ''
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const t = (en, hi) => (state?.hi ? hi : en)
const names = () => t(['Kurti', 'Saree', 'Shirt', 'Kids'], ['कुर्ती', 'साड़ी', 'शर्ट', 'बच्चे'])
const button = (label, act, cls = '', ic = '') =>
  '<button type="button" data-act="' +
  act +
  '" class="' +
  cls +
  '">' +
  icon(ic) +
  label +
  '</button>'
const attr = (e, v) => e.setAttribute('aria-pressed', String(v))
const method = (u) => (u ? 'UPI' : t('Cash', 'नकद'))
const title = (i) => esc(state.hi ? i.h : i.name)
const itemFor = (code) => state.items.find((i) => i.code === code)
const stock = (i) =>
  '<span class="badge ' +
  (i.qty < 5 ? 'low' : '') +
  '">' +
  t(i.qty + ' left', 'शेष ' + i.qty) +
  '</span>'
const idText = (code) => '<span class="no">' + code + '</span>'
const allowedMoney = (v) => /^\d{1,6}(\.\d{1,2})?$/.test(v) && +v > 0
const paise = (v) => Math.round(Number(v) * 100)
const amtField = (id, label, value = '') =>
  '<label>' +
  label +
  '<input required inputmode="decimal" autocomplete="off" id="' +
  id +
  '" placeholder="₹" maxlength="9" value="' +
  value +
  '"></label>'
const quantity = (q) =>
  '<div><label for="qty">' +
  t('Quantity', 'पीस') +
  '</label><div class="quantity">' +
  button('−', 'minus') +
  '<input required id="qty" type="number" inputmode="numeric" min="1" max="999999" value="' +
  q +
  '">' +
  button('+', 'plus') +
  '</div></div>'
const fileBtn = (label, id, camera = false) =>
  '<label class="file">' +
  icon(camera ? 'camera' : 'gallery') +
  label +
  '<input id="' +
  id +
  '" type="file" accept="image/*" ' +
  (camera ? 'capture="environment"' : '') +
  '></label>'
const colors = ['#ffe5d9', '#eae6ff', '#daedfe', '#ffedbf']
let state,
  tab = 0,
  busy = false,
  day = today(),
  viewDay = day,
  query = '',
  ready = false,
  toastTimer
let dialogClick,
  cleanup,
  modalToken = 0
const urls = new Map()
function pic(i) {
  return (
    '<span class="pic" style="--wash:' +
    colors[i.art % 4] +
    '">' +
    (i.photo
      ? '<img loading="lazy" decoding="async" data-code="' + i.code + '" alt="' + title(i) + '">'
      : art(i.art)) +
    '</span>'
  )
}
function showPhotos(root) {
  for (const img of root.querySelectorAll('img[data-code]')) {
    const code = img.dataset.code
    if (!urls.has(code))
      urls.set(
        code,
        photo(code).then((blob) => URL.createObjectURL(blob)),
      )
    urls
      .get(code)
      .then((url) => {
        if (img.isConnected) img.src = url
      })
      .catch(() => {
        img.alt = t('Photo missing', 'फोटो नहीं मिली')
      })
  }
}
function clearPhoto(code) {
  urls
    .get(code)
    ?.then((url) => URL.revokeObjectURL(url))
    .catch(() => {})
  urls.delete(code)
}
function toast(s) {
  clearTimeout(toastTimer)
  $('#toast').textContent = s
  $('#toast').hidden = false
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 3000)
}
function dismiss() {
  modalToken++
  cleanup?.()
  cleanup = null
  dialogClick = null
  if (box.open) box.close()
  box.innerHTML = ''
}
box.oncancel = (e) => {
  e.preventDefault()
  if (!busy) dismiss()
}
function modal(heading, body, action, finish) {
  dismiss()
  box.innerHTML =
    '<div class="top"><h2 id="title">' +
    heading +
    '</h2><button type="button" aria-label="' +
    t('Close', 'बंद करें') +
    '" data-act="close">' +
    icon('close') +
    '</button></div>' +
    body
  dialogClick = action
  cleanup = finish
  box.showModal()
  box.scrollTop = 0
  showPhotos(box)
}
function err(s) {
  const e = $('#error')
  if (e) {
    e.textContent = s
    e.scrollIntoView({ block: 'nearest' })
  } else alert(s)
}
function footer(label, act = 'save') {
  return (
    '<footer class="stack"><div class="error" id="error" role="alert"></div>' +
    button(label, act, 'primary wide', 'tick') +
    '</footer>'
  )
}
async function save(s, photos = [], restore = false) {
  if (busy) return false
  busy = true
  let saved
  try {
    saved = await commit(s, photos, restore)
  } catch (e) {
    console.error(e)
    busy = false
    err(
      e.message === 'Conflict'
        ? t(
            'This shop changed in another tab. Reload before retrying.',
            'दूसरे टैब में बदलाव हुआ। पेज फिर खोलें।',
          )
        : t(
            'Unable to save. Check available storage and try again.',
            'दर्ज नहीं हुआ। फ़ोन में खाली जगह जाँचें।',
          ),
    )
    return false
  }
  try {
    if (restore) for (const key of urls.keys()) clearPhoto(key)
    for (const [code] of photos) clearPhoto(code)
    state = saved
    dismiss()
    query = ''
    render()
    window.scrollTo(0, 0)
    if (photos.length) navigator.storage?.persist?.().catch(() => {})
    return true
  } finally {
    busy = false
  }
}
function status() {
  $('#status').textContent = ready
    ? t('✓ Ready offline · Saved on this device', '✓ ऑफ़लाइन तैयार · इसी फ़ोन पर सेव')
    : t('Preparing offline access…', 'ऑफ़लाइन तैयारी जारी है…')
}
function dock() {
  $('nav').innerHTML = [t('Sell', 'बिक्री'), t('Stock', 'स्टॉक'), t('Hisab', 'हिसाब')]
    .map((s, k) =>
      button(s, 'tab:' + k, k === tab ? 'active' : '', ['shop', 'stock', 'receipt'][k]),
    )
    .join('')
  $('#cartbar').innerHTML = state.cart.length
    ? button(
        '<span class="grow">' +
          t('Cart', 'कार्ट') +
          ' · ' +
          count(state.cart) +
          '</span><strong>' +
          money(subtotal(state.cart)) +
          ' ›</strong>',
        'cart',
        'bar wide primary',
        'cart',
      )
    : ''
}
function render() {
  day = today()
  document.documentElement.lang = t('en', 'hi')
  $('#language').hidden = false
  $('#language').innerHTML = icon('language') + t('हिन्दी', 'English')
  dock()
  status()
  if (tab === 2) {
    hisab()
    return
  }
  const sell = tab === 0
  const hero =
    '<section class="hero"><h1>' +
    (sell
      ? t('Find a product', 'सामान खोजें')
      : t(
          'Stock · ' + sum(state.items, (i) => i.qty) + ' pieces',
          'स्टॉक · ' + sum(state.items, (i) => i.qty) + ' पीस',
        )) +
    '</h1><p>' +
    t('Type the first 3 digits or scan the code.', 'पहले 3 अंक लिखें या कोड स्कैन करें।') +
    '</p><div class="search"><label>' +
    icon('search') +
    '<input id="lookup" type="search" inputmode="numeric" aria-label="' +
    t('Product code', 'प्रोडक्ट कोड') +
    '" autocomplete="off" placeholder="' +
    t('6-digit code', '6 अंकों का कोड') +
    '" maxlength="6" value="' +
    query +
    '"></label>' +
    button(t('Scan', 'स्कैन'), 'scan', 'gold', 'camera') +
    '</div></section>'
  const last = state.bills.at(-1)
  const recent =
    sell && last && !last.void
      ? '<section class="panel gap"><div class="row"><strong>' +
        t('Last bill', 'पिछला बिल') +
        ' #' +
        billId(last) +
        '</strong>' +
        money(last.total) +
        '</div><div class="seg gap">' +
        button(t('View bill', 'बिल देखें'), 'bill:' + last.id, 'soft') +
        button(t('Undo sale', 'रद्द करें'), 'undo', '', 'undo') +
        '</div></section>'
      : ''
  main.innerHTML = hero + '<div id="results"></div>' + recent
  $('#lookup').oninput = (e) => {
    query = e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6)
    results()
  }
  results()
}
function results() {
  const list = $('#results'),
    sell = tab === 0
  let items = state.items.filter((i) => i.code.startsWith(query)).reverse()
  const uncertain = query.length === 6 && !items.length
  if (uncertain) items = state.items.filter((i) => oneDigitApart(i.code, query))
  const heading =
    '<div class="row spaced"><h2>' +
    (!state.items.length
      ? t('New stock', 'नया स्टॉक')
      : query
        ? t('Matches', 'नतीजे')
        : t('Products', 'सामान')) +
    '</h2>' +
    button(t('Add product', 'नया जोड़ें'), 'new', 'primary', 'add') +
    '</div>'
  if (query && query.length < 3) {
    list.innerHTML =
      '<p class="spaced muted">' + t('Enter at least 3 digits.', 'कम से कम 3 अंक लिखें।') + '</p>'
    return
  }
  if (!state.items.length && !query) {
    list.innerHTML =
      heading +
      '<p class="muted">' +
      t(
        'Choose a category to add your first product.',
        'पहला प्रोडक्ट जोड़ने के लिए श्रेणी चुनें।',
      ) +
      '</p><div class="grid starter gap">' +
      names()
        .map((name, art) =>
          button(pic({ art }) + '<strong>' + name + '</strong>', 'new:' + art, 'tile'),
        )
        .join('') +
      '</div>'
    return
  }
  const caution =
    uncertain && items.length
      ? '<p class="panel warn spaced">' +
        t(
          'No exact match. These codes differ by one digit. Check the photo and tag.',
          'कोड नहीं मिला। इनसे एक अंक अलग है। फोटो और टैग जाँचें।',
        ) +
        '</p>'
      : ''
  list.innerHTML =
    heading +
    caution +
    (items.length
      ? '<div class="' +
        (sell && !query ? 'grid' : 'stack') +
        '">' +
        items
          .map((i) => {
            const act = sell && i.qty ? 'sell:' : 'edit:'
            if (sell && !query)
              return button(
                pic(i) +
                  idText(i.code) +
                  '<strong>' +
                  title(i) +
                  '</strong><span class="row"><span class="money">' +
                  money(i.price) +
                  '</span>' +
                  (i.qty
                    ? stock(i)
                    : '<span class="badge low">' + t('+ Restock', 'स्टॉक भरें') + '</span>') +
                  '</span>',
                act + i.code,
                'tile',
              )
            return button(
              pic(i) +
                '<span class="grow">' +
                idText(i.code) +
                '<strong>' +
                title(i) +
                '</strong><span>' +
                money(i.price) +
                ' · ' +
                stock(i) +
                '</span></span>' +
                (act === 'edit:' ? '<small>' + t('Restock', 'स्टॉक भरें') + '</small>' : '') +
                icon('right'),
              act + i.code,
              'finder',
            )
          })
          .join('') +
        '</div>'
      : '<div class="panel">' +
        t(
          'No matching code. Check the digits or scan again.',
          'कोड नहीं मिला। अंक जाँचें या फिर स्कैन करें।',
        ) +
        '</div>')
  showPhotos(list)
}
async function compress(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, 1100 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.width * scale))
  canvas.height = Math.max(1, Math.round(img.height * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('photo'))), 'image/jpeg', 0.86),
  )
}
function stockForm(product, category) {
  let blob,
    url,
    pending = false,
    sequence = 0,
    chosen = category
  const fresh = !product
  const start = product ? title(product) : category === undefined ? '' : names()[category]
  modal(
    fresh ? t('Add product', 'नया प्रोडक्ट') : t('Edit & restock', 'बदलें और स्टॉक भरें'),
    '<form class="stack">' +
      (product
        ? '<div class="product">' +
          pic(product) +
          '<div>' +
          idText(product.code) +
          '<br>' +
          stock(product) +
          '</div></div>'
        : '') +
      '<img id="preview" class="preview" alt="" hidden><div class="seg">' +
      fileBtn(t('Camera', 'कैमरा'), 'take', true) +
      fileBtn(t('Gallery', 'गैलरी'), 'album') +
      '</div>' +
      '<label>' +
      (fresh ? t('Product name (optional)', 'नाम (वैकल्पिक)') : t('Product name', 'कपड़े का नाम')) +
      '<input id="name" maxlength="60" value="' +
      (product ? start : esc(start)) +
      '" placeholder="' +
      t('e.g. Blue kurti M', 'जैसे नीली कुर्ती M') +
      '"></label>' +
      (fresh
        ? '<div class="categories">' +
          names()
            .map((n, k) => button(n, 'category:' + k, 'soft'))
            .join('') +
          '</div>'
        : '') +
      '<div class="pair">' +
      amtField('cost', t('Cost ₹', 'खरीद ₹'), product?.cost != null ? plain(product.cost) : '') +
      amtField('price', t('Selling ₹', 'बिक्री ₹'), product ? plain(product.price) : '') +
      '</div>' +
      quantity(fresh ? 1 : 0)
        .replace(
          t('Quantity', 'पीस'),
          fresh ? t('Quantity', 'पीस') : t('Pieces to add', 'कितने पीस जोड़ें'),
        )
        .replace('min="1"', fresh ? 'min="1"' : 'min="0"') +
      '<div class="seg">' +
      [5, 10, 20].map((n) => button(n, 'qty:' + n)).join('') +
      '</div>' +
      (fresh
        ? ''
        : '<small>' +
          t(
            'Set quantity to 0 to edit only. Use a new product for a different purchase cost.',
            'सिर्फ बदलाव के लिए 0 रखें। नई लागत वाले माल के लिए नया प्रोडक्ट जोड़ें।',
          ) +
          '</small>') +
      footer(
        fresh ? t('Add & get code', 'जोड़ें और कोड पाएँ') : t('Save stock', 'स्टॉक दर्ज करें'),
      ) +
      '</form>',
    async (act, arg) => {
      const q = $('#qty')
      if (act === 'category') {
        chosen = +arg
        $('#name').value = names()[chosen]
        $('#name').blur()
        box.querySelectorAll('.categories button').forEach((e, k) => attr(e, k === chosen))
      }
      if (act === 'plus') q.stepUp()
      if (act === 'minus') q.stepDown()
      if (act === 'qty') q.value = arg
      if (act !== 'save' || pending || !$('form').reportValidity()) return
      const name = $('#name').value.trim(),
        price = $('#price').value,
        cost = $('#cost').value
      if (!fresh && !name) return err(t('Enter a product name.', 'नाम लिखें।'))
      if (!allowedMoney(price) || !allowedMoney(cost))
        return err(t('Enter positive prices, up to ₹9,99,999.99.', 'सही दाम लिखें।'))
      if (
        +price < +cost &&
        !confirm(t('Selling below cost. Continue?', 'खरीद से कम दाम है। आगे बढ़ें?'))
      )
        return
      if (
        product &&
        state.cart.some((l) => l.code === product.code) &&
        (paise(price) !== product.price || paise(cost) !== product.cost || name !== start)
      )
        return err(
          t(
            'Remove this item from the cart before changing its details.',
            'बदलाव से पहले इसे कार्ट से हटाएँ।',
          ),
        )
      const next = structuredClone(state)
      const i = product
        ? next.items.find((x) => x.code === product.code)
        : { code: newCode(next.items), qty: 0, art: chosen ?? 0, photo: false }
      if (!product || start !== name) {
        i.name = name || 'Garment'
        i.h = name || 'कपड़ा'
        if (chosen !== undefined && name === names()[chosen]) {
          i.name = ['Kurti', 'Saree', 'Shirt', 'Kids'][chosen]
          i.h = ['कुर्ती', 'साड़ी', 'शर्ट', 'बच्चे'][chosen]
        }
      }
      i.qty += +q.value
      i.price = paise(price)
      i.cost = paise(cost)
      if (blob) i.photo = true
      if (fresh) next.items.push(i)
      if (await save(next, blob ? [[i.code, blob]] : [])) {
        if (fresh) tag(i)
        else toast(t('Stock updated', 'स्टॉक दर्ज हुआ'))
      }
    },
    () => {
      if (url) URL.revokeObjectURL(url)
    },
  )
  if (fresh) box.querySelectorAll('.categories button').forEach((e, k) => attr(e, k === chosen))
  const token = modalToken
  $('form').onsubmit = (e) => {
    e.preventDefault()
    if (!busy) dialogClick('save')
  }
  async function choose(e) {
    const file = e.target.files[0]
    if (!file) return
    const seq = ++sequence
    pending = true
    box.querySelector('[data-act="save"]').disabled = true
    try {
      const image = await compress(file)
      if (token !== modalToken || seq !== sequence) return
      blob = image
      if (url) URL.revokeObjectURL(url)
      url = URL.createObjectURL(blob)
      $('#preview').src = url
      $('#preview').hidden = false
      $('#error').textContent = ''
    } catch {
      if (token === modalToken) err(t('Choose another JPG or PNG photo.', 'दूसरी फोटो चुनें।'))
    } finally {
      if (token === modalToken && seq === sequence) {
        pending = false
        box.querySelector('[data-act="save"]').disabled = false
      }
    }
  }
  $('#take').onchange = $('#album').onchange = choose
}
function tag(i) {
  modal(
    t('Product added', 'प्रोडक्ट जुड़ गया'),
    '<div class="stack center"><div class="product">' +
      pic(i) +
      '<div>' +
      title(i) +
      '<br>' +
      stock(i) +
      '</div></div><p>' +
      t('Write this code on the tag or box', 'टैग या डिब्बे पर यह कोड लिखें') +
      '</p><div class="bigcode">' +
      i.code +
      '</div><p class="hint">' +
      t(
        'Use a dark pen on white paper. Leave a small gap between each digit.',
        'सफेद कागज़ पर गहरे पेन से अंक अलग-अलग लिखें।',
      ) +
      '</p>' +
      button(t('Add next product', 'अगला प्रोडक्ट जोड़ें'), 'next', 'primary', 'add') +
      button(t('Done', 'हो गया'), 'close') +
      '</div>',
    (a) => {
      if (a === 'next') stockForm()
    },
  )
}
function sellForm(i, index = -1) {
  const edited = state.cart[index]
  const available = i.qty - count(state.cart, i.code) + (edited?.qty || 0)
  if (!available) {
    if (i.qty) cart()
    else stockForm(i)
    return
  }
  const discounted = Math.round((i.price * 9) / 10)
  const thumb = i.photo
    ? '<button class="zoom" type="button" data-act="zoom" aria-expanded="false" aria-label="' +
      t('Enlarge photo', 'फोटो बड़ी करें') +
      '">' +
      pic(i) +
      icon('search') +
      '</button>'
    : pic(i)
  const fields =
    '<div class="product">' +
    thumb +
    '<div>' +
    idText(i.code) +
    '<h3>' +
    title(i) +
    '</h3>' +
    stock(i) +
    '</div></div>' +
    '<div class="panel pair"><div><small>' +
    t('Cost', 'खरीद') +
    '</small><h2>' +
    (i.cost === null ? '—' : money(i.cost)) +
    '</h2></div><div><small>' +
    t('Selling price', 'बिक्री मूल्य') +
    '</small><h2>' +
    money(i.price) +
    '</h2></div></div>' +
    '<div class="seg">' +
    button(t('10% off', '10% छूट'), 'off') +
    button(t('Reset', 'मूल दाम'), 'reset') +
    '</div>' +
    amtField(
      'ask',
      t('Final price per piece ₹', 'प्रति पीस तय दाम ₹'),
      plain(edited?.price ?? i.price),
    ) +
    '<div id="linehint" class="hint"></div>' +
    quantity(edited?.qty || 1) +
    footer('')
  modal(
    edited ? t('Edit cart item', 'कार्ट में बदलें') : t('Add to cart', 'कार्ट में जोड़ें'),
    '<form class="stack">' + fields + '</form>',
    async (act) => {
      const q = $('#qty'),
        field = $('#ask')
      if (act === 'zoom') {
        const button = $('.zoom'),
          expanded = button.parentElement.classList.toggle('large')
        button.setAttribute('aria-expanded', String(expanded))
        return
      }
      if (act === 'off')
        field.value = plain(paise(field.value) === discounted ? i.price : discounted)
      if (act === 'reset') field.value = plain(i.price)
      if (act === 'minus') q.stepDown()
      if (act === 'plus') q.stepUp()
      recalc()
      if (act !== 'save' || !$('form').reportValidity()) return
      const price = paise(field.value)
      if (!allowedMoney(field.value) || price > i.price)
        return err(
          t('Enter a price between ₹0.01 and ', '₹0.01 से इतना दाम रखें ') + money(i.price),
        )
      const next = structuredClone(state)
      const line = { code: i.code, name: i.name, price, qty: +q.value, list: i.price, cost: i.cost }
      if (edited) next.cart[index] = line
      else {
        const same = next.cart.find((l) => l.code === line.code && l.price === price)
        if (same) same.qty += line.qty
        else next.cart.push(line)
      }
      if (await save(next)) {
        if (edited) cart()
        else toast(t('Added to cart', 'कार्ट में जुड़ गया'))
      }
    },
  )
  const q = $('#qty'),
    field = $('#ask')
  q.max = available
  function recalc() {
    const v = paise(field.value),
      valid = allowedMoney(field.value) && v <= i.price
    attr($('[data-act="off"]'), v === discounted && v !== i.price)
    $('[data-act="minus"]').disabled = +q.value <= 1
    $('[data-act="plus"]').disabled = +q.value >= available
    const hint = $('#linehint')
    hint.classList.toggle('warn', v < i.cost || !valid)
    hint.textContent = !valid
      ? t('Check price', 'दाम जाँचें')
      : v < i.cost
        ? t('Below cost', 'खरीद से कम')
        : v === i.price
          ? ''
          : t('Discount per piece ', 'प्रति पीस छूट ') + money(i.price - v)
    const msg = edited ? t('Update', 'बदलें') : t('Add to cart', 'कार्ट में जोड़ें')
    $('[data-act="save"]').textContent =
      msg + (valid && q.value && q.validity.valid ? ' · ' + money(v * +q.value) : '')
    $('#error').textContent = ''
  }
  field.onfocus = () => field.select()
  $('form').oninput = recalc
  $('form').onsubmit = (e) => {
    e.preventDefault()
    if (!busy) dialogClick('save')
  }
  recalc()
}
function cart() {
  const lines = state.cart
  if (!lines.length) {
    dismiss()
    return
  }
  const body = lines
    .map((l, k) => {
      const i = itemFor(l.code)
      return (
        '<article class="panel cartline"><div class="product">' +
        pic(i) +
        '<div class="grow">' +
        title(i) +
        '<small>' +
        l.code +
        ' · ' +
        l.qty +
        ' × ' +
        money(l.price) +
        '</small></div><strong>' +
        money(l.qty * l.price) +
        '</strong></div><div class="seg gap">' +
        button(t('Edit', 'बदलें'), 'edit:' + k) +
        button(t('Remove', 'हटाएँ'), 'remove:' + k, 'danger') +
        '</div></article>'
      )
    })
    .join('')
  modal(
    t('Cart · ', 'कार्ट · ') + count(lines),
    '<div class="stack">' +
      body +
      button(t('Add another product', 'और सामान जोड़ें'), 'again', 'soft', 'add') +
      '<footer class="stack"><div class="row"><h2>' +
      t('Subtotal', 'कुल') +
      '</h2><h2>' +
      money(subtotal(lines)) +
      '</h2></div>' +
      button(t('Review bill', 'बिल जाँचें'), 'pay', 'primary wide', 'receipt') +
      '</footer></div>',
    async (a, k) => {
      if (a === 'edit') sellForm(itemFor(lines[k].code), +k)
      if (a === 'remove') {
        const next = structuredClone(state)
        next.cart.splice(+k, 1)
        if (await save(next)) cart()
      }
      if (a === 'again') {
        dismiss()
        go(0)
      }
      if (a === 'pay') payment()
    },
  )
}
function payment() {
  let upi = false
  const lines = state.cart,
    sub = subtotal(lines)
  const cost = sum(lines, (l) => (l.cost ?? 0) * l.qty)
  const details = lines
    .map(
      (l) =>
        '<div class="row"><span class="grow">' +
        esc(l.name) +
        ' × ' +
        l.qty +
        '</span>' +
        money(l.price * l.qty) +
        '</div>',
    )
    .join('')
  modal(
    t('Final bill', 'अंतिम बिल'),
    '<form class="stack"><div class="panel stack">' +
      details +
      '<hr class="wide"><div class="row"><strong>' +
      t('Subtotal', 'कुल') +
      '</strong><b>' +
      money(sub) +
      '</b></div></div>' +
      '<label>' +
      t('Agreed bill total ₹', 'बातचीत के बाद कुल ₹') +
      '<input id="final" inputmode="decimal" required value="' +
      plain(sub) +
      '"></label>' +
      '<div class="seg">' +
      button('−₹50', 'less:50') +
      button('−₹10', 'less:10') +
      button(t('Reset', 'मूल दाम'), 'reset') +
      '</div>' +
      '<div class="hint" id="billhint"></div><h3>' +
      t('Payment received by', 'भुगतान मिला') +
      '</h3>' +
      '<div class="seg">' +
      button(method(false), 'cash') +
      button('UPI', 'upi') +
      '</div>' +
      footer('') +
      button(t('Back to cart', 'कार्ट पर लौटें'), 'back', '', 'back') +
      '</form>',
    async (a, k) => {
      if (a === 'back') {
        cart()
        return
      }
      if (a === 'reset') field.value = plain(sub)
      if (a === 'less') field.value = plain(Math.max(0, paise(field.value) - 100 * +k))
      if (a === 'cash' || a === 'upi') upi = a === 'upi'
      const valid = update()
      if (a !== 'save' || !valid || busy) return
      const total = paise(field.value)
      if (
        (total < cost || lines.some((l) => l.price < l.cost)) &&
        !confirm(
          t(
            'Below purchase cost. Have you received ' + money(total) + ' and want to continue?',
            'खरीद से कम। क्या आपको ' + money(total) + ' मिले और आप आगे बढ़ना चाहते हैं?',
          ),
        )
      )
        return
      const next = structuredClone(state)
      checkout(next, upi, total)
      tab = 0
      if (await save(next)) {
        try {
          navigator.vibrate?.(65)
          audio.currentTime = 0
          audio.play().catch(() => {})
        } catch {}
        receipt(state.bills.at(-1))
      }
    },
  )
  const field = $('#final')
  field.onfocus = () => field.select()
  function update() {
    const total = paise(field.value)
    const valid =
      /^\d{1,14}(\.\d{1,2})?$/.test(field.value) &&
      total > 0 &&
      total <= sub &&
      Number.isSafeInteger(total)
    attr($('[data-act="upi"]'), upi)
    attr($('[data-act="cash"]'), !upi)
    const hint = $('#billhint')
    hint.classList.toggle('warn', !valid || total < cost)
    hint.textContent = !valid
      ? t('Enter a positive total up to ', 'अधिकतम कुल ') + money(sub)
      : (total < cost ? t('Below cost · ', 'खरीद से कम · ') : '') +
        t('Extra discount ', 'अतिरिक्त छूट ') +
        money(sub - total)
    const saveBtn = $('[data-act="save"]')
    saveBtn.disabled = !valid
    saveBtn.textContent =
      t('Confirm paid', 'भुगतान दर्ज करें') + (valid ? ' · ' + money(total) : '')
    return valid
  }
  $('form').oninput = update
  $('form').onsubmit = (e) => {
    e.preventDefault()
    field.blur()
  }
  update()
}
function receipt(b) {
  const canvas = imageBill(b)
  let file = null
  modal(
    t('Bill #', 'बिल #') + billId(b),
    '<div class="stack"><div id="bill"></div>' +
      '<div class="hint">' +
      t('Choose WhatsApp and select a contact.', 'WhatsApp और संपर्क चुनें।') +
      '</div>' +
      '<div class="seg">' +
      button(t('Save image', 'फोटो सेव करें'), 'download') +
      button(t('Share text', 'टेक्स्ट भेजें'), 'text') +
      '</div><footer class="stack">' +
      button(t('Share on WhatsApp', 'WhatsApp पर भेजें'), 'share', 'primary wide', 'share') +
      button(t('Done', 'हो गया'), 'close', 'wide') +
      '</footer></div>',
    async (act) => {
      if (act === 'text') return shareText(billText(b))
      if (!file) return
      if (act === 'download') download(file, file.name)
      if (act === 'share') {
        if (navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file] })
            return
          } catch (e) {
            if (e.name === 'AbortError') return
          }
        }
        download(file, file.name)
        alert(
          t(
            'The bill image was downloaded. Attach it in WhatsApp, or use Share text.',
            'बिल डाउनलोड हुआ। WhatsApp में फोटो लगाएँ या टेक्स्ट भेजें।',
          ),
        )
      }
    },
  )
  canvas.id = 'paper'
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', billText(b))
  $('#bill').append(canvas)
  const buttons = box.querySelectorAll('[data-act=share],[data-act=download]')
  buttons.forEach((e) => (e.disabled = true))
  canvas.toBlob((blob) => {
    if (!blob) return
    file = new File([blob], 'Kushwaha-Garments-' + billId(b) + '.png', { type: 'image/png' })
    buttons.forEach((e) => (e.disabled = false))
  }, 'image/png')
}
function hisab() {
  const all = state.bills.filter((b) => b.day === viewDay).reverse(),
    paid = all.filter((b) => !b.void)
  const revenue = sum(paid, (b) => b.total),
    cash = sum(paid, (b) => (b.upi ? 0 : b.total)),
    pieces = sum(paid, (b) => count(b.lines))
  const summary = [
    'Kushwaha Garments · ' + humanDate(viewDay),
    t('Sales ', 'बिक्री ') + money(revenue),
    t('Pieces sold ', 'बिके पीस ') + pieces,
    method(false) + ' ' + money(cash),
    'UPI ' + money(revenue - cash),
  ]
  main.innerHTML =
    '<div class="stack"><div class="row"><h1>' +
    t('Hisab', 'हिसाब') +
    '</h1><input type="date" style="width:auto;max-width:100%" id="date" aria-label="Date" value="' +
    viewDay +
    '"></div>' +
    '<div class="hero"><div>' +
    t('Total sales', 'कुल बिक्री') +
    '</div><h1 class="gap">' +
    money(revenue) +
    '</h1><p>' +
    summary[2] +
    '</p><div class="row">' +
    summary[3] +
    '<span>' +
    summary[4] +
    '</span></div></div>' +
    button(t('Share daily Hisab', 'हिसाब भेजें'), 'summary', '', 'share') +
    '<h2>' +
    t('Bills', 'बिल') +
    '</h2>' +
    (all.length
      ? all
          .map((b) =>
            button(
              '<span class="grow">#' +
                billId(b) +
                ' · ' +
                method(b.upi) +
                '<small>' +
                esc(b.time) +
                ' ' +
                (b.void ? t('Cancelled', 'रद्द') : count(b.lines) + t(' pieces', ' पीस')) +
                '</small></span>' +
                money(b.total) +
                icon('right'),
              'bill:' + b.id,
              'finder' + (b.void ? ' danger' : ''),
            ),
          )
          .join('')
      : '<p class="muted">' + t('No bills for this date.', 'इस तारीख का कोई बिल नहीं।') + '</p>') +
    '<details><summary>' +
    t('Backup & restore', 'बैकअप और वापसी') +
    '</summary><p class="hint">' +
    t(
      'Keep this private. The backup includes purchase costs, bills and photos. Clearing site data deletes your shop on this phone.',
      'बैकअप में लागत, बिल और फोटो हैं। इसे सुरक्षित रखें। ब्राउज़र का डेटा हटाने से रिकॉर्ड मिटेंगे।',
    ) +
    '</p>' +
    button(t('Download backup', 'बैकअप डाउनलोड करें'), 'backup', 'wide gap primary') +
    '<label class="file wide gap">' +
    t('Restore from file', 'फ़ाइल से वापस लाएँ') +
    '<input id="restore" type="file" accept=".json"></label></details></div>'
  $('#date').onchange = (e) => {
    if (e.target.value) {
      viewDay = e.target.value
      hisab()
    }
  }
  $('[data-act="summary"]').onclick = () => shareText(summary.join('\n'))
  $('#restore').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const rev = state.rev
    try {
      const loaded = await readBackup(file)
      if (
        !confirm(
          t(
            'Replace all stock, photos, bills and cart with this backup?',
            'इस बैकअप से सभी स्टॉक, फोटो, बिल और कार्ट बदलें?',
          ),
        )
      )
        return
      loaded.state.rev = rev
      if (await save(loaded.state, loaded.images, true)) toast(t('Restored', 'रिकॉर्ड वापस आ गए'))
    } catch {
      alert(t('Could not read this backup.', 'बैकअप नहीं खुला।'))
    }
  }
}
function scan() {
  let stream,
    reading = false
  const stop = () => stream?.getTracks().forEach((track) => track.stop())
  modal(
    t('Read written code', 'लिखा कोड पढ़ें'),
    '<div class="stack"><p>' +
      t(
        'Fit all six digits inside the frame. Keep the label straight and well lit.',
        'छहों अंक फ्रेम में रखें। कागज़ सीधा और रोशनी में रखें।',
      ) +
      '</p>' +
      '<div id="live" class="camera"><video autoplay muted playsinline></video><div class="focus"></div></div>' +
      '<div id="capture"></div><p role="status" class="hint" id="guide">' +
      t('Opening camera…', 'कैमरा खुल रहा है…') +
      '</p>' +
      button(t('Read code', 'कोड पढ़ें'), 'read', 'primary wide', 'camera') +
      '<div class="seg">' +
      fileBtn(t('Use photo', 'फोटो चुनें'), 'image') +
      button(t('Type code', 'कोड लिखें'), 'type') +
      '</div></div>',
    (a) => {
      if (a === 'type') {
        dismiss()
        $('#lookup').focus()
      }
      if (a === 'read' && $('video').videoWidth) recognize(frame($('video'), true))
    },
    stop,
  )
  const token = modalToken
  const guide = $('#guide'),
    read = $('[data-act=read]')
  read.disabled = true
  const failed = () => {
    if (token !== modalToken) return
    $('#live').hidden = true
    read.hidden = true
    guide.textContent = t(
      'Camera unavailable. Choose a close-up photo of just the code or type it.',
      'कैमरा नहीं खुला। सिर्फ कोड की फोटो चुनें या अंक लिखें।',
    )
  }
  const retry = t(
    'Could not separate six digits. Try a close-up with spaces or type the number.',
    'अंक साफ नहीं हैं। अलग-अलग अंक पास से दिखाएँ या कोड लिखें।',
  )
  async function recognize(c) {
    if (reading || token !== modalToken) return
    reading = true
    read.disabled = true
    guide.textContent = t('Reading…', 'पढ़ रहे हैं…')
    $('#capture').replaceChildren(c)
    try {
      const code = await readCode(c)
      if (token !== modalToken) return
      if (!code) {
        guide.textContent = retry
        return
      }
      dismiss()
      query = code
      render()
      const card = $('#results')
      card.insertAdjacentHTML(
        'afterbegin',
        '<div class="panel gap">' +
          t('Camera read ', 'कैमरे ने पढ़ा ') +
          code +
          '. ' +
          t('Verify the code and photo before selecting.', 'चुनने से पहले अंक और फोटो जाँचें।') +
          '</div>',
      )
      window.scrollTo(0, 0)
    } catch {
      guide.textContent = retry
    } finally {
      read.disabled = false
      reading = false
    }
  }
  $('#image').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    try {
      const bitmap = await createImageBitmap(file)
      const c = frame(bitmap)
      bitmap.close()
      await recognize(c)
    } catch {
      guide.textContent = retry
    }
    e.target.value = ''
  }
  if (!navigator.mediaDevices?.getUserMedia) return failed()
  navigator.mediaDevices
    .getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 960 },
      },
    })
    .then(async (s) => {
      stream = s
      if (token !== modalToken) return stop()
      const video = $('video')
      video.srcObject = s
      await video.play()
      if (token !== modalToken) return stop()
      read.disabled = false
      guide.textContent = t(
        'Use dark ink and a gap between digits.',
        'गहरे रंग के पेन से अंक अलग-अलग लिखें।',
      )
    })
    .catch(failed)
}
function go(n) {
  tab = n
  viewDay = today()
  query = ''
  render()
  window.scrollTo(0, 0)
}
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]')
  if (!btn || busy) return
  const [act, key] = btn.dataset.act.split(':')
  if (box.contains(btn)) {
    if (act === 'close') dismiss()
    else await dialogClick?.(act, key)
    return
  }
  if (box.open) return
  switch (act) {
    case 'tab':
      go(+key)
      break
    case 'new':
      stockForm(null, key === undefined ? undefined : +key)
      break
    case 'edit':
      stockForm(itemFor(key))
      break
    case 'sell':
      sellForm(itemFor(key))
      break
    case 'scan':
      scan()
      break
    case 'cart':
      cart()
      break
    case 'bill':
      receipt(state.bills[+key - 1])
      break
    case 'undo': {
      const b = state.bills.at(-1)
      if (
        confirm(
          t('Cancel bill #', 'बिल रद्द करें #') +
            billId(b) +
            ' · ' +
            money(b.total) +
            '? ' +
            t(
              'Restore all pieces to stock. Handle any refund separately.',
              'सभी पीस स्टॉक में जुड़ेंगे। पैसे अलग से लौटाएँ।',
            ),
        )
      ) {
        const next = structuredClone(state)
        undo(next)
        if (await save(next)) toast(t('Stock restored', 'स्टॉक वापस जुड़ा'))
      }
      break
    }
    case 'backup':
      btn.disabled = true
      try {
        download(await backup(state), 'Kushwaha-' + today() + '.json')
      } catch {
        alert(t('Backup failed. Please retry.', 'बैकअप नहीं बना। फिर कोशिश करें।'))
      } finally {
        btn.disabled = false
      }
  }
})
$('#language').onclick = () => {
  if (!busy) save({ ...state, hi: !state.hi })
}
function refresh() {
  const next = today()
  if (state && day !== next) {
    if (viewDay === day) viewDay = next
    day = next
    if (tab === 2) hisab()
  }
}
setInterval(refresh, 15000)
document.addEventListener('visibilitychange', refresh)
if ('serviceWorker' in navigator) {
  const offline = () => {
    if (navigator.serviceWorker.controller) {
      ready = true
      status()
    }
  }
  navigator.serviceWorker.addEventListener('controllerchange', offline)
  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then(() => navigator.serviceWorker.ready)
    .then(offline)
    .catch(() => {
      $('#status').textContent = t(
        'Offline setup failed. Reopen online.',
        'ऑफ़लाइन सेटअप विफल। ऑनलाइन फिर खोलें।',
      )
    })
}
init()
  .then((s) => {
    state = s
    render()
  })
  .catch((e) => {
    console.error(e)
    main.innerHTML =
      '<div class="panel stack">Could not open shop records. Allow storage and reopen this page. Do not clear site data.<button id="retry">Retry · फिर खोलें</button></div>'
    $('#retry').onclick = () => location.reload()
  })
