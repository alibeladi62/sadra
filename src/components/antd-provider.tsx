'use client'

import { AntdRegistry } from '@ant-design/nextjs-registry'
import { ConfigProvider, theme as antdTheme } from 'antd'
import faLocale from 'antd/locale/fa_IR'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

// بازنویسی‌شده از قطعهٔ js__2j9dh5esi8f7n.js که در کش سرویس‌ورکر کروم از نسخهٔ منتشرشده باقی مانده است
const STORAGE_KEY = 'sadra-theme'

const PALETTE = {
  dark: {
    colorPrimary: '#00E5FF',
    colorInfo: '#00E5FF',
    colorSuccess: '#00E676',
    colorWarning: '#FFB300',
    colorError: '#FF3D71',
    colorLink: '#00E5FF',
    colorBorder: 'rgba(0,229,255,0.25)',
    colorBorderSecondary: 'rgba(0,229,255,0.14)',
  },
  light: {
    colorPrimary: '#0077B6',
    colorInfo: '#0077B6',
    colorSuccess: '#00A854',
    colorWarning: '#E68A00',
    colorError: '#D6335C',
    colorLink: '#0077B6',
    colorBorder: 'rgba(0,120,180,0.25)',
    colorBorderSecondary: 'rgba(0,120,180,0.14)',
  },
} as const

export type ThemeMode = 'dark' | 'light'

const ThemeContext = createContext<{ theme: ThemeMode; setTheme: (t: ThemeMode) => void; toggle: () => void }>({
  theme: 'dark',
  setTheme: () => {},
  toggle: () => {},
})

export function useThemeMode() {
  return useContext(ThemeContext)
}

export function AntdProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('dark')

  useEffect(() => {
    const stored = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark'
    setThemeState(stored)
    document.documentElement.dataset.theme = stored
  }, [])

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {}
  }, [])

  const toggle = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  const value = useMemo(() => ({ theme, setTheme, toggle }), [theme, setTheme, toggle])

  return (
    <AntdRegistry>
      <ThemeContext.Provider value={value}>
        <ConfigProvider
          direction="rtl"
          locale={faLocale}
          theme={{
            // کلید ثابت برای حالت cssVar؛ وگرنه سرور و مرورگر هاش متفاوت می‌سازند و استایل‌ها اعمال نمی‌شوند
            cssVar: { prefix: 'ant', key: 'sadra' },
            algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
            token: {
              fontFamily: "'Vazirmatn','Segoe UI',Tahoma,sans-serif",
              borderRadius: 10,
              fontSize: 13,
              ...PALETTE[theme],
            },
          }}
        >
          {children}
        </ConfigProvider>
      </ThemeContext.Provider>
    </AntdRegistry>
  )
}
