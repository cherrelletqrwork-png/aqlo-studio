// Thin wrappers for the artifact page capabilities (downloads, db, user). All optional: the app works without them.
/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { claude?: { use: (n: string) => Promise<any> } } }

export async function use(name: string): Promise<any | null> {
  try { return window.claude ? await window.claude.use(name) : null } catch { return null }
}

export async function save(filename: string, data: Blob | string): Promise<'saved' | 'declined' | 'unavailable'> {
  const d = await use('downloads')
  if (!d) {
    // Outside Claude (e.g. GitHub Pages): a normal browser download
    if (window.claude) return 'unavailable'
    try {
      const blob = typeof data === 'string' ? new Blob([data], { type: filename.endsWith('.json') ? 'application/json' : 'text/plain' }) : data
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = filename
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); return 'saved'
    } catch { return 'unavailable' }
  }
  try { await d.save({ filename, data }); return 'saved' } catch (e: any) { return e?.code === 'declined' ? 'declined' : 'unavailable' }
}

export function dataUrlToBlob(u: string) {
  const [head, b64] = u.split(','), mime = head.slice(5).split(';')[0], bin = atob(b64), arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return new Blob([arr], { type: mime })
}
export const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/png'))
