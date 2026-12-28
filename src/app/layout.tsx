import type { Metadata, Viewport } from 'next'
import { AntdProvider } from '@/components/antd-provider'
import { SwRegister } from '@/components/sw-register'
import './globals.css'

export const metadata: Metadata = {
  title: 'سامانه مدیریت کارگاه — مجتمع مسکونی صدرا ۲',
  description: 'کارتابل مدیریت کارگاه صدرا ۲',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/pwa/icon.svg' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#05070d',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" data-theme="dark" suppressHydrationWarning>
      <body>
        <AntdProvider>{children}</AntdProvider>
        <SwRegister />
      </body>
    </html>
  )
}
