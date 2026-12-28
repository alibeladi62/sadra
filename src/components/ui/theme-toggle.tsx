'use client'

import { AppIcon } from './app-icon'
import { useThemeMode } from '@/components/antd-provider'

// همان دکمهٔ موجود در قطعهٔ js__2yzgz73s5o294.js (کاشیِ ورود نسخهٔ منتشرشده)
export function ThemeToggle() {
  const { theme, toggle } = useThemeMode()
  return (
    <button
      type="button"
      onClick={toggle}
      className="btn-icon"
      aria-label="تغییر تم"
      title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
    >
      <AppIcon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  )
}
