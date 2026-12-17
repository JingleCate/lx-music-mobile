import { search as findLists } from '@/core/search/songlist'
import lists, { type ListInfoItem } from '@/store/search/songlist/state'
import { useEffect, useState } from 'react'
import { search } from '@/core/search/music'
import state, { type Source } from '@/store/search/music/state'

export function useSearchResults(query: string, source: Source, playlists = false) {
  const term = query.trim()
  const [results, setResults] = useState<LX.Music.MusicInfoOnline[]>([])
  const [collections, setCollections] = useState<ListInfoItem[]>([])
  const [more, setMore] = useState(false)
  const [failed, fail] = useState(false)
  const [loading, wait] = useState(false)
  const [request, load] = useState({ page: 1, term, source, playlists })
  useEffect(() => {
    setCollections([])
    setResults([])
    setMore(false)
    fail(false)
    load({ page: 1, term, source, playlists })
  }, [term, source, playlists])
  useEffect(() => {
    if (request.playlists !== playlists || request.term !== term || request.source !== source || !term) {
      wait(false)
      return
    }
    let live = true
    wait(true)
    fail(false)
    const timer = setTimeout(() => {
      const run = async() => {
        if (playlists) {
          const items = await findLists(term, request.page, source)
          if (!live) return
          const info = lists.listInfos[source]
          setCollections([...items])
          setMore(!!info && info.limit > 0 && request.page * info.limit < info.total)
          return
        }
        const data = await search(term, request.page, source)
        if (!live) return
        // The search store returns all pages accumulated so far.
        setResults([...data])
        setMore(request.page < (state.listInfos[source]?.maxPage ?? 0))
      }
      void run().catch(() => { if (live) fail(true) })
        .finally(() => { if (live) wait(false) })
    }, request.page === 1 ? 350 : 0)
    return () => { live = false; clearTimeout(timer) }
  }, [term, source, request, playlists])
  const hint = !term ? '' : loading ? '搜索中…' : failed ? '搜索失败，请检查网络或更换平台' : '未找到歌曲'
  const next = () => {
    if (!loading) load({ term, source, playlists, page: failed ? request.page : request.page + 1 })
  }
  return { results, collections, hint, more, next, loading, failed }
}
