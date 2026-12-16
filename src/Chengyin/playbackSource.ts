export const getPlaybackSourceState = (
  selectedId: string,
  importedSources: ReadonlyArray<{ id: string }>,
  builtInSources: ReadonlyArray<{ id: string, disabled: boolean }>,
  status: { status: boolean, message?: string },
) => {
  if (!selectedId) return importedSources.length ? 'select' : 'import'
  if (builtInSources.some(source => source.id === selectedId && !source.disabled)) return 'ready'
  if (!importedSources.some(source => source.id === selectedId)) return 'missing'
  if (status.status) return 'ready'
  return status.message === 'initing' ? 'initializing' : 'failed'
}
