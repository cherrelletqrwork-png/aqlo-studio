import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Plus, FileUp, RefreshCw, ArrowRight, Copy, Trash2, Pencil } from 'lucide-react'
import { listDrafts, myId, galleryOn, galleryError, type DraftMeta } from '@/lib/gallery'
import { LOOKS } from '@/lib/looks'
import { LOOK_THUMBS } from '@/lib/look-thumbs'

type Props = {
  name: string; setName: (n: string) => void
  currentId: string | null
  onOpen: (d: DraftMeta, asCopy: boolean) => void
  onDelete: (d: DraftMeta) => Promise<boolean>
  onNew: () => void; onImport: () => void; onBack: () => void
  onOpenLook: (id: string) => void
  refreshKey: number
}

const when = (s: string) => {
  const t = new Date(s).getTime(), m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || '?'
const hue = (n: string) => { let h = 0; for (const c of n.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360; return h }
const avatarBg = (n: string) => `hsl(${(hue(n) % 70) + 95} 28% ${30 + (hue(n) % 18)}%)` // stays in the green family

export function Gallery({ name, setName, currentId, onOpen, onDelete, onNew, onImport, onBack, onOpenLook, refreshKey }: Props) {
  const [list, setList] = useState<DraftMeta[] | null>(null)
  const [err, setErr] = useState('')
  const [who, setWho] = useState<string | null>(null)
  const [editName, setEditName] = useState(false), [nm, setNm] = useState(name)
  const [busy, setBusy] = useState<string | null>(null)
  const me = myId()

  const load = async () => {
    if (!galleryOn()) return
    setErr('')
    try { setList(await listDrafts()) } catch (e) { setErr(galleryError(e)); setList(l => l || []) }
  }
  useEffect(() => { load() }, [refreshKey])

  const mine = useMemo(() => (list || []).filter(d => me && d.owner === me), [list, me])
  const others = useMemo(() => (list || []).filter(d => !(me && d.owner === me)), [list, me])
  const designers = useMemo(() => {
    const m = new Map<string, number>(); for (const d of others) m.set(d.designer, (m.get(d.designer) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [others])
  const shown = who ? others.filter(d => d.designer === who) : others

  const Card = ({ d, own }: { d: DraftMeta; own: boolean }) => (
    <li className="group flex flex-col overflow-hidden rounded-2xl bg-[#fffdf8] shadow-[0_1px_0_#e3dccd,0_10px_30px_-18px_rgba(20,32,25,.35)] ring-1 ring-[#e3dccd]">
      <button className="relative block aspect-[3/2] w-full overflow-hidden bg-[#e9e3d7]" onClick={() => onOpen(d, !own)} aria-label={`${own ? 'Open' : 'Open a copy of'} ${d.title}`}>
        {d.thumb ? <img src={d.thumb} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" /> : <div className="grid h-full place-items-center font-serif text-[40px] text-[#b7ad9a]">aqlo</div>}
        {currentId === d.id && <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1A3324] px-2.5 py-1 text-[12px] font-medium text-[#f7f3ec]">Open now</span>}
      </button>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 flex-none place-items-center rounded-full text-[13px] font-semibold text-[#f7f3ec]" style={{ background: avatarBg(d.designer) }}>{initials(d.designer)}</span>
          <div className="min-w-0">
            <div className="truncate text-[16px] font-semibold leading-tight">{d.title}</div>
            <div className="truncate text-[13px] text-[#6a756d]">by {d.designer} · {when(d.updated_at)}</div>
          </div>
        </div>
        <div className="mt-auto flex gap-2 pt-1">
          {own
            ? <>
                <Button className="h-10 flex-1 gap-1.5 bg-[#1A3324] text-[#f7f3ec] hover:bg-[#244432]" onClick={() => onOpen(d, false)}>Open<ArrowRight size={15} /></Button>
                <Button variant="outline" className="h-10 w-10 bg-white p-0 text-[#a33a2b]" aria-label={`Delete ${d.title}`} disabled={busy === d.id}
                  onClick={async () => { if (!confirmDel(d)) return; setBusy(d.id); if (await onDelete(d)) setList(l => (l || []).filter(x => x.id !== d.id)); setBusy(null) }}><Trash2 size={16} /></Button>
              </>
            : <Button variant="outline" className="h-10 flex-1 gap-1.5 bg-white" onClick={() => onOpen(d, true)}><Copy size={15} />Open a copy</Button>}
        </div>
      </div>
    </li>
  )

  return (
    <div className="min-h-[100dvh] bg-[#f4efe5] text-[#142019]">
      <header className="flex flex-wrap items-center gap-3 border-b border-[#ddd5c6] bg-[#fbf8f2] px-4 py-2.5">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-[30px] font-semibold leading-none tracking-tight text-[#1A3324]">aqlo</span>
          <span className="text-[15px] font-medium text-[#5b675e]">studio · gallery</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {editName
            ? <form className="flex gap-1.5" onSubmit={e => { e.preventDefault(); if (nm.trim()) { setName(nm.trim().slice(0, 40)); setEditName(false) } }}>
                <Input autoFocus value={nm} onChange={e => setNm(e.target.value)} className="h-10 w-44 bg-white text-[15px]" aria-label="Your name" maxLength={40} />
                <Button type="submit" className="h-10 bg-[#1A3324] text-[#f7f3ec]">OK</Button>
              </form>
            : name && <button onClick={() => { setNm(name); setEditName(true) }} className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-[14px] ring-1 ring-[#ddd5c6] hover:bg-[#f3eee4]" title="Change your name">
                <span className="grid h-8 w-8 place-items-center rounded-full text-[13px] font-semibold text-[#f7f3ec]" style={{ background: avatarBg(name) }}>{initials(name)}</span>{name}<Pencil size={13} className="text-[#6a756d]" /></button>}
          <Button variant="outline" className="h-10 bg-white" onClick={onBack}>Back to my design</Button>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-[#ddd5c6] bg-[#1A3324] px-5 py-9 text-[#f7f3ec] sm:px-10">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-[340px] w-[340px] rounded-full border-[46px] border-[#2B4A36]/70" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 right-40 h-[260px] w-[260px] rounded-full border-[30px] border-[#c9a85a]/25" />
        <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[#d6bb78]">Pocket Lab · Batch 001</p>
        <h1 className="mt-2 max-w-[18ch] font-serif text-[clamp(34px,6vw,60px)] font-semibold leading-[1.02]">The design wall</h1>
        <p className="mt-3 max-w-[52ch] text-[16px] leading-relaxed text-[#d9e2d6]">Everyone's packaging ideas, saved under their name. Open your own to keep working. Open anyone else's as a copy: their draft never changes.</p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button className="h-11 gap-2 bg-[#f7f3ec] px-5 text-[15px] text-[#1A3324] hover:bg-white" onClick={onNew}><Plus size={17} />Start a new design</Button>
          <Button variant="outline" className="h-11 gap-2 border-[#f7f3ec]/40 bg-transparent px-5 text-[15px] text-[#f7f3ec] hover:bg-[#f7f3ec]/10 hover:text-white" onClick={onImport}><FileUp size={17} />Bring in a design file</Button>
        </div>
      </section>

      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-7 sm:px-8">
        {!galleryOn() && <p className="rounded-xl bg-[#fbeed5] p-4 text-[15px] text-[#6b4a12]">The shared gallery is being set up. Your work still autosaves in this browser.</p>}
        {err && <p role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl bg-[#fbe3dc] p-4 text-[15px] text-[#7a2a1d]">{err}<button className="underline underline-offset-2" onClick={load}>Try again</button></p>}

        <div className="mb-3 flex flex-wrap items-end gap-3">
          <h2 className="font-serif text-[28px] font-semibold leading-none">New looks</h2>
          <span className="text-[14px] text-[#6a756d]">2 Dec · print-ready on stock bottles · always here, open one to edit a copy</span>
        </div>
        <ul className="mb-12 grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-4">
          {LOOKS.map(lk => (
            <li key={lk.id} className="group flex flex-col overflow-hidden rounded-2xl bg-[#fffdf8] shadow-[0_1px_0_#e3dccd,0_10px_30px_-18px_rgba(20,32,25,.35)] ring-1 ring-[#e3dccd]">
              <button className="relative block aspect-[3/2] w-full overflow-hidden bg-[#e9e3d7]" onClick={() => onOpenLook(lk.id)} aria-label={`Open ${lk.label}`}>
                <img src={LOOK_THUMBS[lk.id]} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              </button>
              <div className="flex flex-1 flex-col gap-2 p-3.5">
                <div className="text-[16px] font-semibold leading-tight">{lk.label}</div>
                <p className="text-[13px] leading-snug text-[#5b675e]">{lk.blurb}</p>
                <Button className="mt-auto h-10 gap-1.5 bg-[#1A3324] text-[#f7f3ec] hover:bg-[#244432]" onClick={() => onOpenLook(lk.id)}>Open this look<ArrowRight size={15} /></Button>
              </div>
            </li>
          ))}
        </ul>

        {galleryOn() && <>
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="font-serif text-[28px] font-semibold leading-none">Your drafts</h2>
            <button className="flex items-center gap-1.5 text-[14px] text-[#2a5a3c]" onClick={load}><RefreshCw size={14} />Refresh</button>
          </div>
          {list === null ? <p className="text-[15px] text-[#6a756d]">Loading the gallery…</p>
            : mine.length ? <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-4">{mine.map(d => <Card key={d.id} d={d} own />)}</ul>
              : <p className="max-w-[60ch] text-[15px] leading-relaxed text-[#5b675e]">Nothing saved from this browser yet. In the design screen, press <b>Save to gallery</b> and it shows up here under your name.</p>}

          <div className="mb-3 mt-12 flex flex-wrap items-end gap-3">
            <h2 className="font-serif text-[28px] font-semibold leading-none">Everyone's designs</h2>
            <span className="text-[14px] text-[#6a756d]">{others.length} {others.length === 1 ? 'draft' : 'drafts'}</span>
          </div>
          {designers.length > 1 && <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by designer">
            <button onClick={() => setWho(null)} className={`h-9 flex-none rounded-full px-4 text-[14px] font-medium ring-1 ${!who ? 'bg-[#1A3324] text-[#f7f3ec] ring-[#1A3324]' : 'bg-white ring-[#ddd5c6]'}`}>Everyone</button>
            {designers.map(([n, c]) => <button key={n} onClick={() => setWho(n)} className={`flex h-9 flex-none items-center gap-2 rounded-full pl-1 pr-3.5 text-[14px] font-medium ring-1 ${who === n ? 'bg-[#1A3324] text-[#f7f3ec] ring-[#1A3324]' : 'bg-white ring-[#ddd5c6]'}`}>
              <span className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold text-[#f7f3ec]" style={{ background: avatarBg(n) }}>{initials(n)}</span>{n}<span className="opacity-60">{c}</span></button>)}
          </div>}
          {list !== null && (shown.length
            ? <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-4">{shown.map(d => <Card key={d.id} d={d} own={false} />)}</ul>
            : <p className="text-[15px] text-[#5b675e]">No one else has saved a draft yet. Share the link and theirs will appear here.</p>)}
        </>}
      </main>
    </div>
  )
}

function confirmDel(d: DraftMeta) {
  return window.confirm(`Delete "${d.title}" from the gallery? This can't be undone.`)
}
