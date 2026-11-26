import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Studio } from '@/lib/scene'
import type { Doc, Product } from '@/lib/model'

export interface View3DHandle { snapshot: (w: number, h: number, transparent: boolean) => string; reframe: () => void }
interface Props { doc: Doc; focus: string; open: boolean; spin: boolean; scene: string; fontsReady: number; onPick: (k: string) => void }

export const View3D = forwardRef<View3DHandle, Props>(function View3D({ doc, focus, open, spin, scene, fontsReady, onPick }, ref) {
  const el = useRef<HTMLDivElement>(null), st = useRef<Studio | null>(null)
  const prev = useRef<Record<string, Product>>({}), pending = useRef<{ dirty: Set<string> | 'all' } | null>(null), raf = useRef(0)
  const live = useRef({ doc, focus }); live.current = { doc, focus }
  const [err, setErr] = useState('')

  useEffect(() => {
    try { st.current = new Studio(el.current!) } catch (e) { setErr('3D needs WebGL, which this browser or device has turned off.'); return }
    pending.current = { dirty: 'all' }; flush()
    return () => { st.current?.dispose(); st.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const flush = () => {
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      const s = st.current, pd = pending.current; if (!s || !pd) return
      pending.current = null
      s.sync(live.current.doc, live.current.focus, pd.dirty)
      prev.current = { ...live.current.doc.products }
    })
  }
  useEffect(() => {
    const dirty = new Set<string>()
    for (const k of doc.order) if (prev.current[k] !== doc.products[k]) dirty.add(k)
    const cur = pending.current?.dirty
    pending.current = { dirty: cur === 'all' ? 'all' : new Set([...(cur || []), ...dirty]) }
    flush()
  }, [doc, focus]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fontsReady) { pending.current = { dirty: 'all' }; flush() } }, [fontsReady]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (st.current) { st.current.open = open ? 1 : 0; st.current.wake(2500) } }, [open])
  useEffect(() => { if (st.current) st.current.spin = spin }, [spin])
  useEffect(() => { st.current?.setScene(scene) }, [scene])

  useImperativeHandle(ref, () => ({
    snapshot: (w, h, t) => st.current ? st.current.snapshot(w, h, t) : '',
    reframe: () => st.current?.frameView(),
  }))

  const downAt = useRef<[number, number] | null>(null)
  return (
    <div className="absolute inset-0">
      <div ref={el} className="absolute inset-0 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full touch-none"
        onPointerDown={e => { downAt.current = [e.clientX, e.clientY] }}
        onPointerUp={e => {
          const d = downAt.current; downAt.current = null
          if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 4 || !st.current) return
          const k = st.current.pick(e.clientX, e.clientY); if (k && live.current.focus === 'kit') onPick(k)
        }} />
      {err && <div className="absolute inset-0 grid place-items-center p-6 text-center text-[15px] text-[#3d4c42]">{err}</div>}
    </div>
  )
})
