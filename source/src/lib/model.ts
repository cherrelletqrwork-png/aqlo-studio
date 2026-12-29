// Data model for AQLO Studio: products, layers, presets and the default (board-approved) designs.

export type Kind = 'tube' | 'mist' | 'wipes' | 'pouch'
export type Fin = 'ink' | 'white' | 'mgold' | 'gold' | 'silver' | 'rose' | 'gloss' | 'emboss'
export type BodyFin = 'matte' | 'soft' | 'satin' | 'gloss' | 'metal' | 'frosted' | 'tinted' | 'clear'
export type Material = 'pu' | 'canvas' | 'nylon' | 'velvet'
export type Metal = 'gold' | 'silver' | 'rose' | 'black'

interface Base {
  id: string; name: string; x: number; y: number; rot: number; op: number
  hid?: boolean; lock?: boolean; fin: Fin
}
export interface TextL extends Base { type: 'text'; text: string; font: string; size: number; wt: number; it?: boolean; col: string; al: 'left' | 'center' | 'right'; tr: number; lh: number }
export interface RectL extends Base { type: 'rect'; w: number; h: number; rad: number; fill: string; stroke: string; sw: number }
export interface EllL extends Base { type: 'ellipse'; w: number; h: number; fill: string; stroke: string; sw: number }
export interface LineL extends Base { type: 'line'; w: number; sw: number; col: string }
export type MarkStyle = 'solid' | 'line' | 'aquila'
export interface ImgL extends Base { type: 'image'; w: number; h: number; src: string; mark?: { style: MarkStyle; col: string } }
export interface BarL extends Base { type: 'barcode'; w: number; h: number }
export type Layer = TextL | RectL | EllL | LineL | ImgL | BarL

export interface Dims { D?: number; L?: number; H?: number; W?: number; T?: number }
export interface Product {
  key: string; name: string; kind: Kind; preset: string; dims: Dims
  colors: { body: string; cap: string; zip: string }
  bodyFin: BodyFin; capFin: BodyFin; metal: Metal; material: Material
  layers: Layer[]
}
export interface Doc { v: 1; rev?: number; name: string; palette: string[]; products: Record<string, Product>; order: string[] }

export const C = {
  wipes: '#1A3324', wash: '#2A4A36', mist: '#3D6249', gel: '#557C5F', pouch: '#163021',
  cream: '#e6dcc8', ink: '#1f3d2b', white: '#f7f3ec', gold: '#d6b26a',
}
export const PALETTE = [C.wipes, C.wash, C.mist, C.gel, C.pouch, C.cream, C.ink, C.white, C.gold, '#b9c8b4', '#8a6a3b', '#0e0e0e']

export const BASE_FONTS = ['Cormorant Garamond', 'Inter', 'Fraunces', 'Playfair Display', 'DM Serif Display', 'Italiana', 'Libre Caslon Text', 'Space Grotesk', 'Syne', 'Josefin Sans', 'Montserrat', 'Outfit', 'Unbounded', 'Instrument Serif']
/** Calligraphy / script faces (one weight each, so text set in them uses regular weight). */
export const SCRIPT_FONTS = ['Pinyon Script', 'Great Vibes', 'Allura', 'Alex Brush', 'Parisienne', 'Tangerine', 'Italianno', 'Mrs Saint Delafield']
export const FONTS = [...BASE_FONTS, ...SCRIPT_FONTS]

export const FIN_LABEL: Record<Fin, string> = { ink: 'Print ink', white: 'White ink', mgold: 'Metallic gold ink (printed)', gold: 'Gold foil', silver: 'Silver foil', rose: 'Rose gold foil', gloss: 'Spot gloss (shiny)', emboss: 'Emboss (raised)' }
export const BODY_FIN: Record<BodyFin, { label: string; r: number; cc: number; tr?: number; sheen?: number; m?: number }> = {
  matte: { label: 'Matte', r: 0.78, cc: 0 },
  soft: { label: 'Soft-touch', r: 0.92, cc: 0, sheen: 0.5 },
  satin: { label: 'Satin', r: 0.45, cc: 0.25 },
  gloss: { label: 'Gloss', r: 0.16, cc: 1 },
  metal: { label: 'Metallic (silver/gold plated look)', r: 0.3, cc: 0.5, m: 0.9 },
  frosted: { label: 'Frosted (see-through)', r: 0.5, cc: 0.3, tr: 0.8 },
  tinted: { label: 'Tinted (a little see-through)', r: 0.24, cc: 0.8, tr: 0.6 },
  clear: { label: 'Clear (fully see-through)', r: 0.04, cc: 1, tr: 0.97 },
}
export const MATERIALS: Record<Material, string> = { pu: 'PU leather (leather-look)', canvas: 'Cotton canvas', nylon: 'Nylon', velvet: 'Velvet' }
export const METALS: Record<Metal, { label: string; col: string }> = {
  gold: { label: 'Gold', col: '#d6b26a' }, silver: { label: 'Silver', col: '#c9ccd1' }, rose: { label: 'Rose gold', col: '#d49a86' }, black: { label: 'Black chrome', col: '#2b2d2f' },
}

export interface Preset { id: string; label: string; dims: Dims }
export const PRESETS: Record<Kind, Preset[]> = {
  tube: [
    { id: 't30', label: '30 ml tube · 30 × 110 mm', dims: { D: 30, L: 110 } },
    { id: 't50', label: '50 ml tube · 35 × 135 mm', dims: { D: 35, L: 135 } },
    { id: 't75', label: '75 ml tube · 38 × 150 mm', dims: { D: 38, L: 150 } },
    { id: 't100', label: '100 ml tube · 40 × 165 mm', dims: { D: 40, L: 165 } },
  ],
  mist: [
    { id: 'm30', label: '30 ml mist · 30 mm wide', dims: { D: 30, H: 82 } },
    { id: 'm50', label: '50 ml mist · 35 mm wide', dims: { D: 35, H: 96 } },
    { id: 'm100', label: '100 ml mist · 40 mm wide', dims: { D: 40, H: 128 } },
  ],
  wipes: [
    { id: 'w5', label: '5 wipes · 120 × 80 × 12 mm', dims: { W: 120, H: 80, T: 12 } },
    { id: 'w10', label: '10 wipes · 140 × 90 × 18 mm', dims: { W: 140, H: 90, T: 18 } },
    { id: 'w20', label: '20 wipes · 150 × 95 × 26 mm', dims: { W: 150, H: 95, T: 26 } },
  ],
  pouch: [
    { id: 'p20', label: '20 × 14 × 6 cm (sample size)', dims: { W: 200, H: 140, T: 60 } },
    { id: 'p22', label: '22 × 14 × 6 cm', dims: { W: 220, H: 140, T: 60 } },
    { id: 'p24', label: '24 × 16 × 8 cm', dims: { W: 240, H: 160, T: 80 } },
  ],
}

// --- geometry facts shared by 2D and 3D (all mm) ---
export const tubeCapH = (d: Dims) => Math.round((d.D || 35) * 0.5)
export const TUBE_SHOULDER = 6
export const CRIMP = 8
export const BLEED = 3
export const SAFE = 3

export function artSize(p: Product): { W: number; H: number } {
  const d = p.dims
  switch (p.kind) {
    case 'tube': return { W: Math.PI * d.D!, H: d.L! - tubeCapH(d) - TUBE_SHOULDER }
    case 'mist': return { W: Math.PI * d.D!, H: d.H! - 3 }
    case 'wipes': return { W: d.W!, H: 2 * d.H! + 2 * d.T! }
    case 'pouch': return { W: 2 * d.W!, H: d.H! }
  }
}
/** Where the flip lid sits on the wipes top (mm, top-panel coordinates). */
export function lidRect(p: Product) {
  const W = p.dims.W!, H = p.dims.H!, w = Math.min(64, W * 0.45), h = Math.min(38, H * 0.4)
  return { x: W / 2, y: Math.max(h / 2 + 6, H * 0.29), w, h }
}
/** A layer whose centre sits inside the lid outline is printed on the lid, not the tub. */
export function onLid(p: Product, l: Layer | { x: number; y: number }) {
  if (p.kind !== 'wipes') return false
  const r = lidRect(p), hw = 'w' in l ? l.w / 2 - 1 : 0, hh = 'h' in l ? (l as RectL).h / 2 - 1 : 0
  return Math.abs(l.x - r.x) + Math.max(0, hw) <= r.w / 2 && Math.abs(l.y - r.y) + Math.max(0, hh) <= r.h / 2
}

/** Wipes = soft flow-wrap film pack (like regular wet wipes) with a rigid flip lid.
 *  The film is one printed sheet that wraps round: top, front edge, bottom, back edge; both short ends are crimped seals. */
export const WIPE_SEAL = 10
export interface Panel { key: string; name: string; x: number; y: number; w: number; h: number }
export function panels(p: Product): Panel[] {
  const d = p.dims
  if (p.kind === 'pouch') return [{ key: 'front', name: 'Front', x: 0, y: 0, w: d.W!, h: d.H! }, { key: 'back', name: 'Back', x: d.W!, y: 0, w: d.W!, h: d.H! }]
  if (p.kind !== 'wipes') { const { W, H } = artSize(p); return [{ key: 'all', name: 'Artwork', x: 0, y: 0, w: W, h: H }] }
  const W = d.W!, D = d.H!, T = d.T!
  return [
    { key: 'top', name: 'Top', x: 0, y: 0, w: W, h: D },
    { key: 'front', name: 'Front edge', x: 0, y: D, w: W, h: T },
    { key: 'bottom', name: 'Bottom', x: 0, y: D + T, w: W, h: D },
    { key: 'back', name: 'Back edge', x: 0, y: 2 * D + T, w: W, h: T },
  ]
}

/** The Aquila stamp (four leaves with a vein cut), drawn as vector so it stays sharp at any size. */
export const AQUILA = { teal: '#00C4B3', blue: '#00B4E6' }
const PETAL = 'M 210 118 L 210 100 C 210 70 240 55 280 48 C 330 40 380 25 405 0 C 412 60 410 130 380 175 C 360 200 335 210 300 210 L 300 118 Z'
const VEIN = 'M 300 118 C 350 105 392 62 405 0'
export function aquilaSrc(style: MarkStyle, col: string) {
  const rot = [0, 90, 180, 270], vb = 'viewBox="-20 -20 552 552" width="1024" height="1024"'
  let body: string
  if (style === 'line') {
    body = `<g fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${rot.map(r => `<g transform="rotate(${r} 256 256)"><path d="${PETAL}"/><path d="${VEIN}"/></g>`).join('')}</g>`
  } else {
    const fills = style === 'aquila' ? [AQUILA.teal, AQUILA.blue] : [col]
    body = `<defs><mask id="v" maskUnits="userSpaceOnUse" x="-20" y="-20" width="552" height="552"><rect x="-20" y="-20" width="552" height="552" fill="#fff"/>${rot.map(r => `<path transform="rotate(${r} 256 256)" d="${VEIN}" fill="none" stroke="#000" stroke-width="9" stroke-linecap="round"/>`).join('')}</mask></defs><g mask="url(#v)">${rot.map((r, i) => `<path transform="rotate(${r} 256 256)" d="${PETAL}" fill="${fills[i % fills.length]}"/>`).join('')}</g>`
  }
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${vb}>${body}</svg>`)
}
export const aquilaLayer = (x: number, y: number, size: number, style: MarkStyle, col: string, fin: Fin = 'ink'): ImgL =>
  ({ id: uid(), name: style === 'aquila' ? 'Aquila stamp · Aquila colours' : 'Aquila stamp', x, y, rot: 0, op: 1, fin, type: 'image', w: size, h: size, src: aquilaSrc(style, col), mark: { style, col } })

/** Board rule (23 Nov): the Aquila stamp sits just after "Powered by PCT". */
export function addStampBesidePct(p: Product) {
  if (p.layers.some(l => l.type === 'image' && l.mark)) return
  const t = p.layers.find(l => l.type === 'text' && l.name === 'Powered by PCT') as TextL | undefined
  if (!t) return
  const fs = t.size * 0.3528, half = (t.text.length * fs * (0.6 + t.tr / 1000)) / 2, sz = Math.max(3.2, fs * 2.1)
  p.layers.push(aquilaLayer(t.x + half + sz * 0.5 + 1, t.y, sz, 'solid', C.gold, 'gold'))
}

/** Rough outside size of the finished item (mm): length, width, thickness. Used for the pouch fit check. */
export function outside(p: Product): { len: number; wid: number; thk: number; label: string } {
  const d = p.dims
  switch (p.kind) {
    case 'tube': return { len: d.L!, wid: Math.round(d.D! * 1.15), thk: d.D!, label: `${d.L} mm long` }
    case 'mist': { const len = d.H! + 10 + 28; return { len, wid: d.D!, thk: d.D!, label: `${len} mm tall` } }
    case 'wipes': return { len: d.W!, wid: d.H!, thk: d.T! + 3, label: `${d.W} × ${d.H} mm` }
    case 'pouch': return { len: d.W!, wid: d.H!, thk: d.T!, label: '' }
  }
}

let n = 0
export const uid = () => 'L' + Date.now().toString(36) + (n++).toString(36)

const base = (name: string, x: number, y: number, fin: Fin = 'ink') => ({ id: uid(), name, x, y, rot: 0, op: 1, fin })
export const T = (name: string, text: string, x: number, y: number, o: Partial<TextL> = {}): TextL =>
  ({ ...base(name, x, y), type: 'text', text, font: 'Cormorant Garamond', size: 12, wt: 600, col: C.white, al: 'center', tr: 0, lh: 1.08, ...o })
export const R = (name: string, x: number, y: number, w: number, h: number, fill: string, o: Partial<RectL> = {}): RectL =>
  ({ ...base(name, x, y), type: 'rect', w, h, rad: 0, fill, stroke: '#000000', sw: 0, ...o })

function tubeLayers(p: Product, title: string, size: string, how: string): Layer[] {
  const { W, H } = artSize(p), f = W / 4, b = (3 * W) / 4, top = CRIMP + 2
  const cream = H * 0.44
  return [
    R('Cream top', W / 2, (cream + 0) / 2 - BLEED / 2, W + 2 * BLEED, cream + BLEED, C.cream),
    T('aqlo logo', 'aqlo', f, top + (cream - top) * 0.52, { size: Math.round(W * 0.22), col: C.ink, wt: 600 }),
    T('Product name', title, f, cream + (H - cream) * 0.33, { size: Math.round(W * 0.075), lh: 1.02 }),
    T('Size', size, f, cream + (H - cream) * 0.62, { font: 'Inter', size: 6, wt: 500, tr: 40 }),
    T('Powered by PCT', 'Powered by PCT', f, H - 9, { font: 'Inter', size: 5, wt: 600, col: C.gold, fin: 'gold', tr: 60 }),
    T('Back logo', 'aqlo', b, top + (cream - top) * 0.45, { size: Math.round(W * 0.09), col: C.ink }),
    T('Directions', how, b, cream + (H - cream) * 0.3, { font: 'Inter', size: 4.6, wt: 400, lh: 1.35 }),
    T('Maker', 'Aquila Bioscience · Batch 001', b, H - 18, { font: 'Inter', size: 4, wt: 500, col: C.cream }),
    { ...base('Barcode', b, H - 8.5), type: 'barcode', w: 18, h: 7 },
  ]
}

export function defaultDoc(): Doc {
  const mk = (key: string, name: string, kind: Kind, preset: string, body: string, extra: Partial<Product> = {}): Product => {
    const pr = PRESETS[kind].find(x => x.id === preset)!
    return { key, name, kind, preset, dims: { ...pr.dims }, colors: { body, cap: body, zip: C.gold }, bodyFin: 'satin', capFin: 'gloss', metal: 'gold', material: 'pu', layers: [], ...extra }
  }
  const wipes = mk('wipes', 'Cleansing Wipes', 'wipes', 'w10', C.wipes, { capFin: 'satin' })
  const wash = mk('wash', 'Gentle Face Wash', 'tube', 't50', C.wash)
  const mist = mk('mist', 'Everyday Mist', 'mist', 'm50', C.mist, { colors: { body: C.mist, cap: '#ffffff', zip: C.gold } })
  const gel = mk('gel', 'Soothing Gel', 'tube', 't30', C.gel)
  const pouch = mk('pouch', 'Pocket Lab pouch', 'pouch', 'p20', C.pouch, { bodyFin: 'satin' })

  wash.layers = tubeLayers(wash, 'Gentle\nFace Wash', '50 ml · 1.7 fl oz', 'Squeeze a little onto\nwet hands, lather,\nthen rinse well.')
  gel.layers = tubeLayers(gel, 'Soothing\nGel', '30 ml · 1 fl oz', 'Smooth a thin layer\nonto clean skin.')
  {
    const { W, H } = artSize(mist), f = W / 4, b = (3 * W) / 4, cream = H * 0.42
    mist.layers = [
      R('Cream top', W / 2, cream / 2 - BLEED / 2, W + 2 * BLEED, cream + BLEED, C.cream),
      T('aqlo logo', 'aqlo', f, cream * 0.5, { size: Math.round(W * 0.22), col: C.ink }),
      T('Product name', 'Everyday\nMist', f, cream + (H - cream) * 0.33, { size: Math.round(W * 0.075), lh: 1.02 }),
      T('Size', '50 ml · 1.7 fl oz', f, cream + (H - cream) * 0.62, { font: 'Inter', size: 6, wt: 500, tr: 40 }),
      T('Powered by PCT', 'Powered by PCT', f, H - 9, { font: 'Inter', size: 5, wt: 600, col: C.gold, fin: 'gold', tr: 60 }),
      T('Back logo', 'aqlo', b, cream * 0.45, { size: Math.round(W * 0.09), col: C.ink }),
      T('Directions', 'Hold 20 cm away,\nclose eyes and mist\nover face or hands.', b, cream + (H - cream) * 0.3, { font: 'Inter', size: 4.6, wt: 400, lh: 1.35 }),
      T('Maker', 'Aquila Bioscience · Batch 001', b, H - 18, { font: 'Inter', size: 4, wt: 500, col: C.cream }),
      { ...base('Barcode', b, H - 8.5), type: 'barcode', w: 18, h: 7 },
    ]
  }
  {
    // Same system as the bottles: cream top block, green body, white name, gold "Powered by PCT".
    const W = wipes.dims.W!, H = wipes.dims.H!, Tk = wipes.dims.T!, band = H * 0.62, sy = H + Tk / 2, lidY = lidRect(wipes).y
    wipes.layers = [
      R('Cream top', W / 2, band / 2 - BLEED / 2, W + 2 * BLEED, band + BLEED, C.cream),
      R('Cream back edge', W / 2, 2 * H + Tk + Tk / 2 + BLEED / 2, W + 2 * BLEED, Tk + BLEED, C.cream),
      T('aqlo logo', 'aqlo', W / 2, lidY, { size: 30, col: C.gold, fin: 'gold' }),
      T('Product name', 'Cleansing Wipes', W / 2 - 14, band + (H - band) * 0.42, { size: 15 }),
      T('Count', '10 wipes', W - 22, band + (H - band) * 0.44, { font: 'Inter', size: 6.5, wt: 500, tr: 40 }),
      T('Powered by PCT', 'Powered by PCT', W / 2, H - 5, { font: 'Inter', size: 4.6, wt: 600, col: C.gold, fin: 'gold', tr: 60 }),
      // edges of the wrap
      T('Front edge text', 'Cleansing Wipes  ·  10 wipes', W / 2, sy, { font: 'Inter', size: 6, wt: 500, tr: 60 }),
      T('Back edge maker', 'aqlo  ·  Aquila Bioscience  ·  Batch 001', W / 2, 2 * H + Tk + Tk / 2, { font: 'Inter', size: 5, wt: 500, col: C.ink, tr: 40 }),
      // bottom
      T('Directions', 'Lift the lid, pull one wipe,\nthen press the lid shut\nto keep the rest moist.', W / 2 - 14, H + Tk + H * 0.4, { font: 'Inter', size: 5.5, wt: 400, lh: 1.4 }),
      { ...base('Barcode', W - WIPE_SEAL - 16, H + Tk + H * 0.4), type: 'barcode', w: 18, h: 9 },
      T('Bottom maker', 'Aquila Bioscience · Batch 001', W / 2, H + Tk + H * 0.78, { font: 'Inter', size: 4.4, wt: 500, col: C.cream }),
    ]
  }
  {
    const W = pouch.dims.W!, H = pouch.dims.H!
    pouch.layers = [
      T('aqlo logo', 'aqlo', W / 2, H * 0.5, { size: 64, col: C.gold, fin: 'gold' }),
      T('Pocket Lab', 'Pocket Lab', W / 2, H * 0.5 + 20, { size: 13, col: C.gold, fin: 'gold', it: true, wt: 500 }),
      // back
      aquilaLayer(W + W / 2, H * 0.5, 14, 'solid', C.gold, 'gold'),
      T('Back batch tag', 'Pocket Lab  ·  Batch 001', W + W / 2, H * 0.5 + 14, { font: 'Inter', size: 6, wt: 500, col: C.gold, fin: 'gold', tr: 80 }),
    ]
  }
  for (const k of ['wipes', 'wash', 'mist', 'gel']) addStampBesidePct({ wipes, wash, mist, gel }[k as 'wipes'])
  return { v: 1, rev: DESIGN_REV, name: 'Batch 001 · board design', palette: [...PALETTE], products: { wipes, wash, mist, gel, pouch }, order: ['wipes', 'wash', 'mist', 'gel', 'pouch'] }
}

export const DESIGN_REV = 7
/** Bring older saved designs up to date: the first wipes default (cream tub, green band) is swapped for the matching one. */
export function migrate(d: Doc): Doc {
  if ((d.rev || 1) >= DESIGN_REV) return d
  if ((d.rev || 1) < 2) d = migrate2(d)
  // rev 3: "aqlo" moves onto the wipes lid, in gold foil (Cherrelle, 27 Nov)
  const w3 = d.products?.wipes
  if (w3 && (d.rev || 1) < 3) {
    const q = clone(w3), lg = q.layers.find(l => l.name === 'aqlo logo') as TextL | undefined
    if (lg && !onLid(q, lg)) { const r = lidRect(q); Object.assign(lg, { x: r.x, y: r.y, size: 30, col: C.gold, fin: 'gold' }) }
    d = { ...d, products: { ...d.products, wipes: q } }
  }
  // rev 4: wipes become a soft flow-wrap pack (one wrap: top, front edge, bottom, back edge), not a box
  const w4 = d.products?.wipes
  if (w4 && (d.rev || 1) < 4) {
    const q = clone(w4), W = q.dims.W!, D = q.dims.H!, Tk = q.dims.T!, nd = defaultDoc().products.wipes
    const keep: Layer[] = []
    for (const l of q.layers) {
      if (/^(Right side logo|Left side logo|Back side maker|Barcode|Front side text|Directions|Bottom maker)$/.test(l.name)) continue
      if (l.x > W) { l.x = Math.min(W - WIPE_SEAL - 10, Math.max(WIPE_SEAL + 10, l.x - W - D)); l.y = 2 * D + Tk + Tk / 2 }
      keep.push(l)
    }
    for (const l of nd.layers) if (/^(Front edge text|Back edge maker|Directions|Barcode|Bottom maker)$/.test(l.name)) keep.push(clone(l))
    q.layers = keep
    d = { ...d, products: { ...d.products, wipes: q } }
  }
  // rev 6 (Cherrelle, 27 Nov): top keeps cream + green band; only the back edge strip turns cream (undoes the all-cream top of rev 5)
  const w6 = d.products?.wipes
  if (w6 && (d.rev || 1) < 6) {
    const q = clone(w6), D = q.dims.H!, Tk = q.dims.T!, W = q.dims.W!, band = D * 0.62
    const ct = q.layers.find(l => l.type === 'rect' && l.name === 'Cream top') as RectL | undefined
    if (ct && ct.h > band + BLEED + 1) { ct.y = band / 2 - BLEED / 2; ct.h = band + BLEED
      for (const l of q.layers) if (l.type === 'text' && l.y > band && l.y < D && !onLid(q, l) && l.col.toLowerCase() === C.ink) l.col = C.white }
    if (!q.layers.some(l => l.name === 'Cream back edge')) q.layers.unshift(R('Cream back edge', W / 2, 2 * D + Tk + Tk / 2 + BLEED / 2, W + 2 * BLEED, Tk + BLEED, C.cream))
    for (const l of q.layers) if (l.type === 'text' && l.y > 2 * D + Tk && l.col.toLowerCase() === C.cream) l.col = C.ink
    d = { ...d, products: { ...d.products, wipes: q } }
  }
  return { ...d, rev: DESIGN_REV }
}
function migrate2(d: Doc): Doc {
  const w = d.products?.wipes
  const nd = defaultDoc()
  if (w && w.colors.body.toLowerCase() === C.cream && w.layers.some(l => l.name === 'Green band')) {
    d = { ...d, products: { ...d.products, wipes: nd.products.wipes } }
  } else if (w) {
    // a wipes design she changed: keep her top artwork, add the new sides and bottom from the board design
    const extra = nd.products.wipes.layers.filter(l => /side|Barcode|Directions|Bottom maker/.test(l.name))
    d = { ...d, products: { ...d.products, wipes: { ...w, layers: [...w.layers, ...clone(extra)] } } }
  }
  const prods = { ...d.products }
  for (const k of Object.keys(prods)) if (k !== 'pouch') { const q = clone(prods[k]); addStampBesidePct(q); prods[k] = q }
  d = { ...d, products: prods }
  return { ...d, rev: 2 }
}

/** Rescale layer positions when a product changes size, so the design keeps its place. */
export function rescale(p: Product, oldS: { W: number; H: number }) {
  const s = artSize(p), fx = s.W / oldS.W, fy = s.H / oldS.H
  for (const l of p.layers) { l.x *= fx; l.y *= fy; if ('w' in l && l.type !== 'barcode') { (l as RectL).w *= fx; if ('h' in l) (l as RectL).h *= fy } }
}

export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
