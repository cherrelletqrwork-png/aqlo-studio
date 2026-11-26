import { useEffect, useRef, useCallback } from 'react'
import { artSize, panels, BLEED, type Product, type Layer, type TextL } from '@/lib/model'
import { drawArt, drawGuides, hit, measure } from '@/lib/art'

export type Tool = 'select' | 'text' | 'rect' | 'ellipse' | 'line'
export interface ZoomReq { kind: 'fit' | 'real' | 'in' | 'out'; n: number }

interface Props {
  p: Product; selId: string | null; setSel: (id: string | null) => void
  update: (fn: (p: Product) => void, merge?: string) => void
  tool: Tool; setTool: (t: Tool) => void; create: (t: Tool, x: number, y: number) => void
  zoom: ZoomReq; pxPerMm: number; guides: boolean; tick: number; onTextEdit: (id: string) => void
  onZoomLabel: (s: string) => void
}

type Drag =
  | { m: 'move'; id: string; sx: number; sy: number; lx: number; ly: number }
  | { m: 'scale'; id: string; start: Layer; v0: [number, number] }
  | { m: 'rotate'; id: string }
  | { m: 'pan'; px: number; py: number }

export function ArtEditor(props: Props) {
  const { p, selId, setSel, update, tool, setTool, create, zoom, pxPerMm, guides, tick, onTextEdit, onZoomLabel } = props
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null)
  const view = useRef({ s: 4, ox: 0, oy: 0, fit: true })
  const drag = useRef<Drag | null>(null), snaps = useRef<{ x?: number; y?: number }>({}), hover = useRef<string | null>(null)
  const raf = useRef(0), live = useRef(props); live.current = props

  const fit = useCallback(() => {
    const el = wrap.current; if (!el) return
    const { W, H } = artSize(live.current.p), cw = el.clientWidth, ch = el.clientHeight
    const s = Math.min((cw - 70) / (W + 2 * BLEED), (ch - 90) / (H + 2 * BLEED))
    view.current = { s: Math.max(0.5, s), ox: (cw - W * s) / 2, oy: (ch - H * s) / 2 + 4, fit: true }
  }, [])

  const draw = useCallback(() => {
    const c = cv.current, el = wrap.current; if (!c || !el) return
    const { p, selId, guides } = live.current
    const dpr = Math.min(2, window.devicePixelRatio || 1), cw = el.clientWidth, ch = el.clientHeight
    if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); c.style.width = cw + 'px'; c.style.height = ch + 'px' }
    if (view.current.fit) fit()
    const { s, ox, oy } = view.current, { W, H } = artSize(p)
    const g = c.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch)
    g.save(); g.shadowColor = 'rgba(20,32,25,.28)'; g.shadowBlur = 28; g.shadowOffsetY = 10; g.fillStyle = p.colors.body
    g.fillRect(ox - BLEED * s, oy - BLEED * s, (W + 2 * BLEED) * s, (H + 2 * BLEED) * s); g.restore()
    g.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy)
    g.save(); g.beginPath(); g.rect(-BLEED, -BLEED, W + 2 * BLEED, H + 2 * BLEED); g.clip(); drawArt(g, p, 'color', s * dpr); g.restore()
    if (guides) {
      g.fillStyle = 'rgba(244,240,232,.55)'; g.fillRect(-BLEED, -BLEED, W + 2 * BLEED, BLEED); g.fillRect(-BLEED, H, W + 2 * BLEED, BLEED); g.fillRect(-BLEED, 0, BLEED, H); g.fillRect(W, 0, BLEED, H)
      drawGuides(g, p, s, false)
    }
    const px = 1 / s
    const box = (l: Layer, col: string, handles: boolean) => {
      const { w, h } = measure(l)
      g.save(); g.translate(l.x, l.y); g.rotate((l.rot * Math.PI) / 180)
      g.lineWidth = 1.5 * px; g.strokeStyle = col; g.strokeRect(-w / 2, -h / 2, w, h)
      if (handles && !l.lock) {
        g.fillStyle = '#ffffff'
        for (const [hx, hy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.fillRect((hx * w) / 2 - 4.5 * px, (hy * h) / 2 - 4.5 * px, 9 * px, 9 * px); g.strokeRect((hx * w) / 2 - 4.5 * px, (hy * h) / 2 - 4.5 * px, 9 * px, 9 * px) }
        g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(0, -h / 2 - 20 * px); g.stroke()
        g.beginPath(); g.arc(0, -h / 2 - 24 * px, 5 * px, 0, Math.PI * 2); g.fill(); g.stroke()
      }
      g.restore()
    }
    const hl = p.layers.find(l => l.id === hover.current); if (hl && hl.id !== selId) box(hl, 'rgba(201,157,74,.9)', false)
    const sl = p.layers.find(l => l.id === selId); if (sl) box(sl, '#c99d4a', true)
    g.strokeStyle = '#e0457b'; g.lineWidth = px; g.setLineDash([3 * px, 3 * px])
    if (snaps.current.x !== undefined) { g.beginPath(); g.moveTo(snaps.current.x, -BLEED - 10); g.lineTo(snaps.current.x, H + BLEED + 10); g.stroke() }
    if (snaps.current.y !== undefined) { g.beginPath(); g.moveTo(-BLEED - 10, snaps.current.y); g.lineTo(W + BLEED + 10, snaps.current.y); g.stroke() }
    g.setLineDash([])
    const real = s / live.current.pxPerMm
    onZoomLabel(`${Math.round(real * 100)}% of real size`)
  }, [fit, onZoomLabel])

  const schedule = useCallback(() => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(draw) }, [draw])
  useEffect(schedule, [p, selId, guides, tick, schedule])
  useEffect(() => { const ro = new ResizeObserver(schedule); if (wrap.current) ro.observe(wrap.current); return () => ro.disconnect() }, [schedule])
  useEffect(() => { view.current.fit = true; schedule() }, [p.key, p.preset, schedule])
  useEffect(() => {
    if (!zoom.n) return
    const v = view.current, el = wrap.current!; const cx = el.clientWidth / 2, cy = el.clientHeight / 2
    if (zoom.kind === 'fit') { v.fit = true } else {
      const ns = zoom.kind === 'real' ? pxPerMm : zoom.kind === 'in' ? v.s * 1.25 : v.s / 1.25
      const mx = (cx - v.ox) / v.s, my = (cy - v.oy) / v.s
      v.s = ns; v.ox = cx - mx * ns; v.oy = cy - my * ns; v.fit = false
    }
    schedule()
  }, [zoom, pxPerMm, schedule])

  const toMM = (e: { clientX: number; clientY: number }) => {
    const r = cv.current!.getBoundingClientRect(), v = view.current
    return [(e.clientX - r.left - v.ox) / v.s, (e.clientY - r.top - v.oy) / v.s] as const
  }
  const topHit = (x: number, y: number) => {
    const ls = live.current.p.layers
    for (let i = ls.length - 1; i >= 0; i--) { const l = ls[i]; if (!l.hid && !l.lock && hit(l, x, y, 1.2 / view.current.s * 4)) return l }
    return null
  }
  const handleAt = (l: Layer, x: number, y: number): 'scale' | 'rotate' | null => {
    if (l.lock) return null
    const { w, h } = measure(l), a = (-l.rot * Math.PI) / 180, dx = x - l.x, dy = y - l.y
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a), t = 9 / view.current.s
    if (Math.hypot(lx, ly - (-h / 2 - 24 / view.current.s)) < t) return 'rotate'
    for (const [hx, hy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (Math.abs(lx - (hx * w) / 2) < t && Math.abs(ly - (hy * h) / 2) < t) return 'scale'
    return null
  }

  const down = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId)
    const [x, y] = toMM(e), { p, selId, tool } = live.current
    if (tool !== 'select') { create(tool, x, y); setTool('select'); return }
    const sel = p.layers.find(l => l.id === selId)
    if (sel) {
      const h = handleAt(sel, x, y)
      if (h === 'rotate') { drag.current = { m: 'rotate', id: sel.id }; return }
      if (h === 'scale') { const a = (-sel.rot * Math.PI) / 180, dx = x - sel.x, dy = y - sel.y; drag.current = { m: 'scale', id: sel.id, start: { ...sel }, v0: [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)] }; return }
    }
    const l = topHit(x, y)
    if (l) { setSel(l.id); drag.current = { m: 'move', id: l.id, sx: x, sy: y, lx: l.x, ly: l.y }; return }
    setSel(null); drag.current = { m: 'pan', px: e.clientX, py: e.clientY }
  }
  const move = (e: React.PointerEvent) => {
    const [x, y] = toMM(e), d = drag.current, { p } = live.current
    if (!d) {
      const l = topHit(x, y); const sel = p.layers.find(q => q.id === live.current.selId)
      const h = sel ? handleAt(sel, x, y) : null
      cv.current!.style.cursor = live.current.tool !== 'select' ? 'crosshair' : h === 'rotate' ? 'grab' : h === 'scale' ? 'nwse-resize' : l ? 'move' : 'default'
      if ((l?.id || null) !== hover.current) { hover.current = l?.id || null; schedule() }
      return
    }
    if (d.m === 'pan') { const v = view.current; v.ox += e.clientX - d.px; v.oy += e.clientY - d.py; v.fit = false; d.px = e.clientX; d.py = e.clientY; schedule(); return }
    if (d.m === 'move') {
      const { W, H } = artSize(p), t = 5 / view.current.s
      let nx = d.lx + x - d.sx, ny = d.ly + y - d.sy; const sn: { x?: number; y?: number } = {}
      const xs = p.kind === 'tube' || p.kind === 'mist' ? [W / 4, (3 * W) / 4, W / 2] : p.kind === 'wipes' || p.kind === 'pouch' ? panels(p).map(q => q.x + q.w / 2) : [W / 2]
      if (!e.altKey) { for (const c of xs) if (Math.abs(nx - c) < t) { nx = c; sn.x = c } for (const c of (p.kind === 'wipes' ? [...new Set(panels(p).map(q => q.y + q.h / 2))] : [H / 2])) if (Math.abs(ny - c) < t) { ny = c; sn.y = c } }
      snaps.current = sn
      update(q => { const l = q.layers.find(l => l.id === d.id)!; l.x = nx; l.y = ny }, 'move' + d.id)
      return
    }
    const l = p.layers.find(q => q.id === d.id)!
    if (d.m === 'rotate') {
      let ang = (Math.atan2(y - l.y, x - l.x) * 180) / Math.PI + 90
      if (e.shiftKey) ang = Math.round(ang / 15) * 15; else for (const c of [0, 90, 180, -90, 270]) if (Math.abs(ang - c) < 3) ang = c
      ang = ((ang + 540) % 360) - 180
      update(q => { q.layers.find(z => z.id === d.id)!.rot = Math.round(ang * 10) / 10 }, 'rot' + d.id)
      return
    }
    if (d.m === 'scale') {
      const s0 = d.start, a = (-s0.rot * Math.PI) / 180, dx = x - s0.x, dy = y - s0.y
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a)
      const r = Math.max(0.05, Math.hypot(lx, ly) / Math.max(0.01, Math.hypot(...d.v0)))
      const rx = Math.max(0.05, Math.abs(lx) / Math.max(0.01, Math.abs(d.v0[0]))), ry = Math.max(0.05, Math.abs(ly) / Math.max(0.01, Math.abs(d.v0[1])))
      update(q => {
        const L = q.layers.find(z => z.id === d.id)! as any
        if (s0.type === 'text') L.size = Math.max(2, Math.round((s0 as TextL).size * r * 10) / 10)
        else if (s0.type === 'line') L.w = Math.max(1, (s0 as any).w * rx)
        else if (s0.type === 'image' || e.shiftKey) { L.w = Math.max(1, (s0 as any).w * r); L.h = Math.max(1, (s0 as any).h * r) }
        else { L.w = Math.max(1, (s0 as any).w * rx); L.h = Math.max(1, (s0 as any).h * ry) }
      }, 'scale' + d.id)
    }
  }
  const up = () => { drag.current = null; if (snaps.current.x !== undefined || snaps.current.y !== undefined) { snaps.current = {}; schedule() } }
  const wheel = (e: React.WheelEvent) => {
    const v = view.current, r = cv.current!.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top
    const ns = Math.min(80, Math.max(0.4, v.s * Math.exp(-e.deltaY * 0.0015))), mx = (cx - v.ox) / v.s, my = (cy - v.oy) / v.s
    v.s = ns; v.ox = cx - mx * ns; v.oy = cy - my * ns; v.fit = false; schedule()
  }
  const dbl = (e: React.MouseEvent) => { const [x, y] = toMM(e); const l = topHit(x, y); if (l && l.type === 'text') onTextEdit(l.id) }

  return (
    <div ref={wrap} className="absolute inset-0 overflow-hidden pasteboard" onWheel={wheel}>
      <canvas ref={cv} className="block touch-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={dbl}
        aria-label={`Artwork editor for ${p.name}. Click a layer to select it; drag to move.`} role="img" />
      <div className="pointer-events-none absolute left-3 top-3 text-[13px] font-medium text-[#3d4c42] bg-[#fffdf8]/85 rounded-full px-3 py-1">
        {tool === 'select' ? 'Drag to move · corners to resize · top dot to rotate' : 'Click on the artwork to place it'}
      </div>
    </div>
  )
}
