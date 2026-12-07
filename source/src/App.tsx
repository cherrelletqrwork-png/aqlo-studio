import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Undo2, Redo2, Download, Save, Box, PenTool, Columns2, FileText, RotateCw, PackageOpen, Maximize, ZoomIn, ZoomOut, Ruler, Crosshair, LayoutGrid, CloudUpload } from 'lucide-react'
import { ArtEditor, type Tool, type ZoomReq } from '@/components/ArtEditor'
import { View3D, type View3DHandle } from '@/components/View3D'
import { ToolRail, LayersPanel, LayerInspector, ProductPanel, KitPanel } from '@/components/Panels'
import { LOOKS, OLD_LOOKS } from '@/lib/looks'
import { defaultDoc, migrate, aquilaLayer, AQUILA, artSize, uid, T, R, C, BLEED, clone, type Doc, type Product, type Layer } from '@/lib/model'
import { drawArt, drawSpec, onImagesLoaded } from '@/lib/art'
import { SCENES } from '@/lib/scene'
import { use, save, dataUrlToBlob, canvasBlob } from '@/lib/claude'
import { FONTS } from '@/lib/model'
import { Gallery } from '@/components/Gallery'
import { galleryOn, galleryError, getDraft, createDraft, updateDraft, deleteDraft, type DraftMeta } from '@/lib/gallery'

const LS = 'aqlo-studio-v1', LS_CAL = 'aqlo-studio-pxmm', LS_AT = 'aqlo-studio-at', LS_GNAME = 'aqlo-gallery-name', LS_GCUR = 'aqlo-gallery-current'
type ViewMode = 'split' | '3d' | '2d' | 'spec'
const ls = { get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); return true } catch { return false } } }

function loadLocal(): Doc | null { try { const s = ls.get(LS); const d = s ? JSON.parse(s) : null; return d && d.v === 1 && d.products ? migrate(d) : null } catch { return null } }

/* ---------- history ---------- */
function useHistory(init: () => Doc) {
  const [st, setSt] = useState(() => ({ doc: init(), past: [] as Doc[], fut: [] as Doc[], mk: '', mt: 0 }))
  const setDoc = useCallback((fn: (d: Doc) => Doc, merge?: string) => setSt(s => {
    const next = fn(s.doc); if (next === s.doc) return s
    const now = Date.now(), merging = !!merge && s.mk === merge && now - s.mt < 1500
    return { doc: next, past: merging ? s.past : [...s.past.slice(-100), s.doc], fut: [], mk: merge || '', mt: now }
  }), [])
  const undo = useCallback(() => setSt(s => s.past.length ? { doc: s.past[s.past.length - 1], past: s.past.slice(0, -1), fut: [s.doc, ...s.fut], mk: '', mt: 0 } : s), [])
  const redo = useCallback(() => setSt(s => s.fut.length ? { doc: s.fut[0], past: [...s.past, s.doc], fut: s.fut.slice(1), mk: '', mt: 0 } : s), [])
  const replace = useCallback((d: Doc) => setSt(s => ({ doc: d, past: [...s.past, s.doc], fut: [], mk: '', mt: 0 })), [])
  return { doc: st.doc, setDoc, undo, redo, replace, canUndo: st.past.length > 0, canRedo: st.fut.length > 0 }
}

const copyP = (p: Product): Product => ({ ...p, dims: { ...p.dims }, colors: { ...p.colors }, layers: p.layers.map(l => ({ ...l })) })

function readImage(file: File): Promise<{ src: string; w: number; h: number }> {
  return new Promise((res, rej) => {
    const fr = new FileReader()
    fr.onload = () => {
      const im = new Image()
      im.onload = () => {
        const max = 1400, k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas')
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
        const png = /png|svg|gif|webp/.test(file.type)
        res({ src: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.9), w: c.width, h: c.height })
      }
      im.onerror = rej; im.src = fr.result as string
    }
    fr.onerror = rej; fr.readAsDataURL(file)
  })
}

export default function App() {
  const H = useHistory(() => { const lk = new URLSearchParams(location.search).get('look'); const f = [...LOOKS, ...OLD_LOOKS].find(x => x.id === lk); return f ? f.make() : loadLocal() || defaultDoc() })
  const { doc, setDoc, undo, redo } = H
  const docRef = useRef(doc); docRef.current = doc
  const [focus, setFocus] = useState<string>(() => { const h = location.hash.slice(1); return h === 'kit' || ['wipes', 'wash', 'mist', 'gel', 'pouch'].includes(h) ? h : 'wash' })
  const [selId, setSel] = useState<string | null>(null)
  const [mode, setMode] = useState<ViewMode>(() => (window.innerWidth < 900 ? '3d' : 'split'))
  const [tool, setTool] = useState<Tool>('select')
  const [open, setOpen] = useState(false), [spin, setSpin] = useState(false)
  const [scene, setScene] = useState('studio'), [guides, setGuides] = useState(true)
  const [zoom, setZoom] = useState<ZoomReq>({ kind: 'fit', n: 0 }), [zoomLabel, setZoomLabel] = useState('')
  const [pxPerMm, setPxPerMm] = useState(() => Number(ls.get(LS_CAL)) || 96 / 25.4)
  const [assets, setAssets] = useState(0)
  const [tab, setTab] = useState<'design' | 'product'>('design')
  const [toast, setToast] = useState(''), toastT = useRef(0)
  const [dlg, setDlg] = useState<null | 'versions' | 'squint' | 'calibrate' | 'preview' | 'name' | 'gsave'>(null)
  const [preview, setPreview] = useState<{ title: string; url?: string; text?: string }>({ title: '' })
  const [dbOK, setDbOK] = useState(false), uidRef = useRef<string | null>(null)
  const v3d = useRef<View3DHandle>(null), fileIn = useRef<HTMLInputElement>(null), jsonIn = useRef<HTMLInputElement>(null), textRef = useRef<HTMLTextAreaElement>(null)
  const replaceImg = useRef(false)

  const say = (m: string) => { setToast(m); clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToast(''), 3600) }
  /* gallery */
  const [page, setPage] = useState<'studio' | 'gallery'>(() => (galleryOn() && !window.claude && location.hash.slice(1) !== 'studio' ? 'gallery' : 'studio'))
  const [gName, setGNameS] = useState(() => ls.get(LS_GNAME) || '')
  const setGName = (n: string) => { setGNameS(n); ls.set(LS_GNAME, n) }
  const [gCur, setGCurS] = useState<{ id: string; title: string } | null>(() => { try { const c = JSON.parse(ls.get(LS_GCUR) || 'null'); return c?.id ? c : null } catch { return null } })
  const setGCur = (c: { id: string; title: string } | null) => { setGCurS(c); ls.set(LS_GCUR, c ? JSON.stringify(c) : '') }
  const [gTitle, setGTitle] = useState(''), [gNm, setGNm] = useState(''), [gBusy, setGBusy] = useState(false), [gRefresh, setGRefresh] = useState(0)
  const gSavedRef = useRef<Doc | null>(doc)
  const gDirty = !!gCur && gSavedRef.current !== doc

  const p = focus === 'kit' ? null : doc.products[focus]
  const sel = p?.layers.find(l => l.id === selId) || null

  const update = useCallback((fn: (p: Product) => void, merge?: string) => {
    if (focus === 'kit') return
    setDoc(d => { const q = copyP(d.products[focus]); fn(q); return { ...d, products: { ...d.products, [focus]: q } } }, merge ? focus + merge : undefined)
  }, [focus, setDoc])
  const setKit = useCallback((fn: (d: Doc) => void) => setDoc(d => { const n = clone(d); fn(n); return n }), [setDoc])

  /* fonts + images: redraw when they arrive */
  useEffect(() => {
    onImagesLoaded(() => setAssets(a => a + 1))
    ;((window as any).__fontsCss || Promise.resolve()).then(() => {
      const loads = FONTS.flatMap(f => ['400', '500', '600', '700', 'italic 500'].map(w => document.fonts.load(`${w} 24px "${f}"`).catch(() => null)))
      return Promise.all([...loads, document.fonts.load('500 16px "Hanken Grotesk"')])
    }).then(() => setAssets(a => a + 1))
  }, [])
  /* autosave */
  useEffect(() => { const t = setTimeout(() => { if (!ls.set(LS, JSON.stringify(doc))) say('This browser is full, so autosave paused. Save a version or download the design file.') }, 700); return () => clearTimeout(t) }, [doc])
  useEffect(() => { history.replaceState(null, '', '#' + focus); setSel(null); setTool('select') }, [focus])
  useEffect(() => { const f = () => { const h = location.hash.slice(1); if (h && (h === 'kit' || doc.products[h])) setFocus(h) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [doc.products])
  /* live link: the owner's edits are published to live/current; everyone else with the link follows them */
  const liveRef = useRef({ db: null as any, owner: false, follow: true, writing: false, pending: null as Doc | null, applying: false, first: true, latest: null as string | null, timer: 0 })
  const [live, setLive] = useState<'off' | 'saving' | 'synced' | 'following' | 'paused' | 'error'>('off')
  const liveBody = (d: Doc) => { let body = JSON.stringify(d); if (body.length > 230000) { const c = clone(d); for (const k of c.order) c.products[k].layers = c.products[k].layers.filter(l => l.type !== 'image'); body = JSON.stringify(c) } return body }
  const pushLive = async (d: Doc) => {
    const L = liveRef.current; if (!L.db || !L.owner) return
    if (L.writing) { L.pending = d; return }
    L.writing = true; setLive('saving')
    try { await L.db.doc('live/current').set({ doc: liveBody(d), at: Date.now(), name: d.name }); setLive('synced') }
    catch (e: any) { setLive('error'); if (e?.code === 'invalid_argument') L.owner = false }
    L.writing = false
    if (L.pending) { const n = L.pending; L.pending = null; pushLive(n) }
  }
  const applyLive = (raw: string | null, msg?: string) => {
    if (!raw) return
    try { const d = migrate(JSON.parse(raw)); liveRef.current.applying = true; H.replace(d); if (msg) say(msg) } catch { /* bad live doc */ }
  }
  useEffect(() => {
    const L = liveRef.current
    if (L.first) { L.first = false; return }
    if (L.applying) { L.applying = false; return }
    ls.set(LS_AT, String(Date.now()))
    if (L.owner) { clearTimeout(L.timer); L.timer = window.setTimeout(() => pushLive(doc), 1500) }
    else if (L.db && L.follow && L.latest) { L.follow = false; setLive('paused') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc])
  /* capabilities */
  useEffect(() => {
    let unsub: (() => void) | null = null
    ;(async () => {
      const [db, user] = await Promise.all([use('db'), use('user')])
      const id = user ? await user.id().catch(() => null) : null
      if (db && id) { uidRef.current = id; setDbOK(true) }
      if (!db) return
      const L = liveRef.current; L.db = db
      const ask = async (f: string) => { try { return !!(await user?.[f]?.()) } catch { return false } }
      L.owner = (await ask('isOwner')) || (await ask('canEdit'))
      const ref = db.doc('live/current')
      if (L.owner) {
        const snap = await ref.get().catch(() => null)
        const liveAt = snap?.exists ? Number(snap.data()?.at) || 0 : 0, localAt = Number(ls.get(LS_AT)) || 0
        if (snap?.exists && liveAt > localAt) applyLive(snap.data()?.doc as string, 'Opened your latest live design')
        else pushLive(docRef.current)
        return
      }
      const t = setTimeout(() => setLive(l => (l === 'off' ? 'error' : l)), 10000)
      unsub = ref.onSnapshot((s: any) => {
        if (!s.metadata?.fromCache) clearTimeout(t)
        if (!s.exists) { if (!s.metadata?.fromCache) setLive(l => (l === 'off' || l === 'error' ? 'off' : l)); return }
        const raw = s.data()?.doc as string; L.latest = raw
        if (L.follow) { applyLive(raw); setLive('following') }
      }, () => { clearTimeout(t); setLive('error') })
    })()
    return () => { unsub?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const followLive = () => { const L = liveRef.current; L.follow = true; applyLive(L.latest, 'Showing the live design'); setLive('following') }

  /* creating layers */
  const center = (q: Product) => { if (q.kind === 'pouch') return { x: q.dims.W! / 2, y: q.dims.H! / 2 }; if (q.kind === 'wipes') return { x: q.dims.W! / 2, y: q.dims.H! / 2 }; const { W, H } = artSize(q); return { x: q.kind === 'tube' || q.kind === 'mist' ? W / 4 : W / 2, y: H / 2 } }
  const add = (l: Layer) => { update(q => { q.layers.push(l) }); setSel(l.id) }
  const create = (t: Tool, x: number, y: number) => {
    if (!p) return
    const light = /^#(e|f|d)/i.test(p.colors.body), col = light ? C.ink : C.white
    if (t === 'text') { const l = T('Text', 'Your words', x, y, { size: 14, col }); add(l); setTimeout(() => { textRef.current?.focus(); textRef.current?.select() }, 60) }
    if (t === 'rect') add(R('Rectangle', x, y, 30, 16, C.gold, { rad: 2 }))
    if (t === 'ellipse') add({ id: uid(), name: 'Circle', type: 'ellipse', x, y, rot: 0, op: 1, fin: 'ink', w: 18, h: 18, fill: C.gold, stroke: '#000000', sw: 0 })
    if (t === 'line') add({ id: uid(), name: 'Line', type: 'line', x, y, rot: 0, op: 1, fin: 'ink', w: 30, sw: 0.4, col })
  }
  const quick = (k: string) => {
    if (!p) return
    const { x, y } = center(p), light = /^#(e|f|d)/i.test(p.colors.body), col = light ? C.ink : C.white
    const m: Record<string, Layer> = {
      logo: T('aqlo logo', 'aqlo', x, y, { size: 28, col }), logofoil: T('aqlo logo · foil', 'aqlo', x, y, { size: 28, col: C.gold, fin: 'gold' }),
      pct: T('Powered by PCT', 'Powered by PCT', x, y, { font: 'Inter', size: 5, wt: 600, col: C.gold, fin: 'gold', tr: 60 }),
      batch: T('Batch 001', 'Batch 001', x, y, { font: 'Inter', size: 6, wt: 600, col, tr: 80 }),
      aquila: T('Aquila Bioscience', 'Aquila Bioscience', x, y, { font: 'Inter', size: 5, wt: 500, col }),
      size: T('Size', '50 ml · 1.7 fl oz', x, y, { font: 'Inter', size: 6, wt: 500, col, tr: 40 }),
      script: T('Calligraphy', 'Pocket Lab', x, y, { font: 'Pinyon Script', size: 24, wt: 400, col: C.gold, fin: 'gold' }),
      stamp: aquilaLayer(x, y, 12, 'solid', col === C.white ? C.cream : C.ink), stampgold: aquilaLayer(x, y, 12, 'solid', C.gold, 'gold'),
      stampline: aquilaLayer(x, y, 12, 'line', col === C.white ? C.cream : C.ink), stampaq: aquilaLayer(x, y, 12, 'aquila', AQUILA.teal),
      ingred: T('Ingredients', 'Ingredients:\nto be confirmed\nwith the lab.', x, y, { font: 'Inter', size: 4.6, wt: 400, col, lh: 1.35, al: 'left' }),
    }
    add(m[k])
  }
  const onFile = async (f: File | undefined) => {
    if (!f || !p) return
    try {
      const im = await readImage(f), { W } = artSize(p), w = Math.min(40, W * 0.4), h = (w * im.h) / im.w
      if (replaceImg.current && sel?.type === 'image') update(q => { const l = q.layers.find(z => z.id === sel.id) as any; l.src = im.src; l.h = (l.w * im.h) / im.w })
      else { const { x, y } = center(p); add({ id: uid(), name: f.name.replace(/\.[^.]+$/, '').slice(0, 30) || 'Image', type: 'image', x, y, rot: 0, op: 1, fin: 'ink', w, h, src: im.src }) }
    } catch { say("That file couldn't be read as an image. Try a PNG or JPG.") }
    replaceImg.current = false
  }
  const dup = () => { if (!sel) return; const n = { ...sel, id: uid(), name: sel.name + ' copy', x: sel.x + 4, y: sel.y + 4 }; update(q => { const i = q.layers.findIndex(z => z.id === sel.id); q.layers.splice(i + 1, 0, n) }); setSel(n.id) }
  const del = () => { if (!sel) return; update(q => { q.layers = q.layers.filter(z => z.id !== sel.id) }); setSel(null) }

  /* keyboard */
  const kb = useRef({ undo, redo, dup, del, sel, update, setTool, setSel }); kb.current = { undo, redo, dup, del, sel, update, setTool, setSel }
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable, k = kb.current, mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? k.redo() : k.undo(); return }
      if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); k.redo(); return }
      if (typing || document.querySelector('[role=dialog]')) return
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); k.dup(); return }
      if ((e.key === 'Delete' || e.key === 'Backspace') && k.sel) { e.preventDefault(); k.del(); return }
      if (e.key === 'Escape') { k.setSel(null); k.setTool('select'); return }
      if (k.sel && e.key.startsWith('Arrow')) {
        e.preventDefault(); const s = e.shiftKey ? 5 : 0.5, id = k.sel.id
        const dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0
        k.update(q => { const l = q.layers.find(z => z.id === id)!; l.x += dx; l.y += dy }, 'nudge' + id); return
      }
      const map: Record<string, Tool> = { v: 'select', t: 'text', r: 'rect', e: 'ellipse', l: 'line' }
      if (!mod && map[e.key.toLowerCase()]) k.setTool(map[e.key.toLowerCase()])
    }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  }, [])

  /* exports */
  const deliver = async (filename: string, blob: Blob, previewUrl?: string, text?: string) => {
    const r = await save(filename, blob)
    if (r === 'saved') say(`Saved ${filename}`)
    else if (r === 'declined') say('Download cancelled.')
    else { setPreview({ title: filename, url: previewUrl, text }); setDlg('preview') }
  }
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const exportRender = async (transparent: boolean) => {
    const url = v3d.current?.snapshot(2400, 1600, transparent); if (!url) return say('The 3D view is not ready yet.')
    await deliver(`aqlo-${slug(p ? p.name : 'pocket-lab-kit')}-3d${transparent ? '-transparent' : ''}.png`, dataUrlToBlob(url), url)
  }
  const exportArt = async () => {
    if (!p) return; const { W, H } = artSize(p), s = 300 / 25.4, c = document.createElement('canvas')
    c.width = Math.round((W + 2 * BLEED) * s); c.height = Math.round((H + 2 * BLEED) * s)
    const g = c.getContext('2d')!; g.setTransform(s, 0, 0, s, BLEED * s, BLEED * s); drawArt(g, p, 'color', s)
    await deliver(`aqlo-${slug(p.name)}-artwork-300dpi.png`, await canvasBlob(c), c.toDataURL('image/png'))
  }
  const exportSpec = async () => { if (!p) return; const c = drawSpec(p); await deliver(`aqlo-${slug(p.name)}-spec-sheet.png`, await canvasBlob(c), c.toDataURL('image/png')) }
  const exportJson = async () => { const s = JSON.stringify(doc); await deliver(`aqlo-studio-${slug(doc.name)}.json`, new Blob([s], { type: 'application/json' }), undefined, s) }
  const importJson = async (f?: File) => {
    if (!f) return
    try { const d = JSON.parse(await f.text()); if (d?.v !== 1 || !d.products) throw 0; H.replace(migrate(d)); setGCur(null); setPage('studio'); say(galleryOn() ? `Opened ${d.name}. Press Save to gallery to add it under your name.` : `Opened ${d.name}`) } catch { say("That file isn't an AQLO Studio design.") }
  }

  /* versions */
  const [vers, setVers] = useState<{ mine: any[]; team: any[]; loading: boolean }>({ mine: [], team: [], loading: false })
  const [vName, setVName] = useState(''), [vTeam, setVTeam] = useState(false)
  const loadVersions = async () => {
    const db = await use('db'); if (!db || !uidRef.current) return
    setVers(v => ({ ...v, loading: true }))
    const t = setTimeout(() => setVers(v => ({ ...v, loading: false })), 10000)
    try {
      const [m, tm] = await Promise.all([db.collection('data/users/' + uidRef.current).orderBy('at', 'desc').limit(60).get(), db.collection('team').orderBy('at', 'desc').limit(60).get()])
      setVers({ mine: m.docs.map((d: any) => ({ id: d.id, ...d.data() })), team: tm.docs.map((d: any) => ({ id: d.id, ...d.data() })), loading: false })
    } catch { setVers(v => ({ ...v, loading: false })); say("Saved versions couldn't be reached just now.") }
    clearTimeout(t)
  }
  const saveVersion = async () => {
    const db = await use('db'); if (!db || !uidRef.current) return say('Saving versions needs you to be signed in to Claude.')
    const thumb = (() => { const u = v3d.current?.snapshot(480, 320, false); if (!u) return ''; const im = new Image(); im.src = u; return u })()
    const small = await new Promise<string>(r => { if (!thumb) return r(''); const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 240; c.height = 160; c.getContext('2d')!.drawImage(im, 0, 0, 240, 160); r(c.toDataURL('image/jpeg', 0.7)) }; im.src = thumb })
    let body = JSON.stringify({ ...doc, name: vName || doc.name }), stripped = false
    if (body.length > 230000) { const d = clone(doc); for (const k of d.order) d.products[k].layers = d.products[k].layers.filter(l => l.type !== 'image'); body = JSON.stringify({ ...d, name: vName || doc.name }); stripped = true }
    const rec = { name: vName || doc.name, at: Date.now(), thumb: small, doc: body }
    try {
      const col = vTeam ? db.collection('team') : db.collection('data/users/' + uidRef.current)
      await col.doc('v' + Date.now().toString(36)).set(rec)
      say(`${vTeam ? 'Shared with the team' : 'Saved'}: ${rec.name}${stripped ? ' (uploaded images were too big to include; download the design file to keep them)' : ''}`)
      setDlg(null); setVName('')
    } catch (e: any) { say(e?.code === 'quota_exceeded' ? 'Storage is full: delete some old versions first.' : vTeam ? 'Sharing needs Contributor access or higher.' : "That version couldn't be saved. Try again.") }
  }
  const openVersion = (v: any) => { try { H.replace(migrate(JSON.parse(v.doc))); setDlg(null); say(`Opened ${v.name}`) } catch { say("That version couldn't be opened.") } }
  const deleteVersion = async (v: any, team: boolean) => {
    const db = await use('db'); if (!db) return
    try { await (team ? db.collection('team') : db.collection('data/users/' + uidRef.current)).doc(v.id).delete(); loadVersions() } catch { say("That version couldn't be deleted.") }
  }

  /* gallery: save / open / delete */
  const galleryThumb = async (): Promise<string | null> => {
    let src = v3d.current?.snapshot(960, 640, false) || ''
    if (!src) { // no 3D on screen: lay the artwork out side by side instead
      const c = document.createElement('canvas'); c.width = 960; c.height = 640; const g = c.getContext('2d')!; g.fillStyle = '#e9e3d7'; g.fillRect(0, 0, 960, 640)
      const ks = doc.order, cols = 3, cw = 960 / cols, rh = 640 / Math.ceil(ks.length / cols)
      ks.forEach((k, i) => { const q = doc.products[k], { W, H } = artSize(q), sc = Math.min((cw - 30) / W, (rh - 30) / H); g.save(); g.translate((i % cols) * cw + (cw - W * sc) / 2, Math.floor(i / cols) * rh + (rh - H * sc) / 2); g.scale(sc, sc); drawArt(g, q, 'color', sc, false); g.restore() })
      src = c.toDataURL('image/png')
    }
    return new Promise(r => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 480; c.height = 320; c.getContext('2d')!.drawImage(im, 0, 0, 480, 320); r(c.toDataURL('image/jpeg', 0.78)) }; im.onerror = () => r(null); im.src = src })
  }
  const openGallerySave = () => { setGNm(gName); setGTitle(gCur?.title || doc.name); setDlg('gsave') }
  const saveToGallery = async (asNew: boolean) => {
    const designer = (gNm || gName).trim().slice(0, 40), title = (gTitle || doc.name).trim().slice(0, 80)
    if (!designer) return say('Add your name first, so people know whose design it is.')
    if (!title) return say('Give your draft a name.')
    setGBusy(true)
    try {
      if (designer !== gName) setGName(designer)
      const thumb = await galleryThumb(), body = { ...doc, name: title }, snap = doc
      let saved: DraftMeta | null = null
      if (gCur && !asNew) saved = await updateDraft(gCur.id, { designer, title, doc: body, thumb })
      if (!saved) saved = await createDraft({ designer, title, doc: body, thumb })
      setGCur({ id: saved.id, title: saved.title }); gSavedRef.current = snap
      if (snap.name !== title) setDoc(d => { if (d !== snap) return { ...d, name: title }; const n = { ...d, name: title }; gSavedRef.current = n; return n })
      setDlg(null); setGRefresh(n => n + 1); say(`Saved to the gallery as "${title}" by ${designer}`)
    } catch (e) { say(galleryError(e)) }
    setGBusy(false)
  }
  const quickGallerySave = () => { if (gCur && gName) saveToGallery(false); else openGallerySave() }
  const openDraft = async (m: DraftMeta, asCopy: boolean) => {
    try {
      const d = await getDraft(m.id); if (!d?.doc) return say("That draft couldn't be opened.")
      const dd = migrate(typeof d.doc === 'string' ? JSON.parse(d.doc) : d.doc)
      if (asCopy) { dd.name = `${d.title} (copy of ${d.designer})`.slice(0, 80); setGCur(null) } else setGCur({ id: d.id, title: d.title })
      H.replace(dd); gSavedRef.current = dd; setPage('studio')
      say(asCopy ? `Opened a copy of ${d.designer}'s "${d.title}". Their draft stays as it is.` : `Opened "${d.title}"`)
    } catch (e) { say(galleryError(e)) }
  }
  const removeDraft = async (m: DraftMeta) => {
    try { await deleteDraft(m.id); if (gCur?.id === m.id) setGCur(null); say(`Deleted "${m.title}"`); return true } catch (e) { say(galleryError(e)); return false }
  }

  /* squint */
  const [squint, setSquint] = useState('')
  const runSquint = () => { const u = v3d.current?.snapshot(900, 600, false); if (u) { setSquint(u); setDlg('squint') } }

  const SHORT: Record<string, string> = { wipes: 'Wipes', wash: 'Face wash', mist: 'Mist', gel: 'Gel', pouch: 'Pouch' }
  const tabs = useMemo(() => [['kit', 'Whole kit', C.gold], ...doc.order.map(k => [k, (k === 'gel' && /cream/i.test(doc.products[k].name) ? 'Face cream' : k === 'gel' && /shower/i.test(doc.products[k].name) ? 'Shower gel' : SHORT[k]) || doc.products[k].name, doc.products[k].colors.body === C.cream ? doc.products[k].colors.cap : doc.products[k].colors.body])], [doc])
  const showArt = mode === 'split' || mode === '2d', show3d = mode === 'split' || mode === '3d'

  if (page === 'gallery') return (<>
    <Gallery name={gName} setName={setGName} currentId={gCur?.id || null} onOpen={openDraft} onDelete={removeDraft} refreshKey={gRefresh}
      onNew={() => { H.replace(defaultDoc()); setGCur(null); setPage('studio'); say('New design from the board look. Undo brings your last one back.') }}
      onImport={() => jsonIn.current?.click()} onBack={() => setPage('studio')}
      onOpenLook={id => { const lk = LOOKS.find(x => x.id === id); if (!lk) return; H.replace(lk.make()); setGCur(null); setPage('studio'); say(`${lk.label} opened. Undo brings your last design back. Press Save to gallery to keep your version.`) }} />
    <input ref={jsonIn} type="file" accept="application/json,.json" className="hidden" onChange={e => { importJson(e.target.files?.[0]); e.target.value = '' }} />
    {toast && <div role="status" className="fixed bottom-5 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 rounded-full bg-[#142019] px-5 py-3 text-[15px] text-[#f7f3ec] shadow-lg">{toast}</div>}
  </>)

  return (
    <div className="app-shell grid min-h-[100dvh] grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_1fr] bg-[#f4efe5] text-[#142019]">
      {/* top bar */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#ddd5c6] bg-[#fbf8f2] px-4 py-2.5">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-[30px] font-semibold leading-none tracking-tight text-[#1A3324]">aqlo</span>
          <span className="text-[15px] font-medium text-[#5b675e]">studio</span>
        </div>
        <button className="hidden max-w-[260px] truncate rounded-md sm:block px-2 py-1.5 text-left text-[15px] text-[#3d4c42] hover:bg-[#f1ece2]" onClick={() => { setVName(doc.name); setDlg('name') }} title="Rename this design">{doc.name}</button>
        {live !== 'off' && (liveRef.current.owner
          ? <span className="flex items-center gap-1.5 rounded-full bg-[#eef2ea] px-3 py-1.5 text-[13px] font-medium text-[#24372b]" title="Everyone you share this page with sees your design as you edit it">
              <i className={`h-2 w-2 rounded-full ${live === 'error' ? 'bg-[#c0392b]' : live === 'saving' ? 'bg-[#d6b26a]' : 'bg-[#2f8f4e]'}`} />{live === 'saving' ? 'Saving live…' : live === 'error' ? "Live save failed" : 'Live · saved'}</span>
          : live === 'paused'
            ? <button onClick={followLive} className="rounded-full bg-[#fbeed5] px-3 py-1.5 text-[13px] font-medium text-[#6b4a12] hover:bg-[#f6e2bb]">Your changes are only on your screen · Show live design</button>
            : live === 'following'
              ? <span className="flex items-center gap-1.5 rounded-full bg-[#eef2ea] px-3 py-1.5 text-[13px] font-medium text-[#24372b]"><i className="h-2 w-2 animate-pulse rounded-full bg-[#2f8f4e]" />Live design · updates as it's edited</span>
              : null)}
        <nav className="order-last flex w-full gap-1.5 overflow-x-auto pb-0.5 lg:order-none lg:w-auto lg:flex-1 lg:justify-center" aria-label="Products">
          {tabs.map(([k, name, col]) => (
            <button key={k} onClick={() => setFocus(k)} aria-current={focus === k ? 'page' : undefined}
              className={`flex h-10 flex-none items-center gap-2 rounded-full border px-4 text-[15px] font-medium ${focus === k ? 'border-[#1A3324] bg-[#1A3324] text-[#f7f3ec]' : 'border-[#ddd5c6] bg-white text-[#24372b] hover:bg-[#f3eee4]'}`}>
              <i className="h-3 w-3 rounded-full ring-1 ring-black/20" style={{ background: col }} />{name}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {galleryOn() && <>
            <Button variant="ghost" className="h-10 gap-1.5 px-2.5" onClick={() => { setGRefresh(n => n + 1); setPage('gallery') }} title="See everyone's designs"><LayoutGrid size={17} /><span className="hidden md:inline">Gallery</span></Button>
            <Button variant="outline" className="relative h-10 gap-1.5 border-[#1A3324]/30 bg-[#eef2ea] text-[#1A3324] hover:bg-[#e2eadc]" onClick={quickGallerySave} disabled={gBusy} title={gCur ? `Update "${gCur.title}" in the gallery` : 'Save this design to the gallery under your name'}>
              <CloudUpload size={17} /><span className="hidden sm:inline">{gBusy ? 'Saving…' : gCur ? 'Save draft' : 'Save to gallery'}</span>
              {gDirty && !gBusy && <i className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#d6b26a] ring-2 ring-[#fbf8f2]" aria-label="Unsaved changes" />}
            </Button>
          </>}
          <Button variant="ghost" size="icon" className="h-10 w-10" onClick={undo} disabled={!H.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 size={18} /></Button>
          <Button variant="ghost" size="icon" className="h-10 w-10" onClick={redo} disabled={!H.canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 size={18} /></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" className="h-10 gap-1.5 bg-white"><Save size={16} /><span className="hidden sm:inline">{galleryOn() ? 'File' : 'Save'}</span></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="text-[13px] font-medium text-[#6a756d]">Your work also autosaves in this browser</DropdownMenuLabel>
              {galleryOn() && <><DropdownMenuItem className="py-2.5 text-[15px]" onSelect={openGallerySave}>{gCur ? 'Save to gallery (rename or save as new)…' : 'Save to gallery…'}</DropdownMenuItem>
                <DropdownMenuItem className="py-2.5 text-[15px]" onSelect={() => { setGRefresh(n => n + 1); setPage('gallery') }}>Open the gallery</DropdownMenuItem><DropdownMenuSeparator /></>}
              <DropdownMenuItem className="py-2.5 text-[15px]" disabled={!dbOK} onSelect={() => { setVTeam(false); setVName(doc.name); setDlg('versions'); loadVersions() }}>Save or open versions</DropdownMenuItem>
              <DropdownMenuItem className="py-2.5 text-[15px]" onSelect={exportJson}>Download design file (.json)</DropdownMenuItem>
              <DropdownMenuItem className="py-2.5 text-[15px]" onSelect={() => jsonIn.current?.click()}>Open a design file</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="pt-2 text-[13px] font-medium text-[#6a756d]">Start from a new look</DropdownMenuLabel>
              {LOOKS.map(lk => <DropdownMenuItem key={lk.id} className="py-2.5 text-[15px]" title={lk.blurb} onSelect={() => { H.replace(lk.make()); setGCur(null); say(`${lk.label} opened. Undo brings your last design back.`) }}>{lk.label}</DropdownMenuItem>)}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="py-2.5 text-[15px] text-[#a33a2b]" onSelect={() => { H.replace(defaultDoc()); setGCur(null); say('Back to the board design. Undo brings your work back.') }}>Start again from the board design</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button className="h-10 gap-1.5 bg-[#1A3324] text-[#f7f3ec] hover:bg-[#244432]"><Download size={16} /><span className="hidden sm:inline">Export</span></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuItem className="py-2.5 text-[15px]" onSelect={() => exportRender(false)}>3D picture (PNG)</DropdownMenuItem>
              <DropdownMenuItem className="py-2.5 text-[15px]" onSelect={() => exportRender(true)}>3D picture, no background (PNG)</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="py-2.5 text-[15px]" disabled={!p} onSelect={exportArt}>Print artwork, 300 dpi with bleed</DropdownMenuItem>
              <DropdownMenuItem className="py-2.5 text-[15px]" disabled={!p} onSelect={exportSpec}>Supplier spec sheet</DropdownMenuItem>
              {!p && <DropdownMenuLabel className="text-[13px] font-normal text-[#6a756d]">Pick a product to export its artwork</DropdownMenuLabel>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* workspace bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#ddd5c6] bg-[#f8f4ec] px-4 py-2">
        <div className="flex rounded-lg border border-[#ddd5c6] bg-white p-0.5" role="tablist" aria-label="View">
          {([['split', <Columns2 size={16} />, 'Split'], ['3d', <Box size={16} />, '3D'], ['2d', <PenTool size={16} />, 'Artwork'], ['spec', <FileText size={16} />, 'Spec sheet']] as [ViewMode, React.ReactNode, string][]).map(([m, ic, t]) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-[14px] font-medium ${mode === m ? 'bg-[#1A3324] text-[#f7f3ec]' : 'text-[#3d4c42] hover:bg-[#f3eee4]'}`}>{ic}<span className={m === 'split' ? 'hidden sm:inline' : ''}>{t}</span></button>
          ))}
        </div>
        {show3d && <div className="flex items-center gap-1">
          <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[14px]" aria-pressed={open} onClick={() => setOpen(o => !o)}><PackageOpen size={16} />{open ? 'Close' : 'Open'}</Button>
          <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[14px]" aria-pressed={spin} onClick={() => setSpin(s => !s)} disabled={focus === 'kit'}><RotateCw size={16} />Turntable</Button>
          <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[14px]" onClick={() => v3d.current?.reframe()}><Crosshair size={16} />Reframe</Button>
        </div>}
        {showArt && p && <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setZoom({ kind: 'out', n: Date.now() })} aria-label="Zoom out"><ZoomOut size={16} /></Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setZoom({ kind: 'in', n: Date.now() })} aria-label="Zoom in"><ZoomIn size={16} /></Button>
          <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[14px]" onClick={() => setZoom({ kind: 'fit', n: Date.now() })}><Maximize size={15} />Fit</Button>
          <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[14px]" onClick={() => setZoom({ kind: 'real', n: Date.now() })} title="Show at true printed size on this screen"><Ruler size={15} />Real size</Button>
          <button className="px-1.5 text-[13px] text-[#2a5a3c] underline underline-offset-2" onClick={() => setDlg('calibrate')}>calibrate</button>
          <label className="ml-1 flex items-center gap-2 text-[14px] text-[#3d4c42]"><Switch checked={guides} onCheckedChange={setGuides} aria-label="Print guides" />Guides</label>
          <span className="ml-1 hidden text-[13px] tabular-nums text-[#6a756d] md:inline">{zoomLabel}</span>
        </div>}
      </div>

      {/* main */}
      <main className="grid min-h-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className={`relative grid min-h-[58vh] ${mode === 'split' ? 'md:grid-cols-2' : ''} lg:min-h-0`}>
          {show3d && <div className="relative min-h-[42vh] border-[#ddd5c6] md:border-r"><View3D ref={v3d} doc={doc} focus={focus} open={open} spin={spin} scene={scene} fontsReady={assets} onPick={k => setFocus(k)} />
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-[#fffdf8]/85 px-3 py-1 text-[13px] font-medium text-[#3d4c42]">{focus === 'kit' ? 'Drag to turn · click a product to edit it' : 'Drag to turn · scroll to zoom'}</div></div>}
          {showArt && (p
            ? <div className="relative min-h-[42vh]"><ArtEditor p={p} selId={selId} setSel={id => { setSel(id); if (id) setTab('design') }} update={update} tool={tool} setTool={setTool} create={create} zoom={zoom} pxPerMm={pxPerMm} guides={guides} tick={assets} onTextEdit={() => { setTab('design'); setTimeout(() => textRef.current?.focus(), 30) }} onZoomLabel={setZoomLabel} /></div>
            : <div className="relative min-h-[42vh]"><KitSheet doc={doc} tick={assets} onPick={setFocus} /></div>)}
          {mode === 'spec' && (p ? <SpecView p={p} tick={assets} /> : <KitSheet doc={doc} tick={assets} onPick={setFocus} />)}
        </div>

        <aside className="min-h-0 overflow-y-auto border-t border-[#ddd5c6] bg-[#fbf8f2] lg:border-l lg:border-t-0" aria-label="Design panel">
          {p ? <>
            <div className="flex gap-1 px-4 pt-3" role="tablist">
              {(['design', 'product'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-10 flex-1 rounded-lg text-[15px] font-medium ${tab === t ? 'bg-[#1A3324] text-[#f7f3ec]' : 'text-[#3d4c42] hover:bg-[#f1ece2]'}`}>{t === 'design' ? 'Design' : 'Product'}</button>)}
            </div>
            {tab === 'design' ? <>
              <ToolRail tool={tool} setTool={t => { setTool(t); if (mode === '3d' || mode === 'spec') setMode('split') }} onImage={() => { replaceImg.current = false; fileIn.current?.click() }} onBarcode={() => { const { x, y } = center(p); add({ id: uid(), name: 'Barcode', type: 'barcode', x, y, rot: 0, op: 1, fin: 'ink', w: 18, h: 7 }) }} onQuick={quick} />
              {sel ? <LayerInspector key={sel.id} p={p} l={sel} update={update} palette={doc.palette} textRef={textRef} onDup={dup} onDel={del} onReplaceImg={() => { replaceImg.current = true; fileIn.current?.click() }} />
                : <p className="border-t border-[#e3dccd] px-4 py-3.5 text-[15px] leading-snug text-[#5b675e]">Click anything on the artwork to change it, or add text, shapes and images with the tools above. Changes show on the 3D model straight away.</p>}
              <LayersPanel p={p} selId={selId} setSel={setSel} update={update} />
            </> : <ProductPanel p={p} update={update} palette={doc.palette} onResetArt={() => { const d0 = defaultDoc().products[p.key]; update(q => { Object.assign(q, { ...d0, layers: d0.layers }) }); setSel(null) }} />}
          </> : <KitPanel doc={doc} setDoc={setKit} palette={doc.palette} setPalette={pl => setKit(d => { d.palette = pl })} scene={scene} setScene={setScene} scenes={SCENES} onSquint={runSquint} goPouch={() => { setFocus('pouch'); setTab('product') }} />}
          <p className="border-t border-[#e3dccd] px-4 py-3 text-[13px] leading-snug text-[#7a857c]">Keys: V select · T text · R rectangle · E circle · L line · arrows nudge · Ctrl+D duplicate · Delete removes · Ctrl+Z undo.</p>
        </aside>
      </main>

      <input ref={fileIn} type="file" accept="image/*" className="hidden" onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={jsonIn} type="file" accept="application/json,.json" className="hidden" onChange={e => { importJson(e.target.files?.[0]); e.target.value = '' }} />

      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 rounded-full bg-[#142019] px-5 py-3 text-[15px] text-[#f7f3ec] shadow-lg">{toast}</div>}

      {/* dialogs */}
      <Dialog open={dlg === 'name'} onOpenChange={o => !o && setDlg(null)}>
        <DialogContent className="max-w-md"><DialogHeader><DialogTitle className="font-serif text-[26px]">Rename this design</DialogTitle></DialogHeader>
          <form onSubmit={e => { e.preventDefault(); setKit(d => { d.name = vName.trim() || d.name }); setDlg(null) }} className="grid gap-3">
            <Input autoFocus className="h-11 text-[16px]" value={vName} onChange={e => setVName(e.target.value)} />
            <Button type="submit" className="h-11 bg-[#1A3324] text-[#f7f3ec]">Rename</Button>
          </form></DialogContent>
      </Dialog>

      <Dialog open={dlg === 'gsave'} onOpenChange={o => !o && !gBusy && setDlg(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="font-serif text-[28px]">Save to the gallery</DialogTitle>
            <DialogDescription className="text-[15px]">Everyone with the link can see it and open a copy. Only you, in this browser, can change or delete it.</DialogDescription></DialogHeader>
          <form className="grid gap-3" onSubmit={e => { e.preventDefault(); saveToGallery(false) }}>
            <label className="grid gap-1.5 text-[14px] font-medium">Your name<Input className="h-11 text-[16px]" value={gNm} onChange={e => setGNm(e.target.value)} maxLength={40} placeholder="e.g. Cherry" autoFocus={!gNm} /></label>
            <label className="grid gap-1.5 text-[14px] font-medium">Name of this draft<Input className="h-11 text-[16px]" value={gTitle} onChange={e => setGTitle(e.target.value)} maxLength={80} autoFocus={!!gNm} /></label>
            <Button type="submit" disabled={gBusy} className="h-11 bg-[#1A3324] text-[#f7f3ec]">{gBusy ? 'Saving…' : gCur ? 'Update my draft' : 'Save to gallery'}</Button>
            {gCur && <Button type="button" variant="outline" disabled={gBusy} className="h-11" onClick={() => saveToGallery(true)}>Save as a new draft</Button>}
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === 'versions'} onOpenChange={o => !o && setDlg(null)}>
        <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle className="font-serif text-[28px]">Versions</DialogTitle><DialogDescription className="text-[15px]">Save where you are now, or open an earlier version. Team versions can be opened by anyone you share this page with.</DialogDescription></DialogHeader>
          <form className="grid gap-3 rounded-xl bg-[#f4efe5] p-3.5 sm:grid-cols-[1fr_auto]" onSubmit={e => { e.preventDefault(); saveVersion() }}>
            <Input className="h-11 bg-white text-[16px]" value={vName} onChange={e => setVName(e.target.value)} placeholder="Version name" aria-label="Version name" />
            <Button type="submit" className="h-11 bg-[#1A3324] text-[#f7f3ec]">{vTeam ? 'Share with team' : 'Save version'}</Button>
            <label className="flex items-center gap-2.5 text-[15px] sm:col-span-2"><Switch checked={vTeam} onCheckedChange={setVTeam} />Share it with the team (David and the board can open it)</label>
          </form>
          {vers.loading && <p className="text-[15px] text-[#6a756d]">Loading versions…</p>}
          {([['team', 'Shared with the team', vers.team], ['mine', 'Only you', vers.mine]] as [string, string, any[]][]).map(([k, t, list]) => (
            <section key={k}><h3 className="mb-2 mt-2 font-serif text-[21px] font-semibold">{t}</h3>
              {!list.length && !vers.loading && <p className="text-[15px] text-[#6a756d]">{k === 'team' ? 'Nothing shared yet.' : 'No saved versions yet.'}</p>}
              <ul className="grid gap-2 sm:grid-cols-2">{list.map(v => (
                <li key={v.id} className="flex gap-3 rounded-xl border border-[#e3dccd] bg-white p-2.5">
                  {v.thumb ? <img src={v.thumb} alt="" className="h-[60px] w-[90px] flex-none rounded-md object-cover" /> : <div className="h-[60px] w-[90px] flex-none rounded-md bg-[#e8e0d1]" />}
                  <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{String(v.name)}</div><div className="text-[13px] text-[#6a756d]">{new Date(Number(v.at)).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
                    <div className="mt-1 flex gap-3"><button className="text-[14px] font-medium text-[#2a5a3c] underline underline-offset-2" onClick={() => openVersion(v)}>Open</button><button className="text-[14px] text-[#a33a2b] underline underline-offset-2" onClick={() => deleteVersion(v, k === 'team')}>Delete</button></div></div>
                </li>))}</ul></section>
          ))}
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === 'squint'} onOpenChange={o => !o && setDlg(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle className="font-serif text-[28px]">Squint test</DialogTitle><DialogDescription className="text-[15px]">How the kit reads as a tiny phone thumbnail, from 2 metres away, and in black and white. Can you still tell the four apart and find the logo?</DialogDescription></DialogHeader>
          <div className="grid gap-4 sm:grid-cols-3">
            {[['Phone thumbnail', 'w-[150px]', ''], ['From 2 metres', 'w-full', 'blur(3px)'], ['Black and white', 'w-full', 'grayscale(1) contrast(1.05)']].map(([t, w, f]) => (
              <figure key={t} className="m-0"><div className="grid h-[170px] place-items-center rounded-lg bg-[#efe9de]"><img src={squint} alt={`Kit render: ${t}`} className={`${w} rounded`} style={{ filter: f }} /></div><figcaption className="mt-1.5 text-[14px] font-medium">{t}</figcaption></figure>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === 'calibrate'} onOpenChange={o => !o && setDlg(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle className="font-serif text-[28px]">Calibrate real size</DialogTitle><DialogDescription className="text-[15px]">Hold a bank card against the screen and drag until the outline matches it. Then "Real size" shows labels at their true printed size.</DialogDescription></DialogHeader>
          <div className="grid place-items-center overflow-hidden py-3"><div className="rounded-[10px] border-2 border-[#1A3324] bg-[#e6dcc8]/40" style={{ width: 85.6 * pxPerMm, height: 53.98 * pxPerMm }} /></div>
          <Slider value={[pxPerMm * 100]} min={200} max={900} step={1} onValueChange={v => setPxPerMm(v[0] / 100)} aria-label="Card size" />
          <Button className="h-11 bg-[#1A3324] text-[#f7f3ec]" onClick={() => { ls.set(LS_CAL, String(pxPerMm)); setDlg(null); setZoom({ kind: 'real', n: Date.now() }) }}>Done</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === 'preview'} onOpenChange={o => !o && setDlg(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle className="font-serif text-[26px]">{preview.title}</DialogTitle><DialogDescription className="text-[15px]">{preview.url ? 'Downloads are off in this view. Right-click the picture (or press and hold on a phone) and choose Save.' : 'Downloads are off in this view. Copy the design file below and paste it into a text file.'}</DialogDescription></DialogHeader>
          {preview.url && <img src={preview.url} alt={preview.title} className="w-full rounded-lg border border-[#e3dccd]" />}
          {preview.text && <><textarea readOnly className="h-48 w-full rounded-md border p-2 font-mono text-[13px]" value={preview.text} /><Button className="h-11" onClick={() => navigator.clipboard.writeText(preview.text!).then(() => say('Copied'), () => say('Copy was blocked: select the text and copy it.'))}>Copy</Button></>}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function KitSheet({ doc, tick, onPick }: { doc: Doc; tick: number; onPick: (k: string) => void }) {
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#e9e3d7] p-4">
      <h2 className="mb-3 font-serif text-[26px] font-semibold leading-tight">All artwork, side by side</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-3">
        {doc.order.map(k => <ArtThumb key={k} p={doc.products[k]} tick={tick} onClick={() => onPick(k)} />)}
      </div>
    </div>
  )
}
function ArtThumb({ p, tick, onClick }: { p: Product; tick: number; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, { W, H } = artSize(p), s = Math.min(440 / W, 300 / H)
    c.width = Math.round(W * s); c.height = Math.round(H * s); const g = c.getContext('2d')!; g.setTransform(s, 0, 0, s, 0, 0); drawArt(g, p, 'color', s, false)
  }, [p, tick])
  return (
    <button onClick={onClick} className="rounded-xl bg-[#fbf8f2] p-3 text-left shadow-sm ring-1 ring-[#ddd5c6] hover:ring-[#1A3324]">
      <div className="grid h-[150px] place-items-center"><canvas ref={ref} className="max-h-[150px] max-w-full rounded shadow" /></div>
      <div className="mt-2 text-[15px] font-medium">{p.name}</div>
      <div className="text-[13px] text-[#6a756d]">Click to edit</div>
    </button>
  )
}
function SpecView({ p, tick }: { p: Product; tick: number }) {
  const [url, setUrl] = useState('')
  useEffect(() => { const t = setTimeout(() => setUrl(drawSpec(p, 0.6).toDataURL('image/png')), 120); return () => clearTimeout(t) }, [p, tick])
  return (
    <div className="absolute inset-0 overflow-auto bg-[#e9e3d7] p-4 md:col-span-2">
      {url && <img src={url} alt={`Supplier spec sheet for ${p.name}`} className="mx-auto w-full max-w-[1200px] rounded-lg shadow-lg" />}
    </div>
  )
}
