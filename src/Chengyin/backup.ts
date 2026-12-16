export function validateLists(input: unknown, legacy = false) {
  if (!Array.isArray(input) || !input.length) throw new Error('歌单为空')
  const ids = new Set<string>()
  for (const entry of input) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim() || ids.has(entry.id) ||
      typeof entry.name !== 'string' || !Array.isArray(entry.list)) throw new Error('歌单格式错误或编号重复')
    ids.add(entry.id)
    for (const song of entry.list) {
      if (!song || typeof song.name !== 'string' || (!legacy &&
        (typeof song.id !== 'string' || !song.id || typeof song.source !== 'string' || !song.meta))) {
        throw new Error('歌曲格式错误')
      }
    }
  }
}
