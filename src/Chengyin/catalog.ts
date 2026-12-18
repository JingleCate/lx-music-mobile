// Reuse the providers' paged caches. Only page one invalidates a detail cache.
export const lifetime = 15 * 60 * 1000
const updated = new Map<string,number>()
const pending = new Map<string,Promise<unknown>>()

export function due(key:string) {
  return Math.max(0, (updated.get(key) ?? 0) + lifetime - Date.now())
}
export async function catalog<T>(key:string, force:boolean, read:(fresh:boolean)=>Promise<T>):Promise<T> {
  const current = pending.get(key)
  if (current) return current as Promise<T>
  const fresh = force || !due(key)
  const task = read(fresh)
  pending.set(key,task)
  try {
    const data = await task
    if (fresh) updated.set(key,Date.now())
    return data
  } finally { pending.delete(key) }
}
