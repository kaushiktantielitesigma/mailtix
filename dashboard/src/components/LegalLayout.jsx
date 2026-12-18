import { useEffect } from 'react'
import { SiteFooter, SiteHeader } from './SiteChrome.jsx'

export default function LegalLayout({ active, kicker, title, lead, children }) {
  useEffect(() => {
    document.title = `${title} — Mailtix`
    return () => { document.title = 'Mailtix' }
  }, [title])

  return (
    <div className="lp legal">
      <SiteHeader active={active} />
      <main className="lp-shell legal-main">
        <div className="legal-wrap">
          <p className="legal-kicker">{kicker}</p>
          <h1>{title}</h1>
          {lead ? <p className="legal-lead">{lead}</p> : null}
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
