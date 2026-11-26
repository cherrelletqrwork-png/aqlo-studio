import { useState, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Slider } from '@/components/ui/slider'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Copy, Eye, EyeOff, Lock, Unlock, Trash2, Italic, GripVertical,
  Type, Square, Circle, Minus, ImagePlus, Barcode, MousePointer2, Sparkles, Plus,
} from 'lucide-react'
import {
  artSize, panels, aquilaSrc, BODY_FIN, FIN_LABEL, BASE_FONTS, SCRIPT_FONTS, MATERIALS, METALS, PRESETS, outside, rescale, C,
  type Doc, type Fin, type MarkStyle, type Layer, type Product, type BodyFin, type Material, type Metal, type TextL,
} from '@/lib/model'
import { measure } from '@/lib/art'
import type { Tool } from './ArtEditor'

type Upd = (fn: (p: Product) => void, merge?: string) => void

export const Label = ({ children }: { children: ReactNode }) => <div className="text-[13px] font-medium text-[#5b675e] mb-1">{children}</div>
export const Sec = ({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) => (
  <section className="border-t border-[#e3dccd] px-4 py-3.5">
    <div className="mb-2.5 flex items-center justify-between"><h3 className="font-serif text-[19px] font-semibold leading-none text-[#142019]">{title}</h3>{right}</div>
    <div className="grid gap-3">{children}</div>
  </section>
)

export function Num({ label, value, onChange, step = 0.5, min, max, unit }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string }) {
  const [txt, setTxt] = useState<string | null>(null)
  return (
    <label className="block">
      <Label>{label}</Label>
      <div className="relative">
        <Input inputMode="decimal" className="h-10 bg-white pr-9 text-[15px] tabular-nums" value={txt ?? String(Math.round(value * 10) / 10)}
          onChange={e => { setTxt(e.target.value); const v = parseFloat(e.target.value); if (!isNaN(v)) onChange(Math.min(max ?? 1e9, Math.max(min ?? -1e9, v))) }}
          onBlur={() => setTxt(null)}
          onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const v = value + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1); onChange(Math.min(max ?? 1e9, Math.max(min ?? -1e9, v))); setTxt(null) } }} />
        {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[#7a857c]">{unit}</span>}
      </div>
    </label>
  )
}

export function ColorField({ label, value, onChange, palette }: { label: string; value: string; onChange: (v: string) => void; palette: string[] }) {
  const [hex, setHex] = useState<string | null>(null)
  return (
    <div>
      <Label>{label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <button className="flex h-10 w-full items-center gap-2.5 rounded-md border border-[#d9d1c1] bg-white px-2.5 text-left text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c99d4a]">
            <span className="h-6 w-6 flex-none rounded-[5px] ring-1 ring-black/15" style={{ background: value }} />
            <span className="tabular-nums uppercase">{value}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[264px] p-3" align="start">
          <div className="mb-2 text-[13px] font-medium text-[#5b675e]">AQLO palette</div>
          <div className="grid grid-cols-6 gap-1.5">
            {palette.map(c => <button key={c} title={c} onClick={() => onChange(c)} className={`h-9 rounded-md ring-1 ring-black/15 ${c.toLowerCase() === value.toLowerCase() ? 'outline outline-2 outline-offset-2 outline-[#c99d4a]' : ''}`} style={{ background: c }} aria-label={`Use ${c}`} />)}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={e => onChange(e.target.value)} className="h-10 w-12 flex-none cursor-pointer rounded border border-[#d9d1c1] bg-white p-1" aria-label="Pick any colour" />
            <Input className="h-10 uppercase tabular-nums" value={hex ?? value} onChange={e => { setHex(e.target.value); if (/^#?[0-9a-f]{6}$/i.test(e.target.value)) onChange(('#' + e.target.value.replace('#', '')).toLowerCase()) }} onBlur={() => setHex(null)} aria-label="Hex code" />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

function Pick<T extends string>({ label, value, onChange, items }: { label: string; value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div>
      <Label>{label}</Label>
      <Select value={value} onValueChange={v => onChange(v as T)}>
        <SelectTrigger className="h-10 bg-white text-[15px]"><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(([v, t]) => <SelectItem key={v} value={v} className="text-[15px]">{t}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  )
}

/* ---------------- tools ---------------- */
export function ToolRail({ tool, setTool, onImage, onBarcode, onQuick }: { tool: Tool; setTool: (t: Tool) => void; onImage: () => void; onBarcode: () => void; onQuick: (k: string) => void }) {
  const tools: [Tool, ReactNode, string, string][] = [['select', <MousePointer2 size={18} />, 'Select and move', 'V'], ['text', <Type size={18} />, 'Add text', 'T'], ['rect', <Square size={18} />, 'Add rectangle', 'R'], ['ellipse', <Circle size={18} />, 'Add circle', 'E'], ['line', <Minus size={18} />, 'Add line', 'L']]
  const [bOpen, setBOpen] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-3 py-2.5">
      {tools.map(([t, ic, name, key]) => (
        <button key={t} onClick={() => setTool(t)} title={`${name} (${key})`} aria-label={name} aria-pressed={tool === t}
          className={`grid h-10 w-10 place-items-center rounded-lg border ${tool === t ? 'border-[#1A3324] bg-[#1A3324] text-[#f7f3ec]' : 'border-[#ddd5c6] bg-white text-[#24372b] hover:bg-[#f3eee4]'}`}>{ic}</button>
      ))}
      <button onClick={onImage} title="Upload an image or logo" aria-label="Upload an image or logo" className="grid h-10 w-10 place-items-center rounded-lg border border-[#ddd5c6] bg-white text-[#24372b] hover:bg-[#f3eee4]"><ImagePlus size={18} /></button>
      <button onClick={onBarcode} title="Add barcode" aria-label="Add barcode" className="grid h-10 w-10 place-items-center rounded-lg border border-[#ddd5c6] bg-white text-[#24372b] hover:bg-[#f3eee4]"><Barcode size={18} /></button>
      <Popover open={bOpen} onOpenChange={setBOpen}>
        <PopoverTrigger asChild><button title="Quick add brand pieces" className="flex h-10 items-center gap-1.5 rounded-lg border border-[#ddd5c6] bg-white px-3 text-[14px] font-medium text-[#24372b] hover:bg-[#f3eee4]"><Sparkles size={16} />Brand</button></PopoverTrigger>
        <PopoverContent className="w-72 p-1.5" align="start">
          {[['logo', '“aqlo” wordmark'], ['logofoil', '“aqlo” in gold foil'], ['script', 'Calligraphy words (gold)'], ['pct', 'Powered by PCT'], ['batch', 'Batch 001'], ['aquila', 'Aquila Bioscience (words)'], ['stamp', 'Aquila stamp'], ['stampgold', 'Aquila stamp in gold foil'], ['stampline', 'Aquila stamp, fine line'], ['stampaq', 'Aquila stamp, Aquila colours'], ['size', 'Size line (50 ml · 1.7 fl oz)'], ['ingred', 'Ingredients box (placeholder)']].map(([k, t]) =>
            <button key={k} onClick={() => { onQuick(k); setBOpen(false) }} className="block w-full rounded-md px-3 py-2.5 text-left text-[15px] hover:bg-[#f3eee4]">{t}</button>)}
        </PopoverContent>
      </Popover>
    </div>
  )
}

/* ---------------- layers ---------------- */
const ICON: Record<Layer['type'], ReactNode> = { text: <Type size={15} />, rect: <Square size={15} />, ellipse: <Circle size={15} />, line: <Minus size={15} />, image: <ImagePlus size={15} />, barcode: <Barcode size={15} /> }
export function LayersPanel({ p, selId, setSel, update }: { p: Product; selId: string | null; setSel: (id: string | null) => void; update: Upd }) {
  const [dragId, setDragId] = useState<string | null>(null)
  const rows = [...p.layers].reverse()
  return (
    <Sec title="Layers" right={<span className="text-[13px] text-[#7a857c]">Top layer first</span>}>
      <ul className="grid gap-1" role="listbox" aria-label="Layers">
        {rows.map(l => (
          <li key={l.id} draggable onDragStart={() => setDragId(l.id)} onDragOver={e => e.preventDefault()}
            onDrop={() => { if (!dragId || dragId === l.id) return; update(q => { const from = q.layers.findIndex(z => z.id === dragId), item = q.layers.splice(from, 1)[0], to = q.layers.findIndex(z => z.id === l.id); q.layers.splice(to + 1, 0, item) }); setDragId(null) }}
            className={`group flex min-h-[44px] items-center gap-2 rounded-lg px-2 ${selId === l.id ? 'bg-[#1A3324] text-[#f7f3ec]' : 'hover:bg-[#f1ece2]'}`}>
            <GripVertical size={14} className="flex-none cursor-grab opacity-40" aria-hidden />
            <button className="flex min-h-[44px] flex-1 items-center gap-2 text-left text-[14px]" onClick={() => setSel(l.id)} role="option" aria-selected={selId === l.id}>
              <span className="flex-none opacity-70">{ICON[l.type]}</span>
              <span className={`truncate ${l.hid ? 'opacity-45' : ''}`}>{l.name}</span>
              {l.fin !== 'ink' && <span className={`ml-auto flex-none rounded-full px-2 py-0.5 text-[12px] ${selId === l.id ? 'bg-white/15' : 'bg-[#efe6d2] text-[#6f5523]'}`}>{FIN_LABEL[l.fin].split(' ')[0]}</span>}
            </button>
            <button aria-label={l.hid ? 'Show layer' : 'Hide layer'} className="grid h-9 w-8 place-items-center opacity-70 hover:opacity-100" onClick={() => update(q => { const z = q.layers.find(z => z.id === l.id)!; z.hid = !z.hid })}>{l.hid ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            <button aria-label={l.lock ? 'Unlock layer' : 'Lock layer'} className="grid h-9 w-8 place-items-center opacity-70 hover:opacity-100" onClick={() => update(q => { const z = q.layers.find(z => z.id === l.id)!; z.lock = !z.lock })}>{l.lock ? <Lock size={15} /> : <Unlock size={15} />}</button>
          </li>
        ))}
        {!rows.length && <li className="text-[14px] text-[#6a756d]">No layers yet. Add text or a shape with the tools above.</li>}
      </ul>
    </Sec>
  )
}

/* ---------------- layer inspector ---------------- */
export function LayerInspector({ p, l, update, palette, textRef, onDup, onDel, onReplaceImg }: { p: Product; l: Layer; update: Upd; palette: string[]; textRef: React.RefObject<HTMLTextAreaElement | null>; onDup: () => void; onDel: () => void; onReplaceImg: () => void }) {
  const set = (patch: Record<string, unknown>, merge?: string) => update(q => { Object.assign(q.layers.find(z => z.id === l.id)!, patch) }, merge)
  const { W, H } = artSize(p), m = measure(l)
  const order = (dir: number) => update(q => { const i = q.layers.findIndex(z => z.id === l.id), j = Math.max(0, Math.min(q.layers.length - 1, i + dir)); const [it] = q.layers.splice(i, 1); q.layers.splice(j, 0, it) })
  const wrap = p.kind === 'tube' || p.kind === 'mist'
  return (
    <>
      <Sec title={l.type === 'text' ? 'Text' : l.type === 'image' ? 'Image' : l.type === 'barcode' ? 'Barcode' : l.type === 'line' ? 'Line' : 'Shape'}
        right={<div className="flex gap-1">
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => order(1)} aria-label="Bring forward" title="Bring forward"><ArrowUp size={16} /></Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => order(-1)} aria-label="Send backward" title="Send backward"><ArrowDown size={16} /></Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onDup} aria-label="Duplicate" title="Duplicate (Ctrl+D)"><Copy size={16} /></Button>
          <Button variant="ghost" size="icon" className="h-9 w-9 text-[#a33a2b]" onClick={onDel} aria-label="Delete" title="Delete"><Trash2 size={16} /></Button>
        </div>}>
        <label className="block"><Label>Layer name</Label><Input className="h-10 bg-white text-[15px]" value={l.name} onChange={e => set({ name: e.target.value }, 'name' + l.id)} /></label>
        {l.type === 'text' && <TextFields l={l} set={set} palette={palette} textRef={textRef} />}
        {(l.type === 'rect' || l.type === 'ellipse') && <>
          <div className="grid grid-cols-2 gap-2.5"><Num label="Width" unit="mm" value={l.w} min={0.5} onChange={v => set({ w: v }, 'w' + l.id)} /><Num label="Height" unit="mm" value={l.h} min={0.5} onChange={v => set({ h: v }, 'h' + l.id)} /></div>
          {l.type === 'rect' && <Num label="Corner radius" unit="mm" value={l.rad} min={0} onChange={v => set({ rad: v }, 'rad' + l.id)} />}
          <ColorField label="Fill" value={l.fill === 'transparent' ? '#ffffff' : l.fill} onChange={v => set({ fill: v }, 'fill' + l.id)} palette={palette} />
          <div className="grid grid-cols-2 gap-2.5"><ColorField label="Outline" value={l.stroke} onChange={v => set({ stroke: v }, 'st' + l.id)} palette={palette} /><Num label="Outline width" unit="mm" value={l.sw} min={0} step={0.1} onChange={v => set({ sw: v }, 'sw' + l.id)} /></div>
          <button className="text-left text-[14px] font-medium text-[#2a5a3c] underline underline-offset-2" onClick={() => set({ fill: l.fill === 'transparent' ? '#e6dcc8' : 'transparent' })}>{l.fill === 'transparent' ? 'Add fill' : 'Remove fill (outline only)'}</button>
        </>}
        {l.type === 'line' && <>
          <div className="grid grid-cols-2 gap-2.5"><Num label="Length" unit="mm" value={l.w} min={1} onChange={v => set({ w: v }, 'w' + l.id)} /><Num label="Thickness" unit="mm" value={l.sw} min={0.1} step={0.1} onChange={v => set({ sw: v }, 'sw' + l.id)} /></div>
          <ColorField label="Colour" value={l.col} onChange={v => set({ col: v }, 'col' + l.id)} palette={palette} />
        </>}
        {(l.type === 'image' || l.type === 'barcode') && <div className="grid grid-cols-2 gap-2.5">
          <Num label="Width" unit="mm" value={l.w} min={1} onChange={v => set(l.type === 'image' ? { w: v, h: (l.h * v) / l.w } : { w: v }, 'w' + l.id)} />
          <Num label="Height" unit="mm" value={l.h} min={1} onChange={v => set(l.type === 'image' ? { h: v, w: (l.w * v) / l.h } : { h: v }, 'h' + l.id)} />
        </div>}
        {l.type === 'image' && l.mark && <>
          <Pick<MarkStyle> label="Aquila stamp style" value={l.mark.style} onChange={v => set({ mark: { ...l.mark!, style: v }, src: aquilaSrc(v, l.mark!.col), name: v === 'aquila' ? 'Aquila stamp · Aquila colours' : 'Aquila stamp' })} items={[['solid', 'Solid stamp (board pick)'], ['line', 'Fine line'], ['aquila', 'Aquila colours (teal and blue)']]} />
          {l.mark.style !== 'aquila' && <ColorField label="Stamp colour" value={l.mark.col} onChange={v => set({ mark: { ...l.mark!, col: v }, src: aquilaSrc(l.mark!.style, v) }, 'mk' + l.id)} palette={palette} />}
          <p className="text-[13px] leading-snug text-[#6a756d]">For a metal look, pick Gold foil under Finish below.</p>
        </>}
        {l.type === 'image' && !l.mark && <Button variant="outline" className="h-10" onClick={onReplaceImg}>Replace image</Button>}
      </Sec>
      <Sec title="Finish">
        <Pick<Fin> label="How it's printed" value={l.fin} onChange={v => set({ fin: v })} items={Object.entries(FIN_LABEL) as [Fin, string][]} />
        <p className="text-[13px] leading-snug text-[#6a756d]">Foil shows as real metal in 3D. Emboss raises the shape. Spot gloss makes it shiny on a matte body.</p>
      </Sec>
      <Sec title="Position">
        <div className="grid grid-cols-2 gap-2.5">
          <Num label="Across (X)" unit="mm" value={l.x} onChange={v => set({ x: v }, 'x' + l.id)} />
          <Num label="Down (Y)" unit="mm" value={l.y} onChange={v => set({ y: v }, 'y' + l.id)} />
          <Num label="Rotation" unit="°" value={l.rot} step={1} onChange={v => set({ rot: v }, 'r' + l.id)} />
          <div><Label>Opacity · {Math.round(l.op * 100)}%</Label><Slider className="mt-3.5" value={[l.op * 100]} min={0} max={100} step={1} onValueChange={v => set({ op: v[0] / 100 }, 'op' + l.id)} aria-label="Opacity" /></div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {wrap && <Button variant="outline" className="h-10" onClick={() => set({ x: W / 4 })}>Centre on front</Button>}
          {wrap && <Button variant="outline" className="h-10" onClick={() => set({ x: (3 * W) / 4 })}>Centre on back</Button>}
          {p.kind !== 'wipes' && <Button variant="outline" className="h-10" onClick={() => set({ y: H / 2 })}>Centre down</Button>}
          {(p.kind === 'wipes' || p.kind === 'pouch') && panels(p).map(q => <Button key={q.key} variant="outline" className="h-10" onClick={() => set({ x: q.x + q.w / 2, y: q.y + q.h / 2 })}>Move to {q.name.toLowerCase()}</Button>)}
        </div>
        <p className="text-[13px] text-[#6a756d] tabular-nums">Size on pack: {m.w.toFixed(1)} × {m.h.toFixed(1)} mm</p>
      </Sec>
    </>
  )
}

function TextFields({ l, set, palette, textRef }: { l: TextL; set: (p: Record<string, unknown>, m?: string) => void; palette: string[]; textRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const small = l.size < 4.5
  return (
    <>
      <label className="block"><Label>Words</Label><Textarea ref={textRef} rows={Math.min(5, l.text.split('\n').length + 1)} className="bg-white text-[15px]" value={l.text} onChange={e => set({ text: e.target.value }, 'txt' + l.id)} /></label>
      <div>
        <Label>Font</Label>
        <Select value={l.font} onValueChange={v => set(SCRIPT_FONTS.includes(v) ? { font: v, wt: 400, it: false, size: Math.max(l.size, 16) } : { font: v })}>
          <SelectTrigger className="h-10 bg-white text-[15px]" style={{ fontFamily: `"${l.font}"` }}><SelectValue /></SelectTrigger>
          <SelectContent className="max-h-[360px]">
            <SelectGroup><SelectLabel className="text-[12px] uppercase tracking-wider text-[#7a857c]">Calligraphy</SelectLabel>
              {SCRIPT_FONTS.map(f => <SelectItem key={f} value={f} className="text-[22px]" style={{ fontFamily: `"${f}"` }}>{f}</SelectItem>)}</SelectGroup>
            <SelectGroup><SelectLabel className="text-[12px] uppercase tracking-wider text-[#7a857c]">Everyday</SelectLabel>
              {BASE_FONTS.map(f => <SelectItem key={f} value={f} className="text-[16px]" style={{ fontFamily: `"${f}"` }}>{f}</SelectItem>)}</SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Num label="Size" unit="pt" value={l.size} min={2} step={0.5} onChange={v => set({ size: v }, 'sz' + l.id)} />
        <Pick label="Weight" value={String(l.wt)} onChange={v => set({ wt: Number(v) })} items={[['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold'], ['800', 'Extra bold']]} />
      </div>
      {small && <p className="rounded-md bg-[#fbf0dd] px-3 py-2 text-[13px] text-[#6f5523]">Under 4.5 pt is hard to read once printed. Many suppliers ask for 6 pt or more.</p>}
      <div className="flex items-end gap-2.5">
        <div><Label>Align</Label>
          <ToggleGroup type="single" value={l.al} onValueChange={v => v && set({ al: v })} className="justify-start">
            <ToggleGroupItem value="left" aria-label="Align left" className="h-10 w-10"><AlignLeft size={16} /></ToggleGroupItem>
            <ToggleGroupItem value="center" aria-label="Align centre" className="h-10 w-10"><AlignCenter size={16} /></ToggleGroupItem>
            <ToggleGroupItem value="right" aria-label="Align right" className="h-10 w-10"><AlignRight size={16} /></ToggleGroupItem>
          </ToggleGroup></div>
        <button aria-pressed={!!l.it} aria-label="Italic" onClick={() => set({ it: !l.it })} className={`grid h-10 w-10 place-items-center rounded-md border ${l.it ? 'border-[#1A3324] bg-[#1A3324] text-white' : 'border-[#d9d1c1] bg-white'}`}><Italic size={16} /></button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Letter spacing · {l.tr}</Label><Slider className="mt-3.5" value={[l.tr]} min={-60} max={400} step={5} onValueChange={v => set({ tr: v[0] }, 'tr' + l.id)} aria-label="Letter spacing" /></div>
        <div><Label>Line height · {l.lh.toFixed(2)}</Label><Slider className="mt-3.5" value={[l.lh * 100]} min={70} max={220} step={2} onValueChange={v => set({ lh: v[0] / 100 }, 'lh' + l.id)} aria-label="Line height" /></div>
      </div>
      <ColorField label="Colour" value={l.col} onChange={v => set({ col: v }, 'col' + l.id)} palette={palette} />
    </>
  )
}

/* ---------------- product ---------------- */
export function ProductPanel({ p, update, palette, onResetArt }: { p: Product; update: Upd; palette: string[]; onResetArt: () => void }) {
  const { W, H } = artSize(p), d = p.dims
  const resize = (fn: (q: Product) => void) => update(q => { const old = artSize(q); fn(q); rescale(q, old) })
  const finItems = (Object.keys(BODY_FIN) as BodyFin[]).filter(k => k !== 'frosted' || p.kind === 'mist').map(k => [k, BODY_FIN[k].label] as [BodyFin, string])
  return (
    <>
      <Sec title="Product">
        <label className="block"><Label>Product name</Label><Input className="h-10 bg-white text-[15px]" value={p.name} onChange={e => update(q => { q.name = e.target.value }, 'pname')} /></label>
        <Pick label="Size" value={p.preset} onChange={v => resize(q => { q.preset = v; q.dims = { ...PRESETS[q.kind].find(x => x.id === v)!.dims } })} items={[...PRESETS[p.kind].map(x => [x.id, x.label] as [string, string]), ...(p.preset === 'custom' ? [['custom', 'Custom size'] as [string, string]] : [])]} />
        <div className="grid grid-cols-3 gap-2">
          {p.kind === 'tube' && <><Num label="Width Ø" unit="mm" value={d.D!} min={15} max={60} onChange={v => resize(q => { q.preset = 'custom'; q.dims.D = v })} /><Num label="Length" unit="mm" value={d.L!} min={60} max={220} onChange={v => resize(q => { q.preset = 'custom'; q.dims.L = v })} /></>}
          {p.kind === 'mist' && <><Num label="Width Ø" unit="mm" value={d.D!} min={20} max={60} onChange={v => resize(q => { q.preset = 'custom'; q.dims.D = v })} /><Num label="Body height" unit="mm" value={d.H!} min={40} max={200} onChange={v => resize(q => { q.preset = 'custom'; q.dims.H = v })} /></>}
          {(p.kind === 'wipes' || p.kind === 'pouch') && <><Num label={p.kind === 'wipes' ? 'Length' : 'Width'} unit="mm" value={d.W!} min={40} max={400} onChange={v => resize(q => { q.preset = 'custom'; q.dims.W = v })} /><Num label={p.kind === 'wipes' ? 'Width' : 'Height'} unit="mm" value={d.H!} min={30} max={300} onChange={v => resize(q => { q.preset = 'custom'; q.dims.H = v })} /><Num label={p.kind === 'wipes' ? 'Thickness' : 'Depth'} unit="mm" value={d.T!} min={5} max={150} onChange={v => resize(q => { q.preset = 'custom'; q.dims.T = v })} /></>}
        </div>
        <p className="text-[13px] text-[#6a756d] tabular-nums">Print area {W.toFixed(1)} × {H.toFixed(1)} mm, plus 3 mm bleed. Sizes are typical stock sizes: confirm with the supplier.</p>
      </Sec>
      <Sec title="Colour and finish">
        <ColorField label={p.kind === 'pouch' ? 'Fabric colour' : 'Base colour'} value={p.colors.body} onChange={v => update(q => { q.colors.body = v }, 'cb')} palette={palette} />
        {p.kind !== 'pouch' && <ColorField label={p.kind === 'wipes' ? 'Lid colour' : p.kind === 'mist' ? 'Over-cap colour' : 'Cap colour'} value={p.colors.cap} onChange={v => update(q => { q.colors.cap = v }, 'cc')} palette={palette} />}
        <Pick<BodyFin> label={p.kind === 'pouch' ? 'Surface' : 'Body finish'} value={p.bodyFin} onChange={v => update(q => { q.bodyFin = v })} items={finItems} />
        {p.kind !== 'pouch' && <Pick<BodyFin> label={p.kind === 'mist' ? 'Over-cap (gloss and frosted are see-through)' : p.kind === 'wipes' ? 'Lid finish' : 'Cap finish'} value={p.capFin} onChange={v => update(q => { q.capFin = v })} items={(Object.keys(BODY_FIN) as BodyFin[]).map(k => [k, BODY_FIN[k].label])} />}
        {p.kind === 'pouch' && <Pick<Material> label="Material" value={p.material} onChange={v => update(q => { q.material = v })} items={Object.entries(MATERIALS) as [Material, string][]} />}
        {(p.kind === 'pouch' || p.kind === 'mist') && <Pick<Metal> label={p.kind === 'pouch' ? 'Zip metal' : 'Collar metal'} value={p.metal} onChange={v => update(q => { q.metal = v })} items={(Object.keys(METALS) as Metal[]).map(k => [k, METALS[k].label])} />}
      </Sec>
      <Sec title="Artwork">
        <Button variant="outline" className="h-10" onClick={onResetArt}>Reset to the board's design</Button>
      </Sec>
    </>
  )
}

/* ---------------- kit ---------------- */
interface Placed { key: string; x: number; y: number; w: number; h: number; col: string }
export function fitCheck(doc: Doc) {
  const pouch = doc.products.pouch, d = pouch.dims
  const Wi = d.W! - 16, Hi = d.H! - 20, Ti = d.T! - 6
  const items = doc.order.filter(k => k !== 'pouch').map(k => ({ key: k, ...outside(doc.products[k]), col: doc.products[k].colors.body === C.cream ? doc.products[k].colors.cap : doc.products[k].colors.body }))
    .sort((a, b) => b.len - a.len)
  const layers: { rows: { y: number; h: number; x: number }[]; placed: Placed[]; thk: number }[] = []
  const tooLong = items.filter(i => i.len > Wi)
  for (const it of items) {
    let done = false
    for (const L of layers) {
      for (const r of L.rows) if (r.x + it.len <= Wi && it.wid <= r.h + 0.01) { L.placed.push({ key: it.key, x: r.x, y: r.y, w: it.len, h: it.wid, col: it.col }); r.x += it.len + 3; L.thk = Math.max(L.thk, it.thk); done = true; break }
      if (done) break
      const y = L.rows.reduce((s, r) => s + r.h + 3, 0)
      if (y + it.wid <= Hi) { L.rows.push({ y, h: it.wid, x: it.len + 3 }); L.placed.push({ key: it.key, x: 0, y, w: it.len, h: it.wid, col: it.col }); L.thk = Math.max(L.thk, it.thk); done = true; break }
    }
    if (!done) layers.push({ rows: [{ y: 0, h: it.wid, x: it.len + 3 }], placed: [{ key: it.key, x: 0, y: 0, w: it.len, h: it.wid, col: it.col }], thk: it.thk })
  }
  const thk = layers.reduce((s, L) => s + L.thk, 0)
  const ok = !tooLong.length && thk <= Ti
  return { ok, layers, Wi, Hi, Ti, thk, tooLong }
}

export function KitPanel({ doc, setDoc, palette, setPalette, scene, setScene, scenes, onSquint, goPouch }: { doc: Doc; setDoc: (fn: (d: Doc) => void) => void; palette: string[]; setPalette: (p: string[]) => void; scene: string; setScene: (s: string) => void; scenes: Record<string, { label: string }>; onSquint: () => void; goPouch: () => void }) {
  const fc = fitCheck(doc)
  const family = () => setDoc(d => {
    const fam: Record<string, string> = { wipes: C.wipes, wash: C.wash, mist: C.mist, gel: C.gel }
    for (const [k, col] of Object.entries(fam)) {
      const p = d.products[k]
      if (k === 'wipes') { p.colors.cap = col; p.layers.forEach(l => { if (l.type === 'rect' && /band/i.test(l.name)) l.fill = col }) }
      else { p.colors.body = col; p.colors.cap = k === 'mist' ? '#ffffff' : col }
    }
  })
  const [newCol, setNewCol] = useState('#b08d57')
  return (
    <>
      <Sec title="Scene">
        <Pick label="Backdrop" value={scene} onChange={setScene} items={Object.entries(scenes).map(([k, v]) => [k, v.label])} />
        <Button variant="outline" className="h-10" onClick={onSquint}>Run the squint test</Button>
        <p className="text-[13px] leading-snug text-[#6a756d]">Shows the kit as small and blurry as a phone thumbnail or a shelf 2 m away. If you can't tell the four apart, the colours need more contrast.</p>
      </Sec>
      <Sec title="Will it fit the pouch?">
        <div className={`rounded-lg px-3 py-2.5 text-[15px] font-medium ${fc.ok ? 'bg-[#e3efe3] text-[#1d4a2c]' : 'bg-[#f8e3dc] text-[#7d2e1c]'}`}>
          {fc.tooLong.length ? `Too long: ${fc.tooLong.map(t => doc.products[t.key].name).join(', ')} won't lie flat inside ${fc.Wi} mm.`
            : fc.ok ? `Fits in ${fc.layers.length} layer${fc.layers.length > 1 ? 's' : ''}, with ${Math.round(fc.Ti - fc.thk)} mm of depth spare.` : `Too tight: needs about ${Math.round(fc.thk - fc.Ti)} mm more depth, or a bigger pouch.`}
        </div>
        {fc.layers.map((L, i) => (
          <figure key={i} className="m-0">
            <svg viewBox={`-4 -4 ${fc.Wi + 8} ${fc.Hi + 8}`} className="w-full rounded-md bg-[#163021]" role="img" aria-label={`Layer ${i + 1} of the pouch, seen from above`}>
              <rect x={0} y={0} width={fc.Wi} height={fc.Hi} fill="none" stroke="#d6b26a" strokeDasharray="3 3" strokeWidth={0.8} />
              {L.placed.map(pl => <g key={pl.key}><rect x={pl.x} y={pl.y} width={pl.w} height={pl.h} rx={3} fill={pl.col} stroke="#f7f3ec" strokeWidth={0.8} /><text x={pl.x + pl.w / 2} y={pl.y + pl.h / 2} fill="#f7f3ec" fontSize={8} textAnchor="middle" dominantBaseline="middle" fontFamily="Hanken Grotesk">{doc.products[pl.key].name}</text></g>)}
            </svg>
            <figcaption className="mt-1 text-[13px] text-[#6a756d]">Layer {i + 1} from above · inside space {fc.Wi} × {fc.Hi} mm</figcaption>
          </figure>
        ))}
        <p className="text-[13px] leading-snug text-[#6a756d]">A rough check: items lie flat, with room left for seams and the zip. Change sizes on each product, or <button className="font-medium text-[#2a5a3c] underline underline-offset-2" onClick={goPouch}>resize the pouch</button>.</p>
      </Sec>
      <Sec title="Colours">
        <Button className="h-10 bg-[#1A3324] text-[#f7f3ec] hover:bg-[#244432]" onClick={family}>Apply the green family (dark to light)</Button>
        <div>
          <Label>Palette · used in every colour picker</Label>
          <div className="grid grid-cols-6 gap-1.5">
            {palette.map((c, i) => <button key={c + i} title={`Remove ${c}`} aria-label={`Remove ${c} from palette`} onClick={() => setPalette(palette.filter((_, j) => j !== i))} className="h-9 rounded-md ring-1 ring-black/15" style={{ background: c }} />)}
          </div>
          <div className="mt-2 flex gap-2"><input type="color" value={newCol} onChange={e => setNewCol(e.target.value)} className="h-10 w-12 rounded border border-[#d9d1c1] bg-white p-1" aria-label="New palette colour" /><Button variant="outline" className="h-10" onClick={() => setPalette([...palette, newCol])}><Plus size={16} className="mr-1" />Add colour</Button></div>
          <p className="mt-1.5 text-[13px] text-[#6a756d]">Click a swatch to remove it.</p>
        </div>
      </Sec>
    </>
  )
}
