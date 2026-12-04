import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { Button } from '../ui/Button'
import {
  canReviewSongs,
  isGlobalAdministrator,
  useSuiteUser,
} from '../features/auth/SuiteAuth'

function Navigation({ close }: { close?: () => void }) {
  const user = useSuiteUser()
  const global = isGlobalAdministrator(user)
  return (
    <nav aria-label="Secciones">
      <Link to="/" activeOptions={{ exact: true }} onClick={close}>
        Inicio
      </Link>
      <Link to="/services" onClick={close}>
        Servicios
      </Link>
      {import.meta.env.VITE_SERVICE_PLANNING === 'church' && (
        <Link to="/arrangements" onClick={close}>
          Arreglos musicales
        </Link>
      )}
      {import.meta.env.VITE_SERVICE_AUTH === '1' && canReviewSongs(user) && (
        <Link to="/song-review" onClick={close}>
          Revisión de canciones
        </Link>
      )}
      {global && (
        <>
          <Link
            to={
              import.meta.env.VITE_SERVICE_AUTH === '1'
                ? '/content'
                : '/public-preview'
            }
            onClick={close}
          >
            Contenido público
          </Link>
          {import.meta.env.VITE_SERVICE_AUTH === '1' && (
            <Link to="/admin" onClick={close}>
              Administración
            </Link>
          )}
          {import.meta.env.DEV && (
            <Link to="/development/contract" onClick={close}>
              Contract Inspector
            </Link>
          )}
        </>
      )}
      {import.meta.env.VITE_SERVICE_AUTH === '1' &&
        (global ||
          user?.memberships?.some((membership) =>
            membership.capabilities.includes('members:read'),
          )) && (
          <Link to="/organization" onClick={close}>
            Mi iglesia
          </Link>
        )}
    </nav>
  )
}

function Brand({ close }: { close?: () => void }) {
  return (
    <Link to="/" className="brand" onClick={close}>
      <span className="brand-mark" aria-hidden="true" />
      <span>
        <strong>
          La Voz <span className="brand-name-accent">Misionera</span>
        </strong>
        <small>Service</small>
      </span>
    </Link>
  )
}

function LocalStatus({ local }: { local: boolean }) {
  return (
    <div className="local-status">
      <span className="local-status-dot" aria-hidden="true" />
      <span>
        {local
          ? 'Planificación local · disponible sin conexión'
          : 'Administración central · requiere conexión'}
      </span>
    </div>
  )
}

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const menuDrawer = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const localPath = import.meta.env.VITE_SERVICE_BASEPATH
    ? pathname.replace(/^\/service(?=\/|$)/, '')
    : pathname
  const section = localPath.startsWith('/admin')
    ? 'Administración'
    : localPath.startsWith('/song-review')
      ? 'Revisión de canciones'
      : localPath.startsWith('/services')
        ? 'Servicios'
        : localPath.startsWith('/public-preview') ||
            localPath.startsWith('/content')
          ? 'Contenido público'
          : localPath.startsWith('/organization')
            ? 'Mi iglesia'
            : localPath.startsWith('/development')
              ? 'Desarrollo'
              : 'Inicio'

  useEffect(() => {
    if (menuOpen) menuDrawer.current?.querySelector('a')?.focus()
  }, [menuOpen])

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 850px)')
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (!event.matches) setMenuOpen(false)
    }
    mobile.addEventListener('change', closeOnDesktop)
    return () => mobile.removeEventListener('change', closeOnDesktop)
  }, [])

  function closeMenu() {
    setMenuOpen(false)
    menuTrigger.current?.focus()
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar" aria-label="Navegación principal">
        <Brand />
        <Navigation />
        <div className="sidebar-footer">
          <LocalStatus
            local={section === 'Servicios' || section === 'Inicio'}
          />
          <small>Service 0.1</small>
        </div>
      </aside>
      <div className="app-main">
        <header className="mobile-header">
          <Button
            ref={menuTrigger}
            variant="quiet"
            className="menu-trigger"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">☰</span>
          </Button>
          <Brand />
          <span className="mobile-section">{section}</span>
        </header>
        {menuOpen && (
          <>
            <button
              type="button"
              className="mobile-backdrop"
              aria-label="Cerrar menú"
              onClick={closeMenu}
            />
            <div
              ref={menuDrawer}
              className="mobile-drawer"
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Menú principal"
              onKeyDown={(event) => {
                if (event.key === 'Escape') closeMenu()
                if (event.key !== 'Tab') return
                const links = menuDrawer.current?.querySelectorAll('a')
                if (!links?.length) return
                const first = links[0]
                const last = links[links.length - 1]
                if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault()
                  last.focus()
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault()
                  first.focus()
                }
              }}
            >
              <Brand close={closeMenu} />
              <Navigation close={closeMenu} />
              <div className="sidebar-footer">
                <LocalStatus
                  local={section === 'Servicios' || section === 'Inicio'}
                />
                <small>Service 0.1</small>
              </div>
            </div>
          </>
        )}
        <main className="page" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
