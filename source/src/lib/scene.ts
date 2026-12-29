// three.js product studio: physically sized models (1 unit = 1 cm) textured live from the 2D artwork.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { artSize, tubeCapH, TUBE_SHOULDER, CRIMP, BODY_FIN, METALS, WIPE_SEAL, type Product, type Doc } from './model'
import { textures, lidRect, lidTextures } from './art'

export const SCENES: Record<string, { label: string; bg: string; floor: string; env: number; key: number }> = {
  studio: { label: 'Studio', bg: '#ebe4d8', floor: '#e4dccd', env: 0.95, key: 2.2 },
  stone: { label: 'Bathroom stone', bg: '#d8d5cf', floor: '#c9c4bb', env: 1, key: 2 },
  tray: { label: 'Plane tray table', bg: '#aeb8bf', floor: '#8f999f', env: 0.9, key: 2.4 },
  lounge: { label: 'Night lounge', bg: '#1c211e', floor: '#2b312d', env: 0.55, key: 3 },
  sage: { label: 'Sage', bg: '#c6d1c1', floor: '#b6c3b0', env: 1, key: 2 },
}

const lin = (c: string) => new THREE.Color(c)
export let EXPOSURE = 0.68
function canvasTex(c: HTMLCanvasElement, srgb: boolean) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
/** Very fine moulded-plastic grain, so matte and satin surfaces don't look computer-perfect. */
let grain: THREE.Texture | null = null
function grainTex() {
  if (grain) return grain
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n
  const g = c.getContext('2d')!, im = g.createImageData(n, n), h = new Float32Array(n * n)
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < n * n; i++) h[i] = rnd()
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = h[y * n + ((x + 1) % n)] - h[y * n + x], dy = h[((y + 1) % n) * n + x] - h[y * n + x], o = (y * n + x) * 4
    im.data[o] = 128 + dx * 60; im.data[o + 1] = 128 + dy * 60; im.data[o + 2] = 255; im.data[o + 3] = 255
  }
  g.putImageData(im, 0, 0)
  grain = new THREE.CanvasTexture(c); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(10, 10); return grain
}
function plastic(col: string, fin: keyof typeof BODY_FIN, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  const f = BODY_FIN[fin], rough = f.r > 0.25 && !f.tr
  return new THREE.MeshPhysicalMaterial({ color: lin(col), roughness: f.r, metalness: f.m || 0, clearcoat: f.cc, clearcoatRoughness: 0.2, sheen: f.sheen || 0, sheenColor: lin('#ffffff'), transmission: f.tr || 0, thickness: f.tr ? 0.25 : 0, ...(rough ? { normalMap: grainTex(), normalScale: new THREE.Vector2(0.12, 0.12) } : {}), ...extra })
}

/** Soft contact shadow: the dark, blurry patch where an object touches the table. */
let blobT: THREE.Texture | null = null
function contactShadow(w: number, d: number, round = false) {
  if (!blobT) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); blobT = new THREE.CanvasTexture(c)
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: 0.38, depthWrite: false, color: 0x1a140c }))
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.scale.set(w * (round ? 1.45 : 1.25), d * (round ? 1.45 : 1.35), 1); m.renderOrder = -1
  m.userData.contact = true; return m
}
const metal = (p: Product, r = 0.24) => new THREE.MeshPhysicalMaterial({ color: lin(METALS[p.metal].col), metalness: 1, roughness: r })

function noiseNormal(kind: string) {
  const n = 256, H = new Float32Array(n * n), rnd = ((s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647)(11)
  const waves = Array.from({ length: 14 }, () => [rnd() * 40 + 4, rnd() * 40 + 4, rnd() * 6.28, rnd()])
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0
    if (kind === 'canvas') v = 0.5 + 0.35 * Math.sin((x / n) * Math.PI * 2 * 48) * Math.sin((y / n) * Math.PI * 2 * 48) + 0.15 * Math.sin(((x + y) / n) * Math.PI * 2 * 96)
    else if (kind === 'nylon') v = 0.5 + 0.4 * Math.sin(((x + y) / n) * Math.PI * 2 * 64)
    else if (kind === 'velvet') v = rnd() * 0.15
    else v = waves.reduce((s, [a, b, p, m]) => s + m * Math.sin(((a * x + b * y) / n) * Math.PI * 2 + p), 0) * 0.08 + rnd() * 0.12
    H[y * n + x] = v
  }
  const c = document.createElement('canvas'); c.width = c.height = n
  const g = c.getContext('2d')!, im = g.createImageData(n, n), str = kind === 'velvet' ? 0.5 : 2.2
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = H[y * n + ((x + n - 1) % n)], r = H[y * n + ((x + 1) % n)], u = H[((y + n - 1) % n) * n + x], d = H[((y + 1) % n) * n + x]
    const nx = (l - r) * str, ny = (d - u) * str, L = Math.hypot(nx, ny, 1), o = (y * n + x) * 4
    im.data[o] = (nx / L * 0.5 + 0.5) * 255; im.data[o + 1] = (ny / L * 0.5 + 0.5) * 255; im.data[o + 2] = (1 / L * 0.5 + 0.5) * 255; im.data[o + 3] = 255
  }
  g.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t
}

function lathe(pts: number[][], mat: THREE.Material, seg = 72) {
  return new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), mat)
}
function puck(r: number, y0: number, y1: number, f: number) {
  const p: number[][] = [[0, y0]]
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; p.push([r - f + f * Math.cos(a), y0 + f + f * Math.sin(a)]) }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; p.push([r - f + f * Math.cos(a), y1 - f + f * Math.sin(a)]) }
  p.push([0, y1]); return p
}

interface Item { key: string; group: THREE.Group; size: THREE.Vector3; tex: { map: THREE.Texture; orm: THREE.Texture; bump: THREE.Texture; trans?: THREE.Texture; ink?: THREE.Texture }; tick: (dt: number, open: number) => void; sig: string; refresh?: (p: Product) => void }

// See-through bodies: printed ink is opaque, only bare plastic lets light through.
const tmCache = new Map<string, HTMLCanvasElement>()
function transMask(p: Product, src: HTMLCanvasElement) {
  let c = tmCache.get(p.key); if (!c) { c = document.createElement('canvas'); tmCache.set(p.key, c) }
  if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height }
  const im = src.getContext('2d')!.getImageData(0, 0, src.width, src.height), d = im.data
  const h = parseInt(p.colors.body.replace('#', '').slice(0, 6), 16), br = (h >> 16) & 255, bg = (h >> 8) & 255, bb = h & 255
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bg) + Math.abs(d[i + 2] - bb)
    const v = dist < 45 ? 255 : Math.max(0, 255 - (dist - 45) * 5)
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255
  }
  c.getContext('2d')!.putImageData(im, 0, 0)
  // Inverse (ink = white) for labels that sit on a separate see-through body
  let k = tmCache.get(p.key + ':ink'); if (!k) { k = document.createElement('canvas'); tmCache.set(p.key + ':ink', k) }
  if (k.width !== src.width || k.height !== src.height) { k.width = src.width; k.height = src.height }
  for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 255 - d[i] }
  k.getContext('2d')!.putImageData(im, 0, 0); return c
}
function makeTex(p: Product) {
  const t = textures(p)
  return { map: canvasTex(t.color, true), orm: canvasTex(t.orm, false), bump: canvasTex(t.bump, false), ...(BODY_FIN[p.bodyFin].tr ? { trans: canvasTex(transMask(p, t.color), false), ink: canvasTex(tmCache.get(p.key + ':ink')!, false) } : {}) }
}
function artMat(p: Product, tex: Item['tex'], extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  const f = BODY_FIN[p.bodyFin]
  return new THREE.MeshPhysicalMaterial({ map: tex.map, roughnessMap: tex.orm, metalnessMap: tex.orm, roughness: 1, metalness: 1, bumpMap: tex.bump, bumpScale: 1.2, clearcoat: f.cc, clearcoatRoughness: 0.18, sheen: f.sheen || 0, transmission: f.tr || 0, thickness: f.tr ? 0.3 : 0, ...(f.tr && tex.trans ? { transmissionMap: tex.trans } : {}), ...extra })
}

function buildTube(p: Product): Item {
  const tex = makeTex(p), d = p.dims, R = d.D! / 20, capH = tubeCapH(d) / 10, sh = TUBE_SHOULDER / 10, Lb = artSize(p).H / 10
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body)
  const U = 96, V = 64, pos: number[] = [], uv: number[] = [], idx: number[] = [], Wh = (Math.PI * R / 2) * 0.96
  for (let j = 0; j <= V; j++) {
    const v = j / V, s = v < 0.3 ? 0 : Math.pow((v - 0.3) / 0.7, 1.45), a = R + (Wh - R) * s, b = Math.max(R * Math.pow(1 - s, 0.85), 0.03)
    for (let i = 0; i <= U; i++) { const u = i / U, f = 2 * Math.PI * (u - 0.25); pos.push(a * Math.sin(f), capH + sh + v * Lb, b * Math.cos(f)); uv.push(u, v) }
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals()
  body.add(new THREE.Mesh(geo, artMat(p, tex, { side: THREE.DoubleSide })))
  const tc = textures(p).color, px = tc.getContext('2d')!.getImageData(Math.round(tc.width / 4), 2, 1, 1).data
  const topCol = '#' + [px[0], px[1], px[2]].map(v => v.toString(16).padStart(2, '0')).join('')
  const crimp = new THREE.Mesh(new RoundedBoxGeometry(Wh * 2 + 0.02, CRIMP / 10, 0.12, 2, 0.04), plastic(topCol, p.bodyFin))
  crimp.position.y = capH + sh + Lb - CRIMP / 20; body.add(crimp)
  for (let k = 1; k < 6; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(Wh * 2, 0.012, 0.13), plastic(topCol, 'matte')); r.position.y = capH + sh + Lb - k * CRIMP / 60 - 0.06; body.add(r) }
  body.add(lathe([[0.55 * R, capH], [0.8 * R, capH + sh * 0.25], [0.96 * R, capH + sh * 0.7], [R, capH + sh + 0.01]], plastic(p.colors.body, p.bodyFin)))
  const cm = plastic(p.colors.cap, p.capFin), split = capH * 0.42
  body.add(lathe(puck(R * 0.98, split + 0.02, capH, 0.1), cm))
  const pivot = new THREE.Group(); pivot.position.set(0, split, -R * 0.96); body.add(pivot)
  const lid = lathe(puck(R * 0.98, 0, split, 0.16), cm); lid.position.set(0, -split, R * 0.96); pivot.add(lid)
  const hole = new THREE.Mesh(new THREE.CircleGeometry(R * 0.12, 20), new THREE.MeshStandardMaterial({ color: 0x101410, roughness: 0.9 })); hole.rotation.x = Math.PI / 2; hole.position.y = split - 0.005; body.add(hole)
  const nub = lathe([[0, split - 0.12], [R * 0.2, split - 0.12], [R * 0.22, split], [0, split]], cm, 32); body.add(nub)
  const thumb = new THREE.Mesh(new RoundedBoxGeometry(R * 0.7, 0.18, 0.22, 2, 0.06), cm); thumb.position.set(0, -split + 0.1, R * 1.95); pivot.add(thumb)
  let o = 0
  return {
    key: p.key, group: (root.add(contactShadow(R * 2.2, R * 2, true)), root), tex, sig: '', size: new THREE.Vector3(Wh * 2, capH + sh + Lb, R * 2),
    tick(dt, open) { o += (open - o) * Math.min(1, dt * 3); body.position.y = THREE.MathUtils.smoothstep(o, 0, 0.5) * 2.2; pivot.rotation.x = THREE.MathUtils.smoothstep(o, 0.4, 1) * 1.9 },
  }
}

function buildMist(p: Product): Item {
  const tex = makeTex(p), d = p.dims, R = d.D! / 20, Hb = d.H! / 10, lh = artSize(p).H / 10
  const root = new THREE.Group()
  const bodyM = plastic(p.colors.body, p.bodyFin, (BODY_FIN[p.bodyFin].tr || 0) > 0.9 ? { depthWrite: false } : {})
  const prof: number[][] = [[0, 0]]
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; prof.push([R - 0.3 + 0.3 * Math.cos(a), 0.3 + 0.3 * Math.sin(a)]) }
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; prof.push([0.56 * R + (R - 0.56 * R) * Math.cos(a), Hb + 0.95 * Math.sin(a)]) }
  prof.push([0.52 * R, Hb + 1.1])
  root.add(lathe(prof, bodyM, 96))
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, lh, 128, 1, true, -Math.PI / 2), artMat(p, tex, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(tex.ink ? { transmission: 0, transparent: true, alphaMap: tex.ink, depthWrite: false } : {}) }))
  lab.position.y = 0.3 + lh / 2; root.add(lab)
  const rc = Math.max(0.62 * R, 0.8)
  root.add(lathe([[rc * 0.8, Hb + 0.95], [rc, Hb + 0.98], [rc, Hb + 2.2], [rc * 0.93, Hb + 2.3], [rc * 0.45, Hb + 2.3]], p.capFin === 'metal' ? metal(p, 0.28) : plastic(p.colors.cap, p.capFin)))
  const press = new THREE.Group(); root.add(press)
  press.add(lathe(puck(rc * 0.6, Hb + 2.3, Hb + 3.4, 0.15), plastic('#f4f1ea', 'gloss'), 48))
  const nz = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshStandardMaterial({ color: 0x222222 })); nz.position.set(0, Hb + 2.95, rc * 0.6 + 0.005); press.add(nz)
  const clear = p.capFin === 'gloss' || p.capFin === 'frosted'
  const capM = clear
    ? new THREE.MeshPhysicalMaterial({ color: lin(p.colors.cap), roughness: p.capFin === 'frosted' ? 0.45 : 0.05, transmission: 1, thickness: 0.15, ior: 1.5, clearcoat: 1, side: THREE.DoubleSide })
    : plastic(p.colors.cap, p.capFin)
  const cap = new THREE.Group(); root.add(cap)
  const cp: number[][] = [[R * 0.985, Hb + 0.25], [R * 0.985, Hb + 3.6]]
  for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; cp.push([R * 0.985 - 0.25 + 0.25 * Math.cos(a), Hb + 3.6 + 0.25 * Math.sin(a)]) }
  cp.push([0, Hb + 3.85]); cap.add(lathe(cp, capM, 96))
  let o = 0
  return {
    key: p.key, group: (root.add(contactShadow(R * 2, R * 2, true)), root), tex, sig: '', size: new THREE.Vector3(R * 2, Hb + 3.9, R * 2),
    tick(dt, open) { o += (open - o) * Math.min(1, dt * 3); const up = THREE.MathUtils.smoothstep(o, 0, 0.4), side = THREE.MathUtils.smoothstep(o, 0.3, 0.7), down = THREE.MathUtils.smoothstep(o, 0.6, 1); cap.position.set(side * R * 2.7, up * 2.5 - down * (Hb + 0.25 + 2.5), 0) },
  }
}

function buildWipes(p: Product): Item {
  // Soft flow-wrap film pack: pillow cross-section, crimped flat seals with zigzag edges at both ends.
  const tex = makeTex(p), d = p.dims, W = d.W! / 10, D = d.H! / 10, T = d.T! / 10, seal = WIPE_SEAL / 10
  const wm = d.W!, dm = d.H!, tm = d.T!, AH = artSize(p).H
  const root = new THREE.Group()
  const K = 48, n = 3.0, PI = Math.PI
  const unit = (th: number) => { const c = Math.cos(th), s = Math.sin(th); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s) * Math.pow(Math.abs(s), 2 / n)] }
  // ring: top (back→front), front edge, bottom (front→back), back edge; each mapped by arc length onto its band of the artwork
  const segs: [number, number, number, number][] = [[3 * PI / 4, PI / 4, 0, dm], [PI / 4, -PI / 4, dm, dm + tm], [-PI / 4, -3 * PI / 4, dm + tm, 2 * dm + tm], [-3 * PI / 4, -5 * PI / 4, 2 * dm + tm, 2 * dm + 2 * tm]]
  const ring: { z: number; y: number; v: number }[] = []
  segs.forEach(([a0, a1, r0, r1], si) => {
    const pts = Array.from({ length: K + 1 }, (_, i) => { const u = unit(a0 + (a1 - a0) * (i / K)); return [u[0] * D / 2, u[1] * T / 2] })
    const acc = [0]; for (let i = 1; i <= K; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    for (let i = si === 0 ? 0 : 1; i <= K; i++) ring.push({ z: pts[i][0] / (D / 2), y: pts[i][1] / (T / 2), v: r0 + (r1 - r0) * (acc[i] / acc[K]) })
  })
  const R = ring.length, NU = 160, taper = Math.min(2.6, W * 0.2)
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const hOf = (e: number) => e <= seal ? 0.015 : 0.015 + 0.985 * Math.pow(Math.sin(Math.min(1, (e - seal) / taper) * PI / 2), 0.7)
  for (let i = 0; i <= NU; i++) {
    const t = i / NU, x0 = -W / 2 + W * t, e = W / 2 - Math.abs(x0), h = hOf(e), fl = 1 - h
    for (let j = 0; j < R; j++) {
      const r = ring[j]
      let x = x0
      const z = r.z * (D / 2) * (1 + 0.035 * fl)
      if (i === 0 || i === NU) { const tooth = Math.abs(((z * 10 / 3) % 1 + 1) % 1 - 0.5) * 2; x += (i === 0 ? 1 : -1) * tooth * 0.12 }
      const wr = Math.sin(r.v * 0.9 + x0 * 2.3) * 0.035 * Math.min(1, fl * 3) * h
      const y = T / 2 + r.y * (T / 2) * h + wr * Math.sign(r.y || 1)
      pos.push(x, y, z); uv.push((x + W / 2) * 10 / wm, 1 - r.v / AH)
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = a + R; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals()
  const film = new THREE.Mesh(geo, artMat(p, tex, { side: THREE.DoubleSide })); root.add(film)
  // crimp ridges on the end seals
  const ridgeM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.4, depthWrite: false })
  for (const sx of [-1, 1]) for (let k = 0; k < 7; k++) {
    const rg = new THREE.Mesh(new THREE.PlaneGeometry(0.035, D * 1.02).rotateX(-PI / 2), ridgeM); rg.position.set(sx * (W / 2 - 0.12 - k * (seal - 0.2) / 6), T / 2 + 0.04, 0); root.add(rg)
  }
  const lr = lidRect(p), lw = lr.w / 10, lhh = lr.h / 10, lx = (lr.x - d.W! / 2) / 10, lz = (lr.y - d.H! / 2) / 10
  const cm = plastic(p.colors.cap, p.capFin)
  const frame = new THREE.Mesh(new RoundedBoxGeometry(lw, 0.12, lhh, 3, 0.05), cm); frame.position.set(lx, T - 0.06 + 0.13, lz); root.add(frame)
  const slot = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x0d120e, roughness: 0.95 })); slot.scale.set(lw * 0.36, lhh * 0.22, 1); slot.rotation.x = -Math.PI / 2; slot.position.set(lx, T - 0.06 + 0.195, lz); root.add(slot)
  const pivot = new THREE.Group(); pivot.position.set(lx, T - 0.06 + 0.19, lz - lhh / 2); root.add(pivot)
  const lid = new THREE.Mesh(new RoundedBoxGeometry(lw, 0.22, lhh, 3, 0.08), cm); lid.position.set(0, 0.1, lhh / 2); pivot.add(lid)
  const lt = lidTextures(p), ltx = { map: canvasTex(lt.color, true), orm: canvasTex(lt.orm, false), bump: canvasTex(lt.bump, false) }
  const lf = BODY_FIN[p.capFin]
  const lidTop = new THREE.Mesh(new THREE.PlaneGeometry(lw - 0.16, lhh - 0.16).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: ltx.map, roughnessMap: ltx.orm, metalnessMap: ltx.orm, roughness: 1, metalness: 1, bumpMap: ltx.bump, bumpScale: 1.2, clearcoat: lf.cc, clearcoatRoughness: 0.18, sheen: lf.sheen || 0 }))
  lidTop.position.set(0, 0.1 + 0.11 + 0.002, lhh / 2); pivot.add(lidTop)
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, lw * 0.6, 16), cm); hinge.rotation.z = Math.PI / 2; pivot.add(hinge)
  const wipeG = new THREE.PlaneGeometry(lw * 0.6, 2.4, 24, 24), wp = wipeG.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < wp.count; i++) { const y = wp.getY(i) + 1.2; wp.setZ(i, Math.sin(wp.getX(i) * 5 + y * 2) * 0.12 * (y / 2.4)) }
  wipeG.computeVertexNormals()
  const wipe = new THREE.Mesh(wipeG, new THREE.MeshPhysicalMaterial({ color: 0xf7f4ee, roughness: 0.95, sheen: 0.6, side: THREE.DoubleSide, normalMap: grainTex(), normalScale: new THREE.Vector2(0.5, 0.5) })); wipe.position.set(lx, T - 0.06 + 0.2, lz); root.add(wipe)
  root.add(contactShadow(W * 0.92, D * 0.95))
  let o = 0
  return {
    key: p.key, group: root, tex, sig: '', size: new THREE.Vector3(W, T - 0.06 + 0.4, D),
    refresh(q) { lidTextures(q); ltx.map.needsUpdate = ltx.orm.needsUpdate = ltx.bump.needsUpdate = true },
    tick(dt, open) { o += (open - o) * Math.min(1, dt * 3); pivot.rotation.x = -THREE.MathUtils.smoothstep(o, 0, 0.6) * 1.95; const w = THREE.MathUtils.smoothstep(o, 0.5, 1); wipe.scale.set(1, Math.max(0.001, w), 1); wipe.position.y = T - 0.06 + 0.2 + w * 1.2; wipe.visible = w > 0.01 },
  }
}

function buildPouch(p: Product): Item {
  const tex = makeTex(p), d = p.dims, W = d.W! / 10, H = d.H! / 10, T = d.T! / 10
  const root = new THREE.Group()
  const g = new THREE.BoxGeometry(W, H, T, 60, 44, 14), pa = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), yn = (y + H / 2) / H, xn = Math.abs(x) / (W / 2)
    const sd = 1 - 0.84 * Math.pow(yn, 2.1), pinch = 1 - 0.3 * Math.pow(xn, 10)
    pa.setXYZ(i, x * (1 - 0.035 * yn), y + H / 2, z * sd * pinch * (1 + 0.06 * Math.sin(yn * Math.PI)))
  }
  g.computeVertexNormals()
  // front panel = left half of the artwork, back panel = right half
  { const uvA = g.attributes.uv as THREE.BufferAttribute, ix = g.index!, done = new Set<number>()
    for (const gr of g.groups) if (gr.materialIndex === 4 || gr.materialIndex === 5)
      for (let k = gr.start; k < gr.start + gr.count; k++) { const v = ix.getX(k); if (done.has(v)) continue; done.add(v); uvA.setX(v, uvA.getX(v) * 0.5 + (gr.materialIndex === 5 ? 0.5 : 0)) } }
  const nm = noiseNormal(p.material), f = BODY_FIN[p.bodyFin]
  const rough = p.material === 'pu' ? Math.min(f.r, 0.55) : p.material === 'nylon' ? 0.55 : 0.92
  const fab = new THREE.MeshPhysicalMaterial({ color: lin(p.colors.body), roughness: rough, normalMap: nm, normalScale: new THREE.Vector2(0.6, 0.6), sheen: p.material === 'velvet' ? 1 : p.material === 'canvas' ? 0.3 : 0, sheenColor: lin('#ffffff'), sheenRoughness: 0.5, clearcoat: p.material === 'pu' ? f.cc * 0.6 : 0 })
  const front = artMat(p, tex, { normalMap: nm, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: p.material === 'pu' ? f.cc * 0.6 : 0, sheen: p.material === 'velvet' ? 1 : 0 })
  // keep fabric roughness on the front, foil areas stay shiny via the map
  front.roughness = rough / Math.max(0.05, f.r) > 1 ? 1 : 1
  const mesh = new THREE.Mesh(g, [fab, fab, fab, fab, front, front]); root.add(mesh)
  const zipD = T * 0.16
  const tape = new THREE.Mesh(new THREE.BoxGeometry(W * 0.955, 0.08, zipD + 0.1), new THREE.MeshPhysicalMaterial({ color: lin(p.colors.body).multiplyScalar(0.7), roughness: 0.8 })); tape.position.y = H + 0.02; root.add(tape)
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(W * 0.93, 0.1, 0.16), metal(p, 0.3)); teeth.position.y = H + 0.07; root.add(teeth)
  const slider = new THREE.Group(); slider.position.set(W * 0.36, H + 0.12, 0); root.add(slider)
  slider.add(new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.3, 0.5, 2, 0.08), metal(p, 0.2)))
  const tab = new THREE.Mesh(new RoundedBoxGeometry(0.42, 1.25, 0.07, 2, 0.03), metal(p, 0.22)); tab.position.set(0, -0.55, zipD / 2 + 0.22); tab.rotation.x = 0.12; slider.add(tab)
  root.add(contactShadow(W, T * 0.9))
  return { key: p.key, group: root, tex, sig: '', size: new THREE.Vector3(W, H + 0.3, T), tick() {} }
}

const BUILD = { tube: buildTube, mist: buildMist, wipes: buildWipes, pouch: buildPouch }
const sigOf = (p: Product) => JSON.stringify([p.kind, p.dims, p.colors, p.bodyFin, p.capFin, p.metal, p.material])

export class Studio {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera; controls: OrbitControls
  floor: THREE.Mesh; key: THREE.DirectionalLight; items = new Map<string, Item>(); open = 0; spin = false
  focus = 'kit'; el: HTMLElement; clock = new THREE.Clock(); ro: ResizeObserver; envTex: THREE.Texture
  constructor(el: HTMLElement) {
    this.el = el
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.toneMappingExposure = EXPOSURE
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.appendChild(this.renderer.domElement)
    const pm = new THREE.PMREMGenerator(this.renderer); this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environment = this.envTex
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500); this.camera.position.set(18, 14, 36)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement); this.controls.enableDamping = true; this.controls.maxPolarAngle = Math.PI * 0.495; this.controls.minPolarAngle = 0; this.controls.minDistance = 4; this.controls.maxDistance = 120; this.controls.addEventListener('change', () => this.wake(400))
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.24 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 0.5))
    this.key = new THREE.DirectionalLight(0xfff6e8, 2.2); this.key.position.set(-14, 26, 18); this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); const sc = this.key.shadow.camera; sc.left = sc.bottom = -30; sc.right = sc.top = 30; sc.near = 1; sc.far = 90; this.key.shadow.radius = 6; this.key.shadow.bias = -0.0004
    this.scene.add(this.key)
    const rim = new THREE.DirectionalLight(0xdfe9ff, 0.8); rim.position.set(20, 12, -18); this.scene.add(rim)
    this.setScene('studio')
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  setScene(k: string) {
    const s = SCENES[k] || SCENES.studio
    this.scene.background = lin(s.bg); (this.floor.material as THREE.ShadowMaterial).opacity = k === 'lounge' ? 0.5 : 0.24
    this.scene.environmentIntensity = s.env; this.key.intensity = s.key; this.wake()
  }
  resize() { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.wake(300) }
  until = 0
  wake(ms = 1800) { this.until = Math.max(this.until, performance.now() + ms) }
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta())
    const moved = this.controls.update()
    if (!moved && !this.spin && performance.now() > this.until) return
    const below = this.camera.position.y < this.controls.target.y * 0 + 0.05
    this.floor.visible = !below; for (const it of this.items.values()) it.group.traverse(o => { if (o.userData.contact) o.visible = !below })
    for (const it of this.items.values()) it.tick(dt, this.open)
    if (this.spin) { const k = this.focus === 'kit' ? null : this.items.get(this.focus); if (k) k.group.rotation.y += dt * 0.6 }
    this.renderer.render(this.scene, this.camera)
  }
  /** Sync models with the document. Rebuilds a model when its shape/colour changes, else just refreshes textures. */
  sync(doc: Doc, focus: string, dirty: Set<string> | 'all') {
    const prevFocus = this.focus; this.focus = focus
    for (const k of doc.order) {
      const p = doc.products[k]; let it = this.items.get(k); const sig = sigOf(p)
      if (!it || it.sig !== sig) {
        if (it) { this.scene.remove(it.group); it.group.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() }) }
        it = BUILD[p.kind](p); it.sig = sig
        it.group.traverse(o => { if ((o as THREE.Mesh).isMesh && !o.userData.contact) { o.castShadow = true; o.receiveShadow = true } })
        it.group.userData.key = k; this.items.set(k, it); this.scene.add(it.group)
      } else if (dirty === 'all' || dirty.has(k)) {
        const ts = textures(p); it.tex.map.needsUpdate = it.tex.orm.needsUpdate = it.tex.bump.needsUpdate = true; if (it.tex.trans) { transMask(p, ts.color); it.tex.trans.needsUpdate = true; if (it.tex.ink) it.tex.ink.needsUpdate = true }; it.refresh?.(p)
      }
    }
    this.layout(doc)
    if (prevFocus !== focus || dirty === 'all') this.frameView()
    this.wake(600)
  }
  layout(doc: Doc) {
    const kit = this.focus === 'kit'
    this.controls.maxPolarAngle = kit ? Math.PI * 0.495 : Math.PI
    for (const [k, it] of this.items) { it.group.visible = kit || k === this.focus; if (!kit) { it.group.position.set(0, 0, 0) } }
    if (!kit) return
    const pouch = this.items.get('pouch'), row = doc.order.filter(k => k !== 'pouch').map(k => this.items.get(k)!).filter(Boolean)
    const gap = 1.6, tot = row.reduce((s, it) => s + it.size.x, 0) + gap * (row.length - 1)
    let x = -tot / 2
    const zFront = pouch ? pouch.size.z / 2 + 2.5 : 0
    for (const it of row) { it.group.position.set(x + it.size.x / 2, 0, zFront + it.size.z / 2); it.group.rotation.set(0, 0, 0); x += it.size.x + gap }
    if (pouch) { pouch.group.position.set(0, 0, -1); pouch.group.rotation.set(0, 0, 0) }
  }
  frameView() {
    this.wake(800)
    const box = new THREE.Box3()
    for (const it of this.items.values()) if (it.group.visible) box.expandByObject(it.group)
    if (box.isEmpty()) return
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z) * 0.62
    const dist = r / Math.sin((this.camera.fov * Math.PI) / 360) * (this.camera.aspect < 1 ? 1.5 : 1.08)
    const dir = new THREE.Vector3(0.42, 0.42, 1).normalize()
    this.controls.target.copy(c); this.camera.position.copy(c).addScaledVector(dir, dist); this.camera.near = dist / 50; this.camera.far = dist * 10; this.camera.updateProjectionMatrix()
    this.key.shadow.camera.left = this.key.shadow.camera.bottom = -r * 2; this.key.shadow.camera.right = this.key.shadow.camera.top = r * 2; this.key.shadow.camera.updateProjectionMatrix()
  }
  pick(clientX: number, clientY: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    const rc = new THREE.Raycaster(); rc.setFromCamera(v, this.camera)
    const hits = rc.intersectObjects([...this.items.values()].filter(i => i.group.visible).map(i => i.group), true)
    for (const h of hits) { let o: THREE.Object3D | null = h.object; while (o) { if (o.userData.key) return o.userData.key; o = o.parent } }
    return null
  }
  snapshot(w: number, h: number, transparent: boolean): string {
    const oldW = this.el.clientWidth, oldH = this.el.clientHeight, bg = this.scene.background
    if (transparent) { this.scene.background = null; this.floor.visible = false }
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.renderer.render(this.scene, this.camera)
    const url = this.renderer.domElement.toDataURL('image/png')
    this.scene.background = bg; this.floor.visible = true
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.renderer.setSize(oldW, oldH, false); this.camera.aspect = oldW / oldH; this.camera.updateProjectionMatrix()
    return url
  }
  dispose() { this.renderer.setAnimationLoop(null); this.ro.disconnect(); this.renderer.dispose(); this.el.innerHTML = '' }
}
