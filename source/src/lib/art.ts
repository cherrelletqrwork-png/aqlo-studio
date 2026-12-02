// 2D artwork renderer. One drawing path feeds the editor, the 3D textures, the exports and the spec sheet,
// so what you see in 2D is exactly what is printed on the 3D model.
import { artSize, panels, lidRect, onLid, WIPE_SEAL, BLEED, SAFE, CRIMP, BODY_FIN, FIN_LABEL, MATERIALS, METALS, MATERIALS as _M, type Layer, type Product, type TextL, type Fin, outside } from './model'
void _M

export const PT = 0.3528 // mm per point
export type Mode = 'color' | 'orm' | 'bump'

const imgs = new Map<string, HTMLImageElement>()
let imgListener: () => void = () => {}
export const onImagesLoaded = (f: () => void) => { imgListener = f }
export function getImg(src: string) {
  let im = imgs.get(src)
  if (!im) { im = new Image(); im.onload = () => imgListener(); im.src = src; imgs.set(src, im) }
  return im.complete && im.naturalWidth ? im : null
}

export const fontOf = (l: TextL) => `${l.it ? 'italic ' : ''}${l.wt} ${l.size * PT}px "${l.font}", Georgia, serif`
const mctx = document.createElement('canvas').getContext('2d')!

export function measure(l: Layer): { w: number; h: number } {
  switch (l.type) {
    case 'text': {
      const fs = l.size * PT, lines = l.text.split('\n')
      mctx.font = fontOf(l)
      ;(mctx as any).letterSpacing = `${(l.tr / 1000) * fs}px`
      const w = Math.max(1, ...lines.map(s => mctx.measureText(s).width))
      return { w, h: lines.length * fs * l.lh }
    }
    case 'line': return { w: l.w, h: Math.max(l.sw, 1.5) }
    default: return { w: l.w, h: l.h }
  }
}

const METAL_STOPS: Record<string, string[]> = {
  gold: ['#f3e0a8', '#c49a49', '#efd394', '#b48a3e'],
  silver: ['#f6f6f6', '#a7abb1', '#e8eaec', '#8c9096'],
  rose: ['#f6d0bd', '#b9786a', '#f0c3ae', '#a6685b'],
  mgold: ['#e2c88e', '#b8924f', '#d9bd7f', '#aa8647'],
}
const isFoil = (f: Fin) => f === 'gold' || f === 'silver' || f === 'rose' || f === 'mgold'
const orm = (r: number, m: number) => `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`

function grad(g: CanvasRenderingContext2D, f: Fin, h: number) {
  const gr = g.createLinearGradient(0, -h / 2, h * 0.4, h / 2), s = METAL_STOPS[f]
  s.forEach((c, i) => gr.addColorStop(i / (s.length - 1), c))
  return gr
}
function style(g: CanvasRenderingContext2D, l: Layer, mode: Mode, col: string, h: number): string | CanvasGradient | null {
  if (mode === 'color') return isFoil(l.fin) ? grad(g, l.fin, h) : l.fin === 'white' ? '#ffffff' : col
  if (mode === 'orm') return l.fin === 'mgold' ? orm(0.4, 0.75) : isFoil(l.fin) ? orm(0.2, 1) : l.fin === 'gloss' ? orm(0.05, 0) : null
  return l.fin === 'emboss' ? '#ffffff' : isFoil(l.fin) && l.fin !== 'mgold' ? '#3a3a3a' : null
}

function maskImage(g: CanvasRenderingContext2D, im: HTMLImageElement, w: number, h: number, st: string | CanvasGradient | null, f: Fin, pxmm: number) {
  const cw = Math.max(2, Math.min(2048, Math.round(w * pxmm))), ch = Math.max(2, Math.min(2048, Math.round(h * pxmm)))
  const c = document.createElement('canvas'); c.width = cw; c.height = ch
  const x = c.getContext('2d')!
  x.drawImage(im, 0, 0, cw, ch)
  x.globalCompositeOperation = 'source-in'
  if (isFoil(f) && typeof st !== 'string') { const gr = x.createLinearGradient(0, 0, cw * 0.4, ch); METAL_STOPS[f].forEach((s, i, a) => gr.addColorStop(i / (a.length - 1), s)); x.fillStyle = gr } else x.fillStyle = st as string
  x.fillRect(0, 0, cw, ch)
  g.drawImage(c, -w / 2, -h / 2, w, h)
}

function bars(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#ffffff'; g.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2)
  g.fillStyle = '#111111'
  const pat = [2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 2]
  const tot = pat.reduce((a, b) => a + b, 0), u = w / tot
  let x = -w / 2
  pat.forEach((p, i) => { if (i % 2 === 0) g.fillRect(x, -h / 2, p * u * 0.9, h * 0.78); x += p * u })
  g.font = `500 ${h * 0.2}px Inter, Arial`; g.textAlign = 'center'; g.textBaseline = 'bottom'
  g.fillText('0 000000 000000', 0, h / 2 + 0.2)
}

export function drawLayer(g: CanvasRenderingContext2D, l: Layer, mode: Mode, pxmm: number) {
  if (l.hid) return
  if (mode !== 'color' && l.op < 0.4) return
  const { w, h } = measure(l)
  g.save()
  g.translate(l.x, l.y); g.rotate((l.rot * Math.PI) / 180)
  if (mode === 'color') g.globalAlpha = l.op
  switch (l.type) {
    case 'text': {
      const st = style(g, l, mode, l.col, h); if (!st) break
      const fs = l.size * PT, lines = l.text.split('\n'), lh = fs * l.lh
      g.font = fontOf(l); (g as any).letterSpacing = `${(l.tr / 1000) * fs}px`
      g.textAlign = l.al; g.textBaseline = 'middle'; g.fillStyle = st
      const ax = l.al === 'left' ? -w / 2 : l.al === 'right' ? w / 2 : 0
      lines.forEach((s, i) => g.fillText(s, ax, -((lines.length - 1) * lh) / 2 + i * lh))
      break
    }
    case 'rect': case 'ellipse': {
      g.beginPath()
      if (l.type === 'rect') g.roundRect(-w / 2, -h / 2, w, h, Math.min(l.rad, w / 2, h / 2)); else g.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2)
      const f = style(g, l, mode, l.fill, h); if (f && l.fill !== 'transparent') { g.fillStyle = f; g.fill() }
      if (l.sw > 0) { const s = style(g, l, mode, l.stroke, h); if (s) { g.strokeStyle = s; g.lineWidth = l.sw; g.stroke() } }
      break
    }
    case 'line': { const s = style(g, l, mode, l.col, h); if (s) { g.strokeStyle = s; g.lineWidth = l.sw; g.lineCap = 'round'; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.stroke() } break }
    case 'barcode': if (mode === 'color') bars(g, w, h); break
    case 'image': {
      const im = getImg(l.src); if (!im) break
      if (mode === 'color' && !isFoil(l.fin) && l.fin !== 'white') g.drawImage(im, -w / 2, -h / 2, w, h)
      else { const st = style(g, l, mode, '#ffffff', h); if (st) maskImage(g, im, w, h, st, l.fin, pxmm) }
      break
    }
  }
  g.restore()
}

/** lid 'show' paints the wipes lid (closed) with its print, as seen from above; 'hide' leaves the tub under the lid bare (3D body). */
export function drawArt(g: CanvasRenderingContext2D, p: Product, mode: Mode, pxmm: number, bleed = true, lid: 'show' | 'hide' = 'show') {
  const { W, H } = artSize(p), b = bleed ? BLEED : 0
  g.fillStyle = mode === 'color' ? p.colors.body : mode === 'orm' ? orm(BODY_FIN[p.bodyFin].r, BODY_FIN[p.bodyFin].m || 0) : '#000000'
  g.fillRect(-b, -b, W + 2 * b, H + 2 * b)
  const lidOn = p.kind === 'wipes'
  for (const l of p.layers) if (!lidOn || !onLid(p, l)) drawLayer(g, l, mode, pxmm)
  if (lidOn && lid === 'show' && mode === 'color') {
    const r = lidRect(p)
    g.save(); g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.roundRect(r.x - r.w / 2 + 0.4, r.y - r.h / 2 + 0.8, r.w, r.h, 4); g.fill()
    g.fillStyle = p.colors.cap; g.beginPath(); g.roundRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, 4); g.fill(); g.clip()
    for (const l of p.layers) if (onLid(p, l)) drawLayer(g, l, mode, pxmm)
    g.restore()
  }
}

/** Render a product's artwork to canvases for the 3D textures. */
const texCache = new Map<string, Record<Mode, HTMLCanvasElement>>()
export function textures(p: Product, maxPx = p.kind === 'wipes' ? 4096 : 2048) {
  const { W, H } = artSize(p), s = Math.min(maxPx / W, maxPx / H, 16)
  let set = texCache.get(p.key)
  if (!set) { set = { color: document.createElement('canvas'), orm: document.createElement('canvas'), bump: document.createElement('canvas') }; texCache.set(p.key, set) }
  for (const m of ['color', 'orm', 'bump'] as Mode[]) {
    const c = set[m]; const cw = Math.round(W * s), ch = Math.round(H * s)
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch }
    const g = c.getContext('2d')!
    g.setTransform(s, 0, 0, s, 0, 0)
    drawArt(g, p, m, s, false, 'hide')
    if (m === 'bump') { g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'blur(1.5px)'; g.drawImage(c, 0, 0); g.filter = 'none' }
  }
  return set
}

export { lidRect }
/** Lid print for the wipes: cap colour plus the layers that sit on the lid, cropped to the lid. */
const lidCache = new Map<string, Record<Mode, HTMLCanvasElement>>()
export function lidTextures(p: Product, pxmm = 24) {
  const r = lidRect(p)
  let set = lidCache.get(p.key)
  if (!set) { set = { color: document.createElement('canvas'), orm: document.createElement('canvas'), bump: document.createElement('canvas') }; lidCache.set(p.key, set) }
  for (const m of ['color', 'orm', 'bump'] as Mode[]) {
    const c = set[m], cw = Math.round(r.w * pxmm), ch = Math.round(r.h * pxmm)
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch }
    const g = c.getContext('2d')!
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = m === 'color' ? p.colors.cap : m === 'orm' ? orm(BODY_FIN[p.capFin].r, BODY_FIN[p.capFin].m || 0) : '#000000'; g.fillRect(0, 0, cw, ch)
    g.setTransform(pxmm, 0, 0, pxmm, -(r.x - r.w / 2) * pxmm, -(r.y - r.h / 2) * pxmm)
    for (const l of p.layers) if (onLid(p, l)) drawLayer(g, l, m, pxmm)
    if (m === 'bump') { g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'blur(1.5px)'; g.drawImage(c, 0, 0); g.filter = 'none' }
  }
  return set
}

/** Print guides for the editor (mm units; s = screen px per mm). */
export function drawGuides(g: CanvasRenderingContext2D, p: Product, s: number, dark: boolean) {
  const { W, H } = artSize(p), px = 1 / s
  const ink = dark ? 'rgba(255,255,255,.75)' : 'rgba(20,32,25,.72)'
  g.save()
  g.lineWidth = px
  g.strokeStyle = 'rgba(214,60,60,.75)'; g.setLineDash([4 * px, 3 * px]); g.strokeRect(-BLEED, -BLEED, W + 2 * BLEED, H + 2 * BLEED)
  g.strokeStyle = 'rgba(40,120,220,.8)'; g.strokeRect(SAFE, SAFE, W - 2 * SAFE, H - 2 * SAFE)
  g.setLineDash([]); g.strokeStyle = ink; g.strokeRect(0, 0, W, H)
  const tag = (t: string, x: number, y: number, al: CanvasTextAlign = 'center') => {
    g.font = `600 ${11 * px}px "Hanken Grotesk", Arial`; g.textAlign = al; g.textBaseline = 'bottom'
    const tw = g.measureText(t).width
    g.fillStyle = dark ? 'rgba(20,24,22,.8)' : 'rgba(255,253,248,.88)'
    const bx = al === 'center' ? x - tw / 2 : al === 'left' ? x : x - tw
    g.fillRect(bx - 4 * px, y - 15 * px, tw + 8 * px, 15 * px)
    g.fillStyle = ink; g.fillText(t, x, y - 2 * px)
  }
  if (p.kind === 'tube' || p.kind === 'mist') {
    g.setLineDash([2 * px, 3 * px]); g.strokeStyle = ink
    for (const x of [W / 4, (3 * W) / 4]) { g.beginPath(); g.moveTo(x, -BLEED - 6 * px); g.lineTo(x, H + BLEED + 6 * px); g.stroke() }
    g.setLineDash([])
    g.beginPath(); g.moveTo(W / 2, -BLEED); g.lineTo(W / 2, H + BLEED); g.stroke()
    tag('Front centre', W / 4, -BLEED - 4 * px); tag('Back centre', (3 * W) / 4, -BLEED - 4 * px)
    tag('Side', W / 2, H + BLEED + 20 * px); tag('Side · seam', 0, H + BLEED + 20 * px, 'left'); tag('Side · seam', W, H + BLEED + 20 * px, 'right')
  }
  if (p.kind === 'tube') {
    g.save(); g.beginPath(); g.rect(0, 0, W, CRIMP); g.clip()
    g.strokeStyle = 'rgba(214,60,60,.55)'
    for (let x = -CRIMP; x < W + CRIMP; x += 2.2) { g.beginPath(); g.moveTo(x, CRIMP); g.lineTo(x + CRIMP, 0); g.stroke() }
    g.restore(); tag('Crimp seal · no print', W - 2, CRIMP + 1, 'right')
  }
  if (p.kind === 'wipes') {
    const ps = panels(p)
    // crimped end seals (printed, but squashed flat and ridged)
    g.save(); g.beginPath(); g.rect(0, 0, WIPE_SEAL, H); g.rect(W - WIPE_SEAL, 0, WIPE_SEAL, H); g.clip()
    g.strokeStyle = 'rgba(214,60,60,.28)'
    for (let y = -WIPE_SEAL; y < H + WIPE_SEAL; y += 2.2) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + W); g.stroke(); g.beginPath(); g.moveTo(W, y); g.lineTo(0, y + W); g.stroke() }
    g.restore()
    g.save(); g.translate(WIPE_SEAL / 2, H / 2); g.rotate(-Math.PI / 2); tag('Crimped end seal · keep text out', 0, 6 * px); g.restore()
    g.setLineDash([3 * px, 3 * px]); g.strokeStyle = ink
    for (const q of ps) { g.beginPath(); g.moveTo(0, q.y); g.lineTo(W, q.y); g.stroke() }
    g.setLineDash([])
    for (const q of ps) tag(q.name + (q.key === 'front' || q.key === 'back' ? ' (curves round)' : ''), WIPE_SEAL + 3 * px, q.y + 17 * px, 'left')
    tag('Film is sealed along here', W / 2, H - 2 * px)
    const r = lidRect(p)
    g.setLineDash([5 * px, 3 * px]); g.strokeStyle = ink; g.beginPath(); g.roundRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, 5); g.stroke(); g.setLineDash([])
    tag('Lid · anything placed here prints on the lid', r.x, r.y - r.h / 2 - 2 * px)
  }
  if (p.kind === 'pouch') {
    g.fillStyle = 'rgba(214,60,60,.10)'
    for (const q of panels(p)) {
      g.fillRect(q.x, 0, q.w, 12); g.fillRect(q.x, 12, 8, H - 12); g.fillRect(q.x + q.w - 8, 12, 8, H - 12); g.fillRect(q.x + 8, H - 8, q.w - 16, 8)
      tag(q.name + ' · keep clear of zip and seams', q.x + q.w / 2, 11)
    }
    g.strokeStyle = ink; g.beginPath(); g.moveTo(W / 2, -BLEED); g.lineTo(W / 2, H + BLEED); g.stroke()
  }
  g.restore()
}

export function hit(l: Layer, px: number, py: number, tol = 0) {
  const { w, h } = measure(l), a = (-l.rot * Math.PI) / 180
  const dx = px - l.x, dy = py - l.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a)
  return Math.abs(lx) <= w / 2 + tol && Math.abs(ly) <= h / 2 + tol
}

/** Supplier spec sheet: artwork with dimensions, colours, finishes and notes. */
export function drawSpec(p: Product, scale = 1): HTMLCanvasElement {
  const CW = 2400 * scale, CH = 1500 * scale, c = document.createElement('canvas'); c.width = CW; c.height = CH
  const g = c.getContext('2d')!; g.scale(scale, scale)
  const W0 = 2400, H0 = 1500
  g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, W0, H0)
  g.fillStyle = '#142019'; g.font = '600 64px "Cormorant Garamond", Georgia'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'
  g.fillText(`${p.name}`, 90, 130)
  g.font = '500 26px "Hanken Grotesk", Arial'; g.fillStyle = '#566259'
  g.fillText(`AQLO Pocket Lab · packaging artwork spec · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`, 92, 176)
  const { W, H } = artSize(p), boxW = 1300, boxH = 1080, s = Math.min(boxW / (W + 2 * BLEED), boxH / (H + 2 * BLEED))
  const ox = 90 + (boxW - (W + 2 * BLEED) * s) / 2 + BLEED * s, oy = 260 + BLEED * s
  g.save(); g.translate(ox, oy); g.scale(s, s); drawArt(g, p, 'color', s); drawGuides(g, p, s, false); g.restore()
  // dimension lines
  g.strokeStyle = '#142019'; g.fillStyle = '#142019'; g.lineWidth = 2; g.font = '600 26px "Hanken Grotesk", Arial'; g.textAlign = 'center'
  const yb = oy + (H + BLEED) * s + 70
  g.beginPath(); g.moveTo(ox, yb); g.lineTo(ox + W * s, yb); g.moveTo(ox, yb - 12); g.lineTo(ox, yb + 12); g.moveTo(ox + W * s, yb - 12); g.lineTo(ox + W * s, yb + 12); g.stroke()
  g.fillText(`${W.toFixed(1)} mm`, ox + (W * s) / 2, yb - 14)
  const xr = ox + (W + BLEED) * s + 46
  g.beginPath(); g.moveTo(xr, oy); g.lineTo(xr, oy + H * s); g.moveTo(xr - 12, oy); g.lineTo(xr + 12, oy); g.moveTo(xr - 12, oy + H * s); g.lineTo(xr + 12, oy + H * s); g.stroke()
  g.save(); g.translate(xr + 34, oy + (H * s) / 2); g.rotate(-Math.PI / 2); g.fillText(`${H.toFixed(1)} mm`, 0, 0); g.restore()
  // right column
  let y = 280; const x0 = 1520
  const row = (k: string, v: string, sw?: string) => {
    g.textAlign = 'left'; g.font = '500 24px "Hanken Grotesk", Arial'; g.fillStyle = '#6a756d'; g.fillText(k, x0, y)
    g.font = '600 26px "Hanken Grotesk", Arial'; g.fillStyle = '#142019'
    let vx = x0 + 250
    if (sw) { g.fillStyle = sw; g.fillRect(vx, y - 22, 26, 26); g.strokeStyle = 'rgba(0,0,0,.2)'; g.strokeRect(vx, y - 22, 26, 26); vx += 38; g.fillStyle = '#142019' }
    g.fillText(v, vx, y); y += 46
  }
  const o = outside(p), d = p.dims
  const fmt: Record<string, string> = { tube: 'Soft squeeze tube, flip-top cap', mist: 'Bottle, fine-mist sprayer, clear over-cap', wipes: 'Soft flow-wrap wipes pack, rigid flip lid', pouch: 'Zip pouch, flat base' }
  row('Format', fmt[p.kind])
  row('Size', p.kind === 'tube' ? `Ø ${d.D} × ${d.L} mm` : p.kind === 'mist' ? `Ø ${d.D} mm · ${o.len} mm tall` : `${d.W} × ${d.H} × ${d.T} mm`)
  row('Print area', `${W.toFixed(1)} × ${H.toFixed(1)} mm + ${BLEED} mm bleed`)
  row('Base colour', p.colors.body.toUpperCase(), p.colors.body)
  if (p.kind !== 'pouch') row(p.kind === 'wipes' ? 'Lid colour' : 'Cap colour', p.colors.cap.toUpperCase(), p.colors.cap)
  else { row('Material', MATERIALS[p.material]); row('Zip', METALS[p.metal].label + ' metal zip', METALS[p.metal].col) }
  row('Finish', BODY_FIN[p.bodyFin].label)
  y += 14; g.font = '600 30px "Cormorant Garamond", Georgia'; g.fillStyle = '#142019'; g.fillText('Decoration', x0, y); y += 44
  for (const l of p.layers.filter(l => !l.hid).slice(0, 14)) {
    const col = l.type === 'text' ? l.col : l.type === 'rect' || l.type === 'ellipse' ? l.fill : l.type === 'line' ? l.col : '#ffffff'
    const what = l.type === 'text' ? `“${l.text.replace(/\n/g, ' ').slice(0, 26)}” · ${l.font} ${l.size} pt` : l.type
    g.font = '500 22px "Hanken Grotesk", Arial'; g.fillStyle = col; g.fillRect(x0, y - 18, 20, 20); g.strokeStyle = 'rgba(0,0,0,.2)'; g.strokeRect(x0, y - 18, 20, 20)
    g.fillStyle = '#142019'; g.fillText(`${what}`.slice(0, 44), x0 + 32, y)
    g.fillStyle = '#6a756d'; g.fillText(`${FIN_LABEL[l.fin]}${l.type !== 'image' && l.type !== 'barcode' ? ' · ' + col.toUpperCase() : ''}`, x0 + 32, y + 26); y += 62
  }
  g.font = '500 21px "Hanken Grotesk", Arial'; g.fillStyle = '#6a756d'
  const notes = ['Red dashed line = bleed (3 mm). Blue dashed line = safe area: keep text inside.', 'Draft for supplier discussion. Screen colours are approximate: match to physical swatches.']
  notes.forEach((t, i) => g.fillText(t, 90, H0 - 70 + i * 32))
  return c
}
