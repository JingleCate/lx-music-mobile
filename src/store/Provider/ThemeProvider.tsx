import { useLibraryValue } from '@/Chengyin/library'
import { accentColor } from '@/Chengyin/logic'
import { memo, useMemo, useEffect, useState } from 'react'

import themeState, { ThemeContext } from '../theme/state'


export default memo(({ children }: {
  children: React.ReactNode
}) => {
  const [theme, setTheme] = useState(themeState.theme)

  const accent = useLibraryValue('accent')
  const colors = useMemo(() => {
    const color = accentColor(accent, theme.isDark)
    const ink = color === '#ff8200' ? '#ae5000' : color === '#31c27c' ? '#087748' : color
    return {
      ...theme,
      'c-primary': color,
      'c-primary-font': ink,
      'c-primary-font-active': ink,
      'c-primary-alpha-500': color + '80',
      'c-primary-alpha-800': color + '30',
      'c-primary-alpha-900': color + '18',
      'c-primary-background-active': color + '20',
    }
  }, [theme, accent])

  useEffect(() => {
    const handleUpdateTheme = (theme: LX.ActiveTheme) => {
      requestAnimationFrame(() => {
        setTheme(theme)
      })
    }
    global.state_event.on('themeUpdated', handleUpdateTheme)
    return () => {
      global.state_event.off('themeUpdated', handleUpdateTheme)
    }
  }, [])

  return (
    <ThemeContext.Provider value={colors}>
      {children}
    </ThemeContext.Provider>
  )
})
