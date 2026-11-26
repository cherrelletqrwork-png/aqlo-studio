// Shared design gallery, stored in a Supabase database (see supabase-setup.sql in the repo).
// Everyone can read every draft. Row-level security lets each browser change only its own drafts:
// each browser gets an anonymous Supabase sign-in the first time it saves.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { GALLERY_URL, GALLERY_KEY } from './gallery-config'

export type DraftMeta = { id: string; owner: string; designer: string; title: string; thumb: string | null; updated_at: string; created_at: string }
export type Draft = DraftMeta & { doc: any }

const LS_SESSION = 'aqlo-gallery-session'
const base = GALLERY_URL.replace(/\/+$/, '')
export const galleryOn = () => !!(base && GALLERY_KEY)

type Session = { access_token: string; refresh_token: string; expires_at: number; uid: string }
const readSession = (): Session | null => { try { const s = localStorage.getItem(LS_SESSION); return s ? JSON.parse(s) : null } catch { return null } }
const writeSession = (s: Session | null) => { try { s ? localStorage.setItem(LS_SESSION, JSON.stringify(s)) : localStorage.removeItem(LS_SESSION) } catch { /* private mode */ } }
const toSession = (r: any): Session => ({ access_token: r.access_token, refresh_token: r.refresh_token, expires_at: Date.now() + (Number(r.expires_in) || 3600) * 1000, uid: r.user?.id })

/** The id this browser saves drafts under, if it has saved before. */
export const myId = () => readSession()?.uid || null

async function call(path: string, init: RequestInit = {}, token?: string) {
  const r = await fetch(base + path, { ...init, headers: { apikey: GALLERY_KEY, ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json', ...(init.headers || {}) } })
  const text = await r.text(); let body: any = null
  try { body = text ? JSON.parse(text) : null } catch { body = text }
  if (!r.ok) { const e: any = new Error(body?.message || body?.msg || body?.error_description || 'HTTP ' + r.status); e.status = r.status; e.body = body; throw e }
  return body
}

let pending: Promise<Session> | null = null
async function session(): Promise<Session> {
  if (pending) return pending
  pending = (async () => {
    const s = readSession()
    if (s && s.expires_at - Date.now() > 60_000) return s
    if (s?.refresh_token) {
      try { const n = toSession(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh_token }) })); writeSession(n); return n }
      catch (e: any) { if (e.status && e.status < 500) throw Object.assign(new Error('signed-out'), { code: 'lost' }); throw e }
    }
    const n = toSession(await call('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ data: {}, gotrue_meta_security: {} }) }))
    if (!n.uid) throw new Error('No user id from sign-in')
    writeSession(n); return n
  })()
  try { return await pending } finally { pending = null }
}
const authed = async () => (readSession() ? (await session()).access_token : undefined)

const META = 'id,owner,designer,title,thumb,updated_at,created_at'

export async function listDrafts(): Promise<DraftMeta[]> {
  return call(`/rest/v1/drafts?select=${META}&order=updated_at.desc&limit=300`, {}, await authed().catch(() => undefined))
}
export async function getDraft(id: string): Promise<Draft | null> {
  const r = await call(`/rest/v1/drafts?select=*&id=eq.${encodeURIComponent(id)}`, {}, await authed().catch(() => undefined))
  return r?.[0] || null
}
export async function createDraft(f: { designer: string; title: string; doc: any; thumb: string | null }): Promise<DraftMeta> {
  const s = await session()
  const r = await call(`/rest/v1/drafts?select=${META}`, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ...f, owner: s.uid }) }, s.access_token)
  return r[0]
}
export async function updateDraft(id: string, f: Partial<{ designer: string; title: string; doc: any; thumb: string | null }>): Promise<DraftMeta | null> {
  const s = await session()
  const r = await call(`/rest/v1/drafts?id=eq.${encodeURIComponent(id)}&select=${META}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ...f, updated_at: new Date().toISOString() }) }, s.access_token)
  return r?.[0] || null // null: not yours (row-level security filtered it out)
}
export async function deleteDraft(id: string) {
  const s = await session()
  await call(`/rest/v1/drafts?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }, s.access_token)
}

/** Friendly words for a failed call. */
export function galleryError(e: any): string {
  if (e?.code === 'lost') return 'This browser lost its gallery sign-in, so it can no longer change its old drafts. Save as a new draft instead.'
  if (e?.status === 422 && /anonymous/i.test(e?.message || '')) return 'The gallery is not fully set up yet (anonymous sign-ins are off).'
  if (e?.status === 429) return 'Too many saves in a short time. Wait a minute and try again.'
  if (e?.status === 404 || /relation .* does not exist/i.test(e?.message || '')) return 'The gallery is not fully set up yet (the drafts table is missing).'
  if (/check constraint/i.test(e?.message || '')) return 'That design is too big to save to the gallery. Try smaller uploaded images.'
  if (e instanceof TypeError) return "The gallery couldn't be reached. Check your internet and try again."
  return 'Something went wrong with the gallery: ' + (e?.message || 'unknown error')
}
