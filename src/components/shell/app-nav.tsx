'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { NAVIGATION, filterNav, type NavItem } from '@/lib/navigation'
import { AppIcon } from '@/components/ui/app-icon'

function isActive(href: string | undefined, pathname: string) {
  if (!href) return false
  const path = href.split('?')[0]
  return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(path + '/')
}

function Leaf({ item, pathname }: { item: NavItem; pathname: string }) {
  return (
    <Link href={item.href ?? '#'} className={`nav-child${isActive(item.href, pathname) ? ' active' : ''}`}>
      {item.icon ? (
        <span className="nav-child-ico">
          <AppIcon name={item.icon} />
        </span>
      ) : null}
      <span className="nav-label">{item.label}</span>
    </Link>
  )
}

function Group({ item, pathname }: { item: NavItem; pathname: string }) {
  const containsActive = !!item.children?.some((c) => isActive(c.href, pathname))
  const [open, setOpen] = useState(containsActive)
  useEffect(() => {
    if (containsActive) setOpen(true)
  }, [containsActive])

  return (
    <div>
      <button type="button" className={`nav-link${containsActive ? ' active-path' : ''}`} onClick={() => setOpen((v) => !v)}>
        {item.icon ? (
          <span className="nav-ico">
            <AppIcon name={item.icon} />
          </span>
        ) : null}
        <span className="nav-label">{item.label}</span>
        <span className={`nav-caret${open ? ' open' : ''}`}>
          <AppIcon name="right" />
        </span>
      </button>
      {open ? (
        <div className="nav-children">
          {item.children?.map((c) => (
            <Leaf key={c.key} item={c} pathname={pathname} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function AppNav({ permissions, isContractor }: { permissions: string[]; isContractor: boolean }) {
  const pathname = usePathname()
  const items = filterNav(NAVIGATION, permissions, isContractor)

  return (
    <nav className="sidebar-nav">
      {items.map((it) =>
        it.children?.length ? (
          <Group key={it.key} item={it} pathname={pathname} />
        ) : (
          <Link key={it.key} href={it.href ?? '#'} className={`nav-link${isActive(it.href, pathname) ? ' active' : ''}`}>
            {it.icon ? (
              <span className="nav-ico">
                <AppIcon name={it.icon} />
              </span>
            ) : null}
            <span className="nav-label">{it.label}</span>
          </Link>
        )
      )}
    </nav>
  )
}

// مسیر فعلی → عنوان بخش و صفحه، برای breadcrumb هدر
export function crumbFor(pathname: string, permissions: string[], isContractor: boolean) {
  for (const group of filterNav(NAVIGATION, permissions, isContractor)) {
    if (group.children?.length) {
      const hit = group.children.find((c) => isActive(c.href, pathname))
      if (hit) return { group: group.label, page: hit.label }
    } else if (isActive(group.href, pathname)) {
      return { group: '', page: group.label }
    }
  }
  return { group: '', page: '' }
}
