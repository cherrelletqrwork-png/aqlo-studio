// New AQLO looks (2 Dec 2026), built for real silkscreen on stock bottles:
// one solid body colour per item, one ink per item (Sugar Line uses two), no printed colour blocks, no gradients.
import { defaultDoc, artSize, lidRect, PRESETS, aquilaLayer, uid, T, C, clone, type Doc, type Product, type Layer, type TextL, type LineL, type RectL, type ImgL, type Fin } from './model'

export interface Look { id: string; label: string; blurb: string; make: () => Doc }

const IVORY = '#f3efe6', WHITE = '#fbfaf6', SILVER = '#cfd2d5', GOLDCAP = '#cfae6a', FOREST = '#1A3324', MGOLD = '#c8a55e'
const SPECTRUM: Record<string, string> = { wipes: '#1A3324', wash: '#2A4A36', mist: '#3D6249', gel: '#557C5F' }
const NUM: Record<string, string> = { wipes: '01', wash: '02', mist: '03', gel: '04' }
const NAME: Record<string, [string, string]> = { wipes: ['Cleansing Wipes', '10 wipes'], wash: ['Face Wash', '50 ml · 1.7 fl oz'], mist: ['Everyday Mist', '50 ml · 1.7 fl oz'], gel: ['Soothing Gel', '30 ml · 1 fl oz'] }
const HOW: Record<string, string> = {
  wipes: 'Lift the lid, pull one wipe,\nthen press the lid shut.',
  wash: 'Squeeze a little onto wet\nhands, lather, rinse well.',
  mist: 'Hold 20 cm away, close\neyes, mist over face.',
  gel: 'Smooth a thin layer\nonto clean skin.',
}
const ITEMS = ['wipes', 'wash', 'mist', 'gel'] as const

const L = (name: string, x: number, y: number, w: number, sw: number, col: string, fin: Fin = 'ink'): LineL => ({ id: uid(), name, x, y, rot: 0, op: 1, fin, type: 'line', w, sw, col })
const Box = (name: string, x: number, y: number, w: number, h: number, col: string, sw = 0.35, rad = 0): RectL => ({ id: uid(), name, x, y, rot: 0, op: 1, fin: 'ink', type: 'rect', w, h, rad, fill: 'transparent', stroke: col, sw })
const Img = (name: string, x: number, y: number, w: number, h: number, svg: string, fin: Fin): ImgL => ({ id: uid(), name, x, y, rot: 0, op: 1, fin, type: 'image', w, h, src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) })

/** A chain of sugar rings (the PCT idea) as one fine line, sized in mm so it prints at a real stroke width. */
function sugarChain(wmm: number, hmm: number, stroke = 0.42) {
  const r = hmm * 0.36, step = r * 2.6, cy = hmm / 2, pts: string[] = []
  let x = r + 0.6, i = 0, prev: [number, number] | null = null
  while (x + r < wmm - 0.6) {
    const yy = cy + (i % 2 ? -1 : 1) * hmm * 0.1
    const hex = Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 6 + (k * Math.PI) / 3; return [x + r * Math.cos(a), yy + r * Math.sin(a)] as [number, number] })
    pts.push(`<polygon points="${hex.map(p => p.map(v => v.toFixed(2)).join(',')).join(' ')}"/>`)
    pts.push(`<circle cx="${(x + r * Math.cos(-Math.PI / 6)).toFixed(2)}" cy="${(yy + r * Math.sin(-Math.PI / 6)).toFixed(2)}" r="${(r * 0.2).toFixed(2)}"/>`)
    if (prev) pts.push(`<line x1="${prev[0].toFixed(2)}" y1="${prev[1].toFixed(2)}" x2="${(x - r * 0.87).toFixed(2)}" y2="${yy.toFixed(2)}"/>`)
    prev = [x + r * 0.87, yy]; x += step; i++
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wmm.toFixed(2)} ${hmm.toFixed(2)}" width="${Math.round(wmm * 24)}" height="${Math.round(hmm * 24)}"><g fill="none" stroke="#000" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round">${pts.join('')}</g></svg>`
}

function base(name: string): Doc {
  const d = defaultDoc(); d.name = name; return clone(d)
}
const fs = (pt: number) => pt * 0.3528

/** Back of a bottle or tube: Powered by PCT + Aquila stamp, directions, maker. One ink, all text 6 pt or bigger. */
function backPanel(p: Product, ink: string, fin: Fin = 'ink', top = 0.18): Layer[] {
  const { W, H } = artSize(p), b = (3 * W) / 4, k = p.key
  const pct = T('Powered by PCT', 'POWERED BY PCT', b - 3, H * top, { font: 'Inter', size: 6, wt: 600, col: ink, fin, tr: 160 })
  const half = ('POWERED BY PCT'.length * fs(6) * (0.6 + 0.16)) / 2
  return [
    T('Back logo', 'aqlo', b, H * top - 9, { size: 16, wt: 600, col: ink, fin }),
    pct,
    aquilaLayer(b - 3 + half + 3.2, H * top, 4.2, 'solid', ink, fin),
    T('Directions', HOW[k], b, H * (top + 0.28), { font: 'Inter', size: 6.5, wt: 400, lh: 1.4, col: ink, fin }),
    T('Maker', 'Aquila Bioscience · Singapore\nBatch 001', b, H * (top + 0.52), { font: 'Inter', size: 6, wt: 500, lh: 1.4, col: ink, fin, tr: 40 }),
  ]
}

function setBody(p: Product, body: string, cap: string, bodyFin: Product['bodyFin'], capFin: Product['capFin']) {
  p.colors = { ...p.colors, body, cap }; p.bodyFin = bodyFin; p.capFin = capFin
  p.metal = cap === GOLDCAP ? 'gold' : 'silver'
}

/* ---------------- Atelier family ---------------- */
interface AtelierOpt { name: string; body: (k: string) => string; ink: (k: string) => string; inkFin?: Fin; cap: string; bodyFin: Product['bodyFin']; capFin: Product['capFin']; lid?: (k: string) => string }
function atelierLook(o: AtelierOpt): Doc {
  const d = base(o.name)
  for (const k of ITEMS) {
    const p = d.products[k], ink = o.ink(k), fin = o.inkFin || 'ink', [nm, sz] = NAME[k]
    setBody(p, o.body(k), k === 'wipes' ? (o.lid ? o.lid(k) : o.body(k)) : o.cap, o.bodyFin, k === 'wipes' ? 'satin' : o.capFin)
    if (o.cap === GOLDCAP || o.cap === SILVERCAP) p.metal = o.cap === GOLDCAP ? 'gold' : 'silver'
    const t = (o2: Partial<TextL>) => ({ col: ink, fin, ...o2 })
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, Tk = p.dims.T!, lid = lidRect(p)
      p.layers = [
        T('aqlo logo', 'aqlo', lid.x, lid.y - 1, t({ size: 34, wt: 500 })),
        T('Product name', nm.toUpperCase(), W / 2, D * 0.69, t({ font: 'Inter', size: 7.5, wt: 500, tr: 320 })),
        L('Hairline', W / 2, D * 0.77, 12, 0.35, ink, fin),
        T('Count', sz.toUpperCase(), W / 2, D * 0.84, t({ font: 'Inter', size: 6, wt: 500, tr: 160 })),
        T('Front edge text', 'aqlo  ·  CLEANSING WIPES', W / 2, D + Tk / 2, t({ font: 'Inter', size: 6, wt: 500, tr: 200 })),
        T('Powered by PCT', 'POWERED BY PCT', W / 2 - 3, D + Tk + D * 0.22, t({ font: 'Inter', size: 6, wt: 600, tr: 160 })),
        T('Directions', HOW.wipes, W / 2, D + Tk + D * 0.46, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.4 })),
        T('Bottom maker', 'Aquila Bioscience · Singapore · Batch 001', W / 2, D + Tk + D * 0.74, t({ font: 'Inter', size: 6, wt: 500, tr: 40 })),
        T('Back edge maker', 'aqlo  ·  Pocket Lab  ·  Batch 001', W / 2, 2 * D + Tk + Tk / 2, t({ font: 'Inter', size: 6, wt: 500, tr: 120 })),
      ]
      const half = ('POWERED BY PCT'.length * fs(6) * 0.76) / 2
      p.layers.push(aquilaLayer(W / 2 - 3 + half + 3.2, D + Tk + D * 0.22, 4.2, 'solid', ink, fin))
      continue
    }
    const { W, H } = artSize(p), f = W / 4, big = Math.round(H * 0.56 / 2 / 0.3528)
    p.layers = [
      T('aqlo logo', 'aqlo', f, H * 0.38, t({ size: big, wt: 500, rot: -90, lh: 1 })),
      T('Product name', nm.toUpperCase(), f, H - 25, t({ font: 'Inter', size: 7, wt: 500, tr: 300 })),
      L('Hairline', f, H - 19.5, 10, 0.35, ink, fin),
      T('Size', sz.toUpperCase(), f, H - 14.5, t({ font: 'Inter', size: 6, wt: 500, tr: 120 })),
      ...backPanel(p, ink, fin, 0.2),
    ]
  }
  pouch(d, 'atelier')
  return d
}
const CREAM_INK = '#efe6d2', SILVERCAP = '#d5d8dc', SILVERBODY = '#c3c7cc', SPECTRUM_BODY: Record<string, string> = { wipes: '#1A3324', wash: '#24402F', mist: '#335a43', gel: '#4b7257' }
const atelier = () => atelierLook({ name: 'Atelier · Ivory (first try)', body: () => IVORY, ink: k => SPECTRUM[k], cap: SILVERCAP, bodyFin: 'soft', capFin: 'metal' })
const atelierForest = () => atelierLook({ name: 'Atelier · Forest', body: () => FOREST, ink: () => CREAM_INK, cap: GOLDCAP, bodyFin: 'soft', capFin: 'metal' })
const atelierSpectrum = () => atelierLook({ name: 'Atelier · Spectrum', body: k => SPECTRUM_BODY[k], ink: () => CREAM_INK, cap: GOLDCAP, bodyFin: 'soft', capFin: 'metal' })
const atelierGold = () => atelierLook({ name: 'Atelier · Forest & Gold', body: () => FOREST, ink: () => MGOLD, inkFin: 'mgold', cap: GOLDCAP, bodyFin: 'soft', capFin: 'metal' })
const atelierSilver = () => atelierLook({ name: 'Atelier · Silver', body: () => SILVERBODY, ink: () => FOREST, cap: SILVERCAP, bodyFin: 'metal', capFin: 'metal', lid: () => FOREST })

/* ---------------- Look 2: Forest Noir ---------------- */
function noir(): Doc {
  const d = base('Look 2 · Forest Noir')
  for (const k of ITEMS) {
    const p = d.products[k], [nm, sz] = NAME[k], g: Partial<TextL> = { col: MGOLD, fin: 'mgold' }
    setBody(p, FOREST, k === 'wipes' ? FOREST : GOLDCAP, 'soft', 'gloss')
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, Tk = p.dims.T!, lid = lidRect(p)
      p.layers = [
        T('aqlo logo', 'aqlo', lid.x, lid.y - 1, { size: 32, wt: 600, ...g }),
        T('Number', `N° ${NUM[k]}`, 18, 10, { font: 'Instrument Serif', size: 11, wt: 400, it: true, ...g, al: 'left' }),
        T('Product name', nm.toUpperCase(), W / 2, D * 0.7, { font: 'Italiana', size: 12, wt: 400, tr: 220, ...g }),
        L('Gold rule', W / 2, D * 0.79, 14, 0.35, MGOLD, 'mgold'),
        T('Count', sz.toUpperCase(), W / 2, D * 0.86, { font: 'Inter', size: 6, wt: 500, tr: 200, ...g }),
        T('Front edge text', 'aqlo  ·  N° 01  ·  CLEANSING WIPES', W / 2, D + Tk / 2, { font: 'Inter', size: 6, wt: 500, tr: 200, ...g }),
        T('Powered by PCT', 'POWERED BY PCT', W / 2 - 3, D + Tk + D * 0.22, { font: 'Inter', size: 6, wt: 600, tr: 160, ...g }),
        T('Directions', HOW.wipes, W / 2, D + Tk + D * 0.46, { font: 'Inter', size: 6.5, wt: 400, lh: 1.4, ...g }),
        T('Bottom maker', 'Aquila Bioscience · Singapore · Batch 001', W / 2, D + Tk + D * 0.74, { font: 'Inter', size: 6, wt: 500, tr: 40, ...g }),
        T('Back edge maker', 'aqlo  ·  Pocket Lab  ·  Batch 001', W / 2, 2 * D + Tk + Tk / 2, { font: 'Inter', size: 6, wt: 500, tr: 120, ...g }),
      ]
      const half = ('POWERED BY PCT'.length * fs(6) * 0.76) / 2
      p.layers.push(aquilaLayer(W / 2 - 3 + half + 3.2, D + Tk + D * 0.22, 4.2, 'solid', MGOLD, 'mgold'))
      continue
    }
    const { W, H } = artSize(p), f = W / 4
    p.layers = [
      T('Number', `N° ${NUM[k]}`, f, H * 0.13, { font: 'Instrument Serif', size: 12, wt: 400, it: true, ...g }),
      T('aqlo logo', 'aqlo', f, H * 0.4, { size: Math.round(W * 0.27), wt: 600, ...g }),
      L('Gold rule', f, H * 0.53, 12, 0.35, MGOLD, 'mgold'),
      T('Product name', nm.toUpperCase().replace(' ', '\n'), f, H * 0.66, { font: 'Italiana', size: 11, wt: 400, tr: 220, lh: 1.25, ...g }),
      T('Size', sz.toUpperCase(), f, H - 10, { font: 'Inter', size: 6, wt: 500, tr: 160, ...g }),
      ...backPanel(p, MGOLD, 'mgold', 0.2),
    ]
  }
  pouch(d, 'noir')
  return d
}

/* ---------------- Look 3: Specimen ---------------- */
function specimen(): Doc {
  const d = base('Look 3 · Specimen')
  const ink = '#1c3527'
  for (const k of ITEMS) {
    const p = d.products[k], [nm, sz] = NAME[k], mono: Partial<TextL> = { font: 'Space Grotesk', wt: 500, col: ink }
    setBody(p, WHITE, k === 'wipes' ? WHITE : SILVER, 'gloss', 'gloss')
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, Tk = p.dims.T!, lid = lidRect(p)
      p.layers = [
        T('aqlo logo', 'aqlo', lid.x, lid.y - 1, { size: 32, wt: 600, col: ink }),
        Box('Specimen frame', W / 2, D * 0.77, W - 2 * 10 - 12, D * 0.34, ink),
        T('Specimen no.', 'SPECIMEN 01', 24, D * 0.66, { ...mono, size: 6, tr: 160, al: 'left' }),
        T('Number', '01', W - 26, D * 0.77, { font: 'Instrument Serif', size: 40, wt: 400, col: ink }),
        T('Product name', nm, 24, D * 0.77, { font: 'Instrument Serif', size: 15, wt: 400, col: ink, al: 'left' }),
        T('Data line', `PCT  ·  ${sz.toUpperCase()}  ·  BATCH 001`, 24, D * 0.88, { ...mono, size: 6, tr: 120, al: 'left' }),
        T('Front edge text', 'aqlo  ·  SPECIMEN 01  ·  CLEANSING WIPES', W / 2, D + Tk / 2, { ...mono, size: 6, tr: 160 }),
        T('Powered by PCT', 'POWERED BY PCT', W / 2 - 3, D + Tk + D * 0.22, { ...mono, size: 6, wt: 600, tr: 160 }),
        T('Directions', HOW.wipes, W / 2, D + Tk + D * 0.46, { font: 'Inter', size: 6.5, wt: 400, lh: 1.4, col: ink }),
        T('Bottom maker', 'Aquila Bioscience · Singapore · Batch 001', W / 2, D + Tk + D * 0.74, { ...mono, size: 6, tr: 40 }),
        T('Back edge maker', 'aqlo  ·  Pocket Lab  ·  Batch 001', W / 2, 2 * D + Tk + Tk / 2, { ...mono, size: 6, tr: 120 }),
      ]
      const half = ('POWERED BY PCT'.length * fs(6) * 0.76) / 2
      p.layers.push(aquilaLayer(W / 2 - 3 + half + 3.2, D + Tk + D * 0.22, 4.2, 'solid', ink, 'ink'))
      continue
    }
    const { W, H } = artSize(p), f = W / 4, bw = Math.min(W / 2 - 9, 40), x0 = f - bw / 2 + 3.5
    p.layers = [
      T('aqlo logo', 'aqlo', f, H * 0.13, { size: Math.round(W * 0.2), wt: 600, col: ink }),
      Box('Specimen frame', f, H * 0.6, bw, H * 0.62, ink),
      T('Specimen no.', `SPECIMEN ${NUM[k]}`, x0, H * 0.36, { ...mono, size: 6, tr: 160, al: 'left' }),
      L('Rule', f, H * 0.41, bw, 0.35, ink),
      T('Number', NUM[k], f, H * 0.54, { font: 'Instrument Serif', size: Math.round(H * 0.6), wt: 400, col: ink }),
      T('Product name', nm.replace(' ', '\n'), f, H * 0.74, { font: 'Instrument Serif', size: 13, wt: 400, lh: 1, col: ink }),
      T('Data line', `PCT · ${sz.split(' · ')[0].toUpperCase()}`, x0, H * 0.86, { ...mono, size: 6, tr: 120, al: 'left' }),
      ...backPanel(p, ink, 'ink', 0.2),
    ]
  }
  pouch(d, 'specimen')
  return d
}

/* ---------------- Look 4: Sugar Line (2 inks) ---------------- */
function sugarLine(): Doc {
  const d = base('Look 4 · Sugar Line')
  const ink = FOREST
  // One gold chain of sugar rings at the SAME height from the table on every bottle, so the line runs on across the kit.
  const LINE_FROM_TABLE = 38
  for (const k of ITEMS) {
    const p = d.products[k], [nm, sz] = NAME[k]
    setBody(p, IVORY, k === 'wipes' ? IVORY : GOLDCAP, 'soft', 'gloss')
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, Tk = p.dims.T!, lid = lidRect(p)
      p.layers = [
        T('aqlo logo', 'aqlo', lid.x, lid.y - 1, { size: 32, wt: 600, col: ink }),
        Img('Sugar line (gold)', W / 2, D * 0.62, W - 2, 8, sugarChain(W - 2, 8), 'mgold'),
        T('Product name', nm, W / 2, D * 0.79, { size: 15, wt: 500, it: true, col: ink }),
        T('Count', sz.toUpperCase(), W / 2, D * 0.89, { font: 'Inter', size: 6, wt: 500, col: ink, tr: 200 }),
        T('Front edge text', 'aqlo  ·  CLEANSING WIPES', W / 2, D + Tk / 2, { font: 'Inter', size: 6, wt: 500, col: ink, tr: 200 }),
        T('Powered by PCT', 'POWERED BY PCT', W / 2 - 3, D + Tk + D * 0.22, { font: 'Inter', size: 6, wt: 600, col: ink, tr: 160 }),
        T('Directions', HOW.wipes, W / 2, D + Tk + D * 0.46, { font: 'Inter', size: 6.5, wt: 400, lh: 1.4, col: ink }),
        T('Bottom maker', 'Aquila Bioscience · Singapore · Batch 001', W / 2, D + Tk + D * 0.74, { font: 'Inter', size: 6, wt: 500, col: ink, tr: 40 }),
        T('Back edge maker', 'aqlo  ·  Pocket Lab  ·  Batch 001', W / 2, 2 * D + Tk + Tk / 2, { font: 'Inter', size: 6, wt: 500, col: ink, tr: 120 }),
      ]
      const half = ('POWERED BY PCT'.length * fs(6) * 0.76) / 2
      p.layers.push(aquilaLayer(W / 2 - 3 + half + 3.2, D + Tk + D * 0.22, 4.2, 'solid', ink, 'ink'))
      continue
    }
    const { W, H } = artSize(p), f = W / 4
    // height of artwork y above the table: tubes stand on the cap, the mist stands on its base
    const capH = p.kind === 'tube' ? Math.round(p.dims.D! * 0.5) + 6 : 0
    const yLine = Math.min(H - 6, Math.max(H * 0.55, capH + H - LINE_FROM_TABLE))
    p.layers = [
      T('aqlo logo', 'aqlo', f, H * 0.17, { size: Math.round(W * 0.24), wt: 600, col: ink }),
      T('Product name', nm.replace(' ', '\n'), f, H * 0.36, { size: 13, wt: 500, it: true, lh: 1.05, col: ink }),
      T('Size', sz.toUpperCase(), f, H * 0.5, { font: 'Inter', size: 6, wt: 500, col: ink, tr: 160 }),
      Img('Sugar line (gold)', W / 2, yLine, W, 8, sugarChain(W, 8), 'mgold'),
      ...backPanel(p, ink, 'ink', 0.16),
    ]
  }
  pouch(d, 'sugar')
  return d
}

/** Pouch: board's Forest & Gold (dark green, gold zip). Gold FOIL only here (decided 1 Dec). Layout echoes each look. */
function pouch(d: Doc, look: 'atelier' | 'noir' | 'specimen' | 'sugar') {
  const p = d.products.pouch, W = p.dims.W!, H = p.dims.H!, gf: Partial<TextL> = { col: C.gold, fin: 'gold' }
  p.colors = { ...p.colors, body: '#163021', zip: C.gold }; p.metal = 'gold'; p.material = 'pu'; p.bodyFin = 'satin'
  const back = [aquilaLayer(W + W / 2, H * 0.47, 14, 'solid', C.gold, 'gold'), T('Back batch tag', 'POCKET LAB  ·  BATCH 001', W + W / 2, H * 0.47 + 14, { font: 'Inter', size: 6, wt: 500, tr: 200, ...gf })]
  if (look === 'atelier') p.layers = [T('aqlo logo', 'aqlo', W / 2, H * 0.47, { size: 84, wt: 500, ...gf }), T('Pocket Lab', 'POCKET LAB', W / 2, H * 0.47 + 22, { font: 'Inter', size: 7, wt: 500, tr: 420, ...gf }), ...back]
  if (look === 'noir') p.layers = [T('Number', 'N° 01 — 04', W / 2, H * 0.2, { font: 'Instrument Serif', size: 12, it: true, wt: 400, ...gf }), T('aqlo logo', 'aqlo', W / 2, H * 0.47, { size: 64, wt: 600, ...gf }), L('Gold rule', W / 2, H * 0.47 + 15, 16, 0.4, C.gold, 'gold'), T('Pocket Lab', 'POCKET LAB', W / 2, H * 0.47 + 22, { font: 'Italiana', size: 12, wt: 400, tr: 260, ...gf }), ...back]
  if (look === 'specimen') p.layers = [T('aqlo logo', 'aqlo', W / 2, H * 0.4, { size: 64, wt: 600, ...gf }), { ...Box('Specimen frame', W / 2, H * 0.66, 92, 16, C.gold, 0.4), fin: 'gold' as Fin }, T('Specimen tag', 'POCKET LAB  ·  SPECIMENS 01 — 04', W / 2, H * 0.66, { font: 'Space Grotesk', size: 7, wt: 500, tr: 180, ...gf }), ...back]
  if (look === 'sugar') p.layers = [T('aqlo logo', 'aqlo', W / 2, H * 0.42, { size: 64, wt: 600, ...gf }), T('Pocket Lab', 'Pocket Lab', W / 2, H * 0.42 + 19, { size: 15, it: true, wt: 500, ...gf }), Img('Sugar line (gold foil)', W / 2, H * 0.78, W - 24, 8, sugarChain(W - 24, 8, 0.5), 'gold'), ...back]
}

/* ---------------- Quiet family (2 Dec, from her refs: Chanel skincare, rhode, The Ordinary) ----------------
   Small lowercase logo near the top, lots of empty space, ingredient-first lowercase names near the bottom,
   one ink, caps the same colour as the bottle. */
const QNAME: Record<string, [string, string, string]> = {
  wipes: ['pct cleansing wipes', 'on-the-go cleansing cloths', '10 wipes'],
  wash: ['pct face wash', 'gentle daily cleanser', '50 ml  /  1.7 fl oz'],
  mist: ['pct face mist', 'light refreshing mist', '50 ml  /  1.7 fl oz'],
  gel: ['pct soothing gel', 'lightweight water gel', '30 ml  /  1 fl oz'],
}
function quietLook(name: string, body: string, ink: string, bodyFin: Product['bodyFin'] = 'soft'): Doc {
  const d = base(name)
  for (const k of ITEMS) {
    const p = d.products[k], [nm, desc, sz] = QNAME[k], t = (o: Partial<TextL>) => ({ col: ink, ...o })
    setBody(p, body, body, bodyFin, 'satin'); p.metal = 'silver'
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, Tk = p.dims.T!, lid = lidRect(p)
      p.layers = [
        T('aqlo logo', 'aqlo', lid.x, lid.y - 1, t({ size: 24, wt: 600 })),
        T('Product name', nm, W / 2, D * 0.7, t({ font: 'Inter', size: 9, wt: 500, tr: -10 })),
        T('Descriptor', desc, W / 2, D * 0.78, t({ font: 'Inter', size: 6.5, wt: 400 })),
        T('Count', sz, W / 2, D * 0.88, t({ font: 'Inter', size: 6, wt: 400 })),
        T('Front edge text', 'aqlo   pct cleansing wipes', W / 2, D + Tk / 2, t({ font: 'Inter', size: 6.5, wt: 500 })),
        T('Powered by PCT', 'powered by pct', W / 2 - 3, D + Tk + D * 0.22, t({ font: 'Inter', size: 6.5, wt: 500 })),
        T('Directions', HOW.wipes, W / 2, D + Tk + D * 0.46, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.4 })),
        T('Bottom maker', 'aquila bioscience · singapore · batch 001', W / 2, D + Tk + D * 0.74, t({ font: 'Inter', size: 6, wt: 400 })),
        T('Back edge maker', 'aqlo   pocket lab   batch 001', W / 2, 2 * D + Tk + Tk / 2, t({ font: 'Inter', size: 6, wt: 500 })),
      ]
      const half = ('powered by pct'.length * fs(6.5) * 0.55) / 2
      p.layers.push(aquilaLayer(W / 2 - 3 + half + 3.4, D + Tk + D * 0.22, 4.2, 'solid', ink, 'ink'))
      continue
    }
    const { W, H } = artSize(p), f = W / 4, b = (3 * W) / 4
    p.layers = [
      T('aqlo logo', 'aqlo', f, 15, t({ size: 24, wt: 600 })),
      T('Product name', nm, f, H - 27, t({ font: 'Inter', size: 8.5, wt: 500, tr: -10 })),
      T('Descriptor', desc, f, H - 21, t({ font: 'Inter', size: 6.5, wt: 400 })),
      T('Size', sz, f, H - 11, t({ font: 'Inter', size: 6, wt: 400 })),
      T('Back logo', 'aqlo', b, 15, t({ size: 14, wt: 600 })),
      T('Powered by PCT', 'powered by pct', b - 3, 27, t({ font: 'Inter', size: 6.5, wt: 500 })),
      aquilaLayer(b - 3 + ('powered by pct'.length * fs(6.5) * 0.55) / 2 + 3.4, 27, 4.2, 'solid', ink, 'ink'),
      T('Directions', HOW[k], b, H * 0.55, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.4 })),
      T('Maker', 'aquila bioscience · singapore\nbatch 001', b, H - 14, t({ font: 'Inter', size: 6, wt: 400, lh: 1.4 })),
    ]
  }
  const pw = d.products.pouch, W = pw.dims.W!, H = pw.dims.H!, gf: Partial<TextL> = { col: C.gold, fin: 'gold' }
  pw.layers = [
    T('aqlo logo', 'aqlo', W / 2, H * 0.3, { size: 40, wt: 600, ...gf }),
    T('Pocket Lab', 'pocket lab', W / 2, H * 0.78, { font: 'Inter', size: 8, wt: 500, ...gf }),
    aquilaLayer(W + W / 2, H * 0.47, 12, 'solid', C.gold, 'gold'),
    T('Back batch tag', 'pocket lab · batch 001', W + W / 2, H * 0.47 + 12, { font: 'Inter', size: 6.5, wt: 500, ...gf }),
  ]
  return d
}
const quietWhite = () => quietLook('Quiet · Clinic White', '#f7f6f2', '#1c3527', 'soft')
const quietStone = () => quietLook('Quiet · Stone', '#d9d2c5', '#1c3527', 'soft')
const quietSage = () => quietLook('Quiet · Sage', '#a9b5a2', '#fbfaf6', 'soft')


/* ---------------- Brief looks (3 Dec): Cherrelle's luxury brief ---------------- */
const BNAME: Record<string, [string, string, string, string, string]> = {
  // [tab name, front name, descriptor, size, preset]
  wipes: ['01 facial wipes', '01  facial wipes', 'cleansing wipes  /  pct', '10 wipes', 'w10'],
  wash: ['02 face wash', '02  face wash', 'gel cleanser  /  pct', '100 ml  /  3.38 fl oz', 't100'],
  mist: ['03 face mist', '03  face mist', 'hydrating mist  /  pct', '100 ml  /  3.38 fl oz', 'm100'],
  gel: ['04 shower gel', '04  shower gel', 'body cleanser  /  pct', '30 ml  /  1 fl oz', 't30'],
}
const BHOW: Record<string, string> = {
  wipes: 'pull one wipe, sweep over\nface and hands. press lid shut.',
  wash: 'massage onto wet skin,\nthen rinse well.',
  mist: 'close eyes and mist over\nface from 20 cm.',
  gel: 'lather on wet skin,\nthen rinse well.',
}
function briefLook(name: string, body: string, cap: string, ink: string, bodyFin: Product['bodyFin'], metal: Product['metal']): Doc {
  const d = base(name)
  for (const k of ITEMS) {
    const p = d.products[k], [tab, nm, desc, sz, preset] = BNAME[k], t = (o: Partial<TextL>) => ({ col: ink, ...o })
    const pr = PRESETS[p.kind].find(x => x.id === preset)
    if (pr) { p.preset = preset; p.dims = { ...pr.dims } }
    p.name = tab
    setBody(p, body, cap, bodyFin, 'matte'); p.metal = metal
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, Tk = p.dims.T!, lid = lidRect(p), by = D + Tk
      p.layers = [
        T('aqlo logo (lid)', 'aqlo', lid.x, lid.y, t({ size: 30, wt: 500 })),
        L('Rule', W / 2, D * 0.6, 8, 0.35, ink),
        T('Product name', nm, W / 2, D * 0.68, t({ font: 'Inter', size: 12, wt: 500, tr: 60 })),
        T('Descriptor', desc, W / 2, D * 0.77, t({ font: 'Inter', size: 8.5, wt: 500, tr: 40 })),
        T('Count', sz, W / 2, D * 0.9, t({ font: 'Inter', size: 7.5, wt: 500, tr: 100 })),
        T('Front edge', 'aqlo   ·   01 facial wipes', W / 2, D + Tk / 2, t({ font: 'Inter', size: 7, wt: 500, tr: 100 })),
        T('How to use title', 'how to use', W * 0.3, by + D * 0.2, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
        T('How to use', BHOW.wipes, W * 0.3, by + D * 0.34, t({ font: 'Inter', size: 7, wt: 400, lh: 1.45 })),
        T('Ingredients title', 'ingredients', W * 0.3, by + D * 0.56, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
        T('Ingredients', '[full ingredient list\nfrom the manufacturer]', W * 0.3, by + D * 0.68, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.45 })),
        aquilaLayer(W * 0.72, by + D * 0.22, 7, 'solid', ink, 'ink'),
        T('By Aquila', 'by Aquila Bioscience', W * 0.72, by + D * 0.36, t({ font: 'Inter', size: 7, wt: 500, tr: 60 })),
        T('Company', '[company address]\nmade in [country]', W * 0.72, by + D * 0.5, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.45 })),
        T('Back edge', 'aqlo   ·   pocket lab', W / 2, 2 * D + Tk + Tk / 2, t({ font: 'Inter', size: 7, wt: 500, tr: 100 })),
      ]
      continue
    }
    const { W, H } = artSize(p), f = W / 4, b = (3 * W) / 4, small = k === 'gel'
    p.layers = [
      T('aqlo logo', 'aqlo', f, small ? 20 : 24, t({ size: small ? 30 : 34, wt: 500 })),
      L('Rule', f, H - 43, 8, 0.35, ink),
      T('Product name', nm, f, H - 35, t({ font: 'Inter', size: small ? 11 : 12, wt: 500, tr: small ? 30 : 60 })),
      T('Descriptor', desc, f, H - 27.5, t({ font: 'Inter', size: small ? 7.5 : 8.5, wt: 500, tr: small ? 10 : 40 })),
      T('Size', sz, f, H - 12, t({ font: 'Inter', size: 7.5, wt: 500, tr: 100 })),
      T('How to use title', 'how to use', b, 18, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
      T('How to use', BHOW[k], b, 27, t({ font: 'Inter', size: 7, wt: 400, lh: 1.45 })),
      T('Ingredients title', 'ingredients', b, H * 0.42, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
      T('Ingredients', '[full ingredient list\nfrom the manufacturer]', b, H * 0.42 + 9, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.45 })),
      aquilaLayer(b, H - 36, 6, 'solid', ink, 'ink'),
      T('By Aquila', 'by Aquila Bioscience', b, H - 27, t({ font: 'Inter', size: 7, wt: 500, tr: 60 })),
      T('Company', '[company address]  ·  made in [country]', b, H - 20, t({ font: 'Inter', size: 6, wt: 400 })),
    ]
  }
  const pw = d.products.pouch, W = pw.dims.W!, H = pw.dims.H!, gf: Partial<TextL> = { col: C.gold, fin: 'gold' }
  pw.colors = { ...pw.colors, body: '#1F3626' }
  pw.layers = [
    // 16 Dec: David asked for a bigger, clearly visible front logo (was 48 pt)
    T('aqlo logo', 'aqlo', W / 2, H * 0.44, { size: 96, wt: 500, ...gf }),
    T('Pocket Lab', 'Pocket Lab', W / 2, H * 0.67, { size: 18, wt: 500, it: true, ...gf }),
    // back (her final pouch, 7 Dec): script 'By Aquila Bioscience' with the small Aquila mark under it
    T('By Aquila Bioscience (back)', 'By Aquila Bioscience', W + W / 2, H * 0.47, { font: 'Pinyon Script', size: 20, wt: 400, ...gf }),
    aquilaLayer(W + W / 2, H * 0.56, 8, 'solid', C.gold, 'gold'),
  ]
  return d
}
const briefGreen = () => briefLook('Brief A · Green & ivory', '#1F3626', '#1F3626', '#EAE4D9', 'soft', 'black')
const briefIvory = () => briefLook('Brief B · Ivory & green', '#ECE7DE', '#EAE4D9', '#1F3626', 'matte', 'silver')

/* ---------------- Hidden giant logo (3 Dec, Cherrelle's pick) ----------------
   Brief A layout, but the logo becomes a huge clear spot-gloss "aqlo" on matte green.
   It is tone-on-tone, so you only see it when light catches it. Ivory ink stays small. */
const HIDDEN = '#1B3022'
function hiddenLook(): Doc {
  const d = briefLook('Hidden logo · Forest', '#1F3626', '#1F3626', '#EAE4D9', 'matte', 'black')
  d.name = 'Hidden logo · Forest'
  for (const k of ITEMS) {
    const p = d.products[k]
    if (k === 'wipes') {
      const lid = lidRect(p)
      p.layers = p.layers.map(l => l.name === 'aqlo logo (lid)'
        ? T('Giant aqlo (clear gloss, lid)', 'aqlo', lid.x, lid.y - 1, { size: 92, wt: 500, col: HIDDEN, fin: 'gloss' })
        : l)
      continue
    }
    const { W, H } = artSize(p), f = W / 4, top = 10, bottom = H - 50
    const span = bottom - top, sizePt = Math.min(span / 1.72, (W / 2) * 0.78) / 0.3528
    p.layers = p.layers.filter(l => l.name !== 'aqlo logo')
    p.layers.unshift({ ...T('Giant aqlo (clear gloss)', 'aqlo', f, top + span / 2, { size: Math.round(sizePt), wt: 500, col: HIDDEN, fin: 'gloss', lh: 1 }), rot: -90 })
    p.layers.push(T('Small brand line', 'aqlo  ·  pocket lab', f, H - 5.5, { font: 'Inter', size: 6, wt: 500, tr: 160, col: '#EAE4D9' }))
  }
  return d
}

/* ---------------- Giant logo (4 Dec): Cherrelle liked the hidden logo but not green-on-green ----------------
   Same giant vertical "aqlo", now in a visible ink. ONE ink per item, solid only, text >= 6 pt, lines >= 0.35 mm.
   Luvum-style ref: rounded outline tag for the descriptor, lowercase names. Back has a plain-words PCT line
   (website wording only, no claims, no tech detail). */
const PCT_LINE = 'germs attach to sugars on our cells.\npct is made of decoys that attract them,\nso they grab pct, not your skin.'
const TAG: Record<string, string> = { wipes: 'cleansing wipes', wash: 'gel cleanser', mist: 'hydrating mist', gel: 'body cleanser' }
const NM2: Record<string, string> = { wipes: '01  facial wipes', wash: '02  face wash', mist: '03  face mist', gel: '04  shower gel' }
function pill(name: string, text: string, x: number, y: number, ink: string, pt = 7): Layer[] {
  const w = text.length * fs(pt) * 0.62 + 7, h = fs(pt) + 3.2
  return [Box(name + ' (outline)', x, y, w, h, ink, 0.35, h / 2), T(name, text, x, y + 0.15, { font: 'Inter', size: pt, wt: 500, col: ink, tr: 40 })]
}
function giantLook(name: string, body: string, cap: string, ink: string, bodyFin: Product['bodyFin'], metal: Product['metal']): Doc {
  const d = briefLook(name, body, cap, ink, bodyFin, metal)
  d.name = name
  const t = (o: Partial<TextL>) => ({ col: ink, ...o })
  for (const k of ITEMS) {
    const p = d.products[k]
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, lid = lidRect(p)
      p.layers = p.layers.filter(l => !['aqlo logo (lid)', 'Product name', 'Descriptor', 'Count', 'Rule'].includes(l.name))
      p.layers.unshift(
        T('aqlo logo (lid)', 'aqlo', lid.x, lid.y - 1, t({ size: 92, wt: 500 })),
        T('Product name', NM2.wipes, W / 2, D * 0.62, t({ font: 'Inter', size: 12, wt: 500, tr: 40 })),
        ...pill('Tag', TAG.wipes + '  ·  pct', W / 2, D * 0.74, ink),
        T('Count', '10 wipes', W / 2, D * 0.88, t({ font: 'Inter', size: 7.5, wt: 500, tr: 100 })),
      )
      continue
    }
    const { W, H } = artSize(p), f = W / 4, b = (3 * W) / 4, small = k === 'gel', sz = BNAME[k][3]
    const top = 10, bottom = H - 48, span = bottom - top
    const sizeMM = Math.min(span / 1.68, (W / 2) * 0.82)
    p.layers = [
      { ...T('Giant aqlo', 'aqlo', f, top + span / 2, t({ size: Math.round(sizeMM / 0.3528), wt: 500, lh: 1 })), rot: -90 },
      T('Product name', NM2[k], f, H - 36, t({ font: 'Inter', size: small ? 11 : 12, wt: 500, tr: small ? 20 : 40 })),
      ...pill('Tag', TAG[k] + '  ·  pct', f, H - 27, ink, small ? 6.5 : 7),
      T('Size', sz, f, H - 16, t({ font: 'Inter', size: 7, wt: 500, tr: 100 })),
      T('Small brand line', 'aqlo  ·  pocket lab', f, H - 8.5, t({ font: 'Inter', size: 6, wt: 500, tr: 160 })),
      // back
      T('How to use title', 'how to use', b, 13, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
      T('How to use', BHOW[k], b, 21, t({ font: 'Inter', size: 7, wt: 400, lh: 1.45 })),
      T('PCT title', "what's pct?", b, H * 0.3, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
      T('PCT line', PCT_LINE, b, H * 0.3 + 9.5, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.45 })),
      T('Ingredients title', 'ingredients', b, H * 0.54, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
      T('Ingredients', '[full ingredient list\nfrom the manufacturer]', b, H * 0.54 + 7.5, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.45 })),
      aquilaLayer(b, H - 30, 6, 'solid', ink, 'ink'),
      T('By Aquila', 'by Aquila Bioscience', b, H - 22, t({ font: 'Inter', size: 7, wt: 500, tr: 60 })),
      T('Company', '[company address]  ·  made in [country]', b, H - 15, t({ font: 'Inter', size: 6, wt: 400 })),
    ]
  }
  // wipes back: add the PCT line under how-to
  const w = d.products.wipes, WW = w.dims.W!, DD = w.dims.H!, by = DD + w.dims.T!
  w.layers = w.layers.filter(l => !['Ingredients title', 'Ingredients'].includes(l.name))
  w.layers.push(
    T('PCT title', "what's pct?", WW * 0.3, by + DD * 0.52, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
    T('PCT line', PCT_LINE, WW * 0.3, by + DD * 0.66, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.45 })),
    T('Ingredients title', 'ingredients', WW * 0.72, by + DD * 0.66, t({ font: 'Inter', size: 7, wt: 600, tr: 120 })),
    T('Ingredients', '[full ingredient list\nfrom the manufacturer]', WW * 0.72, by + DD * 0.78, t({ font: 'Inter', size: 6.5, wt: 400, lh: 1.45 })),
  )
  return d
}
const giantIvory = () => giantLook('Giant logo · Green + ivory ink', '#1F3626', '#1F3626', '#EAE4D9', 'matte', 'black')
const giantGreen = () => giantLook('Giant logo · Ivory + green ink', '#ECE7DE', '#EAE4D9', '#1F3626', 'matte', 'silver')

/* ---------------- Premium (4 Dec night): "still doesn't look premium" ----------------
   Giant logo look, stripped: front = giant "aqlo" + ONE name line. Size moves to the back.
   Brushed-silver stock caps for contrast (Celblos stocks silver caps). Still one ink per item. */
function premiumLook(name: string, body: string, ink: string): Doc {
  const d = giantLook(name, body, body, ink, 'soft', 'silver')
  d.name = name
  const t = (o: Partial<TextL>) => ({ col: ink, ...o })
  for (const k of ITEMS) {
    const p = d.products[k]
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!
      p.layers = p.layers.filter(l => !['Product name', 'Tag', 'Tag (outline)', 'Count'].includes(l.name))
      p.layers.push(T('Product name', 'facial wipes', W / 2, D * 0.72, t({ font: 'Inter', size: 11, wt: 400, tr: 220 })))
      p.layers.push(Img('Motif (sweep lines)', W / 2, D * 0.86, 22, 5, motif('wipes', ink, 22, 5), 'ink'))
      continue
    }
    p.colors = { ...p.colors, cap: '#c9ccd0' }; p.capFin = 'metal'; p.metal = 'silver'
    const { W, H } = artSize(p), f = W / 4, b = (3 * W) / 4
    p.layers = p.layers.filter(l => !['Product name', 'Tag', 'Tag (outline)', 'Size', 'Small brand line'].includes(l.name))
    p.layers.push(
      Img('Motif', f, H - 37, 30, 15, motif(k, ink, 30, 15), 'ink'),
      T('Product name', NM2[k].slice(4), f, H - 22, t({ font: 'Inter', size: 10, wt: 400, tr: 220 })),
      T('Number', NM2[k].slice(0, 2), f, H - 12, t({ font: 'Inter', size: 6.5, wt: 500, tr: 200 })),
      T('Back size', BNAME[k][3] + '  ·  ' + TAG[k], b, H - 8, t({ font: 'Inter', size: 6, wt: 500, tr: 60 })),
    )
  }
  return d
}
/** Small one-ink line motif per product so wash/mist/cream/wipes tell apart at a glance. Sizes in mm, stroke 0.35 mm. */
function motif(k: string, ink: string, wmm: number, hmm: number): string {
  const sw = 0.35, cx = wmm / 2, cy = hmm / 2, el: string[] = []
  if (k === 'wash') for (const r of [1.6, 3.4, 5.4, 7.6]) el.push(`<ellipse cx="${cx}" cy="${cy}" rx="${(r * 1.6).toFixed(2)}" ry="${(r * 0.55).toFixed(2)}"/>`)
  if (k === 'mist') {
    for (let row = 1; row <= 6; row++) {
      const y = hmm - 1 - row * (hmm - 2) / 6.2, n = row + 1, spread = row * 2.2
      for (let i = 0; i < n; i++) { const x = cx - spread / 2 + (n === 1 ? spread / 2 : (i * spread) / (n - 1)); el.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="0.4" fill="${ink}" stroke="none"/>`) }
    }
  }
  if (k === 'gel') for (const r of [2.2, 4.2, 6.2]) el.push(`<path d="M${(cx - r * 1.5).toFixed(2)},${(hmm - 1).toFixed(2)} A${(r * 1.5).toFixed(2)},${(r * 1.5).toFixed(2)} 0 0 1 ${(cx + r * 1.5).toFixed(2)},${(hmm - 1).toFixed(2)}"/>`)
  if (k === 'wipes') [0, 1, 2, 3].forEach(i => { const len = wmm * (0.9 - i * 0.18), y = 1 + i * (hmm - 2) / 3; el.push(`<line x1="${((wmm - len) / 2).toFixed(2)}" y1="${y.toFixed(2)}" x2="${((wmm + len) / 2).toFixed(2)}" y2="${y.toFixed(2)}"/>`) })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wmm} ${hmm}" width="${wmm * 24}" height="${hmm * 24}"><g fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round">${el.join('')}</g></svg>`
}
const premiumA = () => premiumLook('Premium · Green + ivory', '#1F3626', '#EAE4D9')
const premiumB = () => premiumLook('Premium · Ivory + green', '#ECE7DE', '#1F3626')

/* ---------------- Signature (5 Dec, grill-me answers) ----------------
   Chanel / rhode feel: green body, brushed silver caps, giant vertical ivory "aqlo",
   big italic serif product name running beside it (frame removed 5 Dec: she disliked it). One ink, no drawings. */
const SIGNAME: Record<string, string> = { wipes: 'facial wipes', wash: 'face wash', mist: 'face mist', gel: 'shower gel' }
function signatureLook(): Doc {
  const ink = '#EAE4D9', body = '#1F3626'
  const d = premiumLook('Signature · Green', body, ink)
  d.name = 'Signature · Green'
  const t = (o: Partial<TextL>) => ({ col: ink, ...o })
  const frame = (cx: number, cy: number, w: number, h: number): Layer[] => [
    Box('Frame outer', cx, cy, w, h, ink, 0.35, 1.2),
    Box('Frame inner', cx, cy, w - 2.4, h - 2.4, ink, 0.35, 0.6),
  ]
  for (const k of ITEMS) {
    const p = d.products[k]
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!
      p.layers = p.layers.filter(l => !['Product name', 'Motif (sweep lines)'].includes(l.name))
      p.layers.push(
        T('Product name (italic)', SIGNAME.wipes, W / 2, D * 0.72, t({ size: 22, wt: 500, it: true })),
        T('Number', '01  ·  pocket lab', W / 2, D * 0.86, t({ font: 'Inter', size: 6.5, wt: 500, tr: 200 })),
      )
      continue
    }
    const { W, H } = artSize(p), f = W / 4, fw = W / 2
    const keep = p.layers.filter(l => l.x > W / 2)            // back panel stays as is
    const top = 9, bottom = H - 30, span = bottom - top
    const sizeMM = Math.min(span / 1.68, fw * 0.66)
    const nameSize = k === 'gel' ? 17 : 19
    p.layers = [
      ...keep,
      { ...T('Giant aqlo', 'aqlo', f, top + span / 2, t({ size: Math.round(sizeMM / 0.3528), wt: 500, lh: 1 })), rot: -90 },
      T('Product name (italic)', SIGNAME[k], f, H - 19, t({ size: nameSize, wt: 500, it: true, lh: 1 })),
      T('Number', NM2[k].slice(0, 2), f, H - 9, t({ font: 'Inter', size: 6.5, wt: 500, tr: 200 })),
    ]
  }
  return d
}

/* ---------------- 6 options (7 Dec): green, silver caps, one ivory ink, SYMBOLS, smaller words, no borders ----------------
   Symbols use the Aquila four-petal mark (already on the board's pouch) so nothing reveals tech. Back panel unchanged. */
type FrontCtx = { k: string; W: number; H: number; f: number; fw: number; ink: string; n: number }
interface Colourway { body: string; ink: string; inkFin?: Fin; bottleFin?: Product['bodyFin']; cap?: string }
function optionLook(name: string, front: (c: FrontCtx) => Layer[], wipeSym: (c: { W: number; D: number; ink: string; n: number }) => Layer[], cw: Colourway = { body: '#1F3626', ink: '#EAE4D9' }): Doc {
  const { ink, body } = cw
  const d = giantLook(name, body, body, ink, 'soft', 'silver')
  d.name = name
  const t = (o: Partial<TextL>) => ({ col: ink, ...o })
  ITEMS.forEach((k, i) => {
    const p = d.products[k], n = i + 1
    if (k === 'wipes') {
      const W = p.dims.W!, D = p.dims.H!, lid = lidRect(p)
      p.layers = p.layers.filter(l => l.y > D)
      p.layers.unshift(
        T('aqlo logo (lid)', 'aqlo', lid.x, lid.y - 1, t({ size: 60, wt: 500 })),
        ...wipeSym({ W, D, ink, n }),
        T('Product name', 'facial wipes', W / 2, D * 0.86, t({ font: 'Inter', size: 7.5, wt: 400, tr: 260 })),
      )
      return
    }
    if (cw.cap) { p.colors = { ...p.colors, cap: cw.cap }; p.capFin = 'satin' } else { p.colors = { ...p.colors, cap: '#c9ccd0' }; p.capFin = 'metal'; p.metal = 'silver' }
    if (cw.bottleFin) p.bodyFin = cw.bottleFin
    const { W, H } = artSize(p)
    p.layers = [...p.layers.filter(l => l.x > W / 2), ...front({ k, W, H, f: W / 4, fw: W / 2, ink, n })]
  })
  if (cw.inkFin) for (const k of ITEMS) for (const l of d.products[k].layers) if (l.fin === 'ink') l.fin = cw.inkFin
  return d
}
const it = (ink: string) => (o: Partial<TextL>) => ({ col: ink, ...o })
const nameLines = (c: FrontCtx, y: number): Layer[] => [
  T('Product name', SIGNAME[c.k], c.f, y, it(c.ink)({ font: 'Inter', size: 7.5, wt: 400, tr: 260 })),
  T('Number', NM2[c.k].slice(0, 2), c.f, y + 7, it(c.ink)({ font: 'Inter', size: 6, wt: 500, tr: 200 })),
]
const petalRow = (cx: number, y: number, count: number, sz: number, gap: number, ink: string, style: 'solid' | 'line' = 'solid'): Layer[] =>
  Array.from({ length: count }, (_, i) => aquilaLayer(cx + (i - (count - 1) / 2) * (sz + gap), y, sz, style, ink, 'ink'))

// 1 Monogram: the petal mark as the hero, like a fashion monogram; small serif logo under it
const opt1 = () => optionLook('Option 1 · Monogram', c => [
  aquilaLayer(c.f, c.H * 0.33, Math.min(18, c.fw * 0.32), 'solid', c.ink, 'ink'),
  T('aqlo', 'aqlo', c.f, c.H * 0.33 + 17, it(c.ink)({ size: 26, wt: 500 })),
  ...nameLines(c, c.H - 22),
], w => [aquilaLayer(w.W / 2, w.D * 0.68, 9, 'solid', w.ink, 'ink')])

// 2 Petal count: number of petals = product number (1 wipes, 2 wash, 3 mist, 4 cream). Tells them apart with no words.
const opt2 = () => optionLook('Option 2 · Petal count', c => [
  T('aqlo', 'aqlo', c.f, 26, it(c.ink)({ size: 34, wt: 500 })),
  ...petalRow(c.f, c.H * 0.55, c.n, 6.5, 2.2, c.ink),
  ...nameLines(c, c.H - 22),
], w => petalRow(w.W / 2, w.D * 0.7, 1, 7, 2, w.ink))

// 3 Big line emblem: one large fine-line petal flower (Luvum-style big graphic), small words
const opt3 = () => optionLook('Option 3 · Line flower', c => [
  T('aqlo', 'aqlo', c.f, 20, it(c.ink)({ size: 26, wt: 500 })),
  aquilaLayer(c.f, c.H * 0.5, Math.min(c.fw * 0.78, c.H * 0.42), 'line', c.ink, 'ink'),
  ...nameLines(c, c.H - 20),
], w => [aquilaLayer(w.W / 2, w.D * 0.67, 13, 'line', w.ink, 'ink')])

// 4 Pattern band: a band of tiny petals near the base, like a monogram print; logo at top
const opt4 = () => optionLook('Option 4 · Petal band', c => [
  T('aqlo', 'aqlo', c.f, 26, it(c.ink)({ size: 34, wt: 500 })),
  ...petalRow(c.f, c.H - 40, 7, 3.4, 3, c.ink),
  ...petalRow(c.f + 3.2, c.H - 35, 6, 3.4, 3, c.ink),
  ...nameLines(c, c.H - 22),
], w => [...petalRow(w.W / 2, w.D * 0.66, 9, 3.2, 3, w.ink), ...petalRow(w.W / 2 + 3.1, w.D * 0.72, 8, 3.2, 3, w.ink)])

// 5 Ring seal: a thin circle holding the product number, like an apothecary seal
const opt5 = () => optionLook('Option 5 · Seal', c => {
  const r = Math.min(17, c.fw * 0.34)
  return [
    T('aqlo', 'aqlo', c.f, 26, it(c.ink)({ size: 34, wt: 500 })),
    Box('Seal ring', c.f, c.H * 0.53, r, r, c.ink, 0.35, r / 2),
    T('Seal number', NM2[c.k].slice(0, 2), c.f, c.H * 0.53, it(c.ink)({ size: 15, wt: 500, it: true })),
    T('Product name', SIGNAME[c.k], c.f, c.H - 20, it(c.ink)({ font: 'Inter', size: 7.5, wt: 400, tr: 260 })),
  ]
}, w => [Box('Seal ring', w.W / 2, w.D * 0.68, 12, 12, w.ink, 0.35, 6), T('Seal number', '01', w.W / 2, w.D * 0.68, { col: w.ink, size: 11, wt: 500, it: true })])

// 6 Tall logo + petal: the vertical logo you liked, ~30% smaller, with a small petal mark and small name
const tallFront = (c: FrontCtx): Layer[] => {
  const top = 12, span = c.H - 52, sz = Math.min(span / 1.68, c.fw * 0.5) * 0.85
  return [
    { ...T('aqlo', 'aqlo', c.f, top + span / 2, it(c.ink)({ size: Math.round(sz / 0.3528), wt: 500, lh: 1 })), rot: -90 },
    aquilaLayer(c.f, c.H - 32, 5.5, 'solid', c.ink, 'ink'),
    ...nameLines(c, c.H - 22),
  ]
}
const tallWipe = (w: { W: number; D: number; ink: string }) => [aquilaLayer(w.W / 2, w.D * 0.7, 6, 'solid', w.ink, 'ink')]
const opt6 = () => optionLook('Option 6 · Tall logo', tallFront, tallWipe)

// 7 Dec: her pick E (Tall logo) in 6 colourways, bottles a little see-through (tinted), caps the same colour as the bottle but solid, one ink
const TALL_COLOURS: { id: string; label: string; blurb: string; cw: Colourway }[] = [
  { id: 'e1', label: 'E1 · Forest tint', blurb: 'Tinted forest green, a little see-through. Ivory ink.', cw: { body: '#2E5A3C', ink: '#EAE4D9', bottleFin: 'tinted', cap: '#234A31' } },
  { id: 'e2', label: 'E2 · Deep bottle green', blurb: 'The darkest green, only just see-through. Ivory ink.', cw: { body: '#1F3626', ink: '#EAE4D9', bottleFin: 'tinted', cap: '#1A2E21' } },
  { id: 'e3', label: 'E3 · Sage tint', blurb: 'Soft sage, see-through. Forest green ink.', cw: { body: '#9DB29A', ink: '#1F3626', bottleFin: 'tinted', cap: '#8FA58C' } },
  { id: 'e4', label: 'E4 · Frosted clear', blurb: 'Milky frosted clear. Forest green ink.', cw: { body: '#EDE8DF', ink: '#1F3626', bottleFin: 'tinted', cap: '#E6E0D4' } },
  { id: 'e5', label: 'E5 · Smoke green', blurb: 'Smoky grey-green tint. Ivory ink.', cw: { body: '#5E6B62', ink: '#EAE4D9', bottleFin: 'tinted', cap: '#4F5A53' } },
  { id: 'e6', label: 'E6 · Forest + gold', blurb: 'Tinted forest green with metallic gold ink.', cw: { body: '#2E5A3C', ink: MGOLD, inkFin: 'mgold', bottleFin: 'tinted', cap: '#234A31' } },
  { id: 'e7', label: 'E7 · Racing green', blurb: 'Deep racing green (Aston Martin style), a touch of blue, a little see-through. Ivory ink.', cw: { body: '#00503C', ink: '#EAE4D9', bottleFin: 'tinted', cap: '#003D2E' } },
]

export const LOOKS: Look[] = [
  ...TALL_COLOURS.map(o => ({ id: o.id, label: o.label, blurb: o.blurb, make: () => optionLook(o.label, tallFront, tallWipe, o.cw) })),
  { id: 'opt1', label: 'Option 1 · Monogram', blurb: 'The petal mark as the hero, small serif logo under it. Green, silver caps, one ink.', make: opt1 },
  { id: 'opt2', label: 'Option 2 · Petal count', blurb: 'Number of petals = product number. Tells them apart without words. Green, silver caps, one ink.', make: opt2 },
  { id: 'opt4', label: 'Option 4 · Petal band', blurb: 'A band of tiny petals near the base, like a monogram print. Green, silver caps, one ink.', make: opt4 },
  { id: 'opt5', label: 'Option 5 · Seal', blurb: 'A thin ring holding the product number, like an apothecary seal. Green, silver caps, one ink.', make: opt5 },
  { id: 'opt6', label: 'Option 6 · Tall logo', blurb: 'The vertical logo, smaller, with a small petal and small name. Green, silver caps, one ink.', make: opt6 },
  { id: 'signature', label: 'Signature · Green', blurb: 'Green bottles, brushed silver caps, giant ivory "aqlo" with the product name in big italic beside it. One ink, no drawings.', make: signatureLook },
  { id: 'premA', label: 'Premium · Green + ivory', blurb: 'Giant ivory "aqlo", one name line, brushed silver caps. Everything else on the back. One ink.', make: premiumA },
  { id: 'premB', label: 'Premium · Ivory + green', blurb: 'Giant green "aqlo", one name line, brushed silver caps. Everything else on the back. One ink.', make: premiumB },
  { id: 'giantA', label: 'Giant logo · Green + ivory', blurb: 'Matte green bottles, giant ivory "aqlo" up the front, rounded tag, plain-words PCT line on the back. One ink.', make: giantIvory },
  { id: 'giantB', label: 'Giant logo · Ivory + green', blurb: 'Matte ivory bottles, giant green "aqlo" up the front, rounded tag, plain-words PCT line on the back. One ink.', make: giantGreen },
  { id: 'hidden', label: 'Hidden logo · Forest', blurb: 'Your pick. A giant "aqlo" in clear spot gloss runs up each matte green bottle. Tone on tone: it only shows when light hits it. Small ivory names. Gloss is clear varnish: one extra screen, no extra colour.', make: hiddenLook },
  { id: 'briefA', label: 'Brief A · Green & ivory', blurb: 'Your 3 Dec brief. Matte green bottles and caps, one ivory ink, bigger type. 01 wipes, 02 wash 100 ml, 03 mist 100 ml, 04 cream (50 ml tube).', make: briefGreen },
  { id: 'briefB', label: 'Brief B · Ivory & green', blurb: 'Same layout, matte ivory bottles and caps, one green ink. More clinical.', make: briefIvory },
  { id: 'qwhite', label: 'Quiet · Clinic White', blurb: 'Soft white bottles and caps. Tiny logo at the top, science-style name at the bottom, lots of space (Chanel + The Ordinary feel). Fits Celblos stock.', make: quietWhite },
  { id: 'qstone', label: 'Quiet · Stone', blurb: "Milky stone-beige bottles and caps, dark green print (rhode feel, and the board's Stone & Forest). Ask Celblos for this colour.", make: quietStone },
  { id: 'qsage', label: 'Quiet · Sage', blurb: 'Soft sage green bottles and caps, white print (rhode feel). Ask Celblos for this colour.', make: quietSage },
  { id: 'atelier', label: 'Atelier · Ivory (first try)', blurb: 'The first version: ivory bottles, silver caps, each item printed in its own green.', make: atelier },
]
/** Older looks (2 Dec, first round), kept so old links still open. */
export const OLD_LOOKS: Look[] = [
  { id: 'forest', label: 'Atelier · Forest', blurb: 'Deep forest green bottles, cream print, gold caps. Look 1 turned inside out. Needs green stock bottles (ask Celblos).', make: atelierForest },
  { id: 'spectrum', label: 'Atelier · Spectrum', blurb: "Each bottle its own green, dark to light (the board's colours), cream print, gold caps. Needs green stock bottles.", make: atelierSpectrum },
  { id: 'forestgold', label: 'Atelier · Forest & Gold', blurb: 'Deep forest green bottles, metallic gold print, gold caps. The most luxe. Needs green stock bottles.', make: atelierGold },
  { id: 'silver', label: 'Atelier · Silver', blurb: 'Silver bottles and caps, deep green print. Fits the silver bottles Celblos already showed us.', make: atelierSilver },
  { id: 'noir', label: 'Forest Noir', blurb: '', make: noir },
  { id: 'specimen', label: 'Specimen', blurb: '', make: specimen },
  { id: 'sugar', label: 'Sugar Line', blurb: '', make: sugarLine },
]
