import { go } from '../components/SiteChrome.jsx'
import LegalLayout from '../components/LegalLayout.jsx'

const POINTS = [
  {
    title: 'Built around Gmail',
    body: 'Mailtix is a Chrome extension and dashboard for people who send mail from Gmail. You choose which emails to track, one send at a time.',
  },
  {
    title: 'Opens, clicks, and a clear record',
    body: 'See when a tracked email looks opened, which links were clicked on Pro, and a history of that activity in the dashboard.',
  },
  {
    title: 'Your mailbox stays yours',
    body: 'Mailtix does not read your inbox. A multi-recipient send can use Gmail only to deliver those copies as you. Message text is not kept as a tracking record.',
  },
]

export default function About() {
  return (
    <LegalLayout
      active="about"
      kicker="Company"
      title="About us"
      lead="Mailtix helps you follow up with confidence. It shows when a tracked Gmail message was likely opened, and which links people clicked, without taking over your inbox."
    >
      <div className="legal-stack">
        {POINTS.map((item) => (
          <section key={item.title} className="legal-card">
            <h2>{item.title}</h2>
            <p>{item.body}</p>
          </section>
        ))}
        <section className="legal-card">
          <h2>What you get</h2>
          <ul>
            <li>A per-email switch in Gmail, so tracking is on only when you want it.</li>
            <li>Open detection, notifications, and a dashboard for activity, emails, and contacts.</li>
            <li>Link click tracking on the Pro plan.</li>
            <li>Free to start. No card required for the free plan.</li>
          </ul>
        </section>
        <section className="legal-card">
          <h2>A note on accuracy</h2>
          <p>
            “Open detected” is an approximate signal. Mail apps can block, cache, or preload images, so a tick is not proof that a person read every word.
            If your local law requires it, tell recipients that the email is tracked.
          </p>
          <p>
            Questions about the product or your account? <a href="/contact" onClick={go('/contact')}>Contact us</a>.
            How we handle data is in the <a href="/privacy" onClick={go('/privacy')}>privacy policy</a>.
          </p>
        </section>
      </div>
    </LegalLayout>
  )
}
