import { useState } from 'react'
import LegalLayout from '../components/LegalLayout.jsx'
import { sendContact } from '../services/api.js'

const EMPTY = { name: '', email: '', message: '', website: '' }

export default function Contact() {
  const [form, setForm] = useState(EMPTY)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  const set = (key) => (e) => setForm((cur) => ({ ...cur, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setStatus('saving')
    try {
      await sendContact({
        name: form.name.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
        website: form.website,
      })
      setStatus('done')
      setForm(EMPTY)
    } catch (err) {
      setStatus('idle')
      setError(err.message || 'Could not send that message. Try again.')
    }
  }

  return (
    <LegalLayout
      active="contact"
      kicker="Company"
      title="Contact us"
      lead="Questions about Mailtix, your account, billing, or privacy? Send a note and we’ll reply to the email you enter."
    >
      <div className="legal-grid">
        <section className="legal-card">
          <h2>Send a message</h2>
          {status === 'done' ? (
            <p className="legal-success" role="status">Message received. We’ll reply to the email you entered.</p>
          ) : (
            <form className="legal-form" onSubmit={submit}>
              <label>
                Name
                <input name="name" autoComplete="name" value={form.name} onChange={set('name')} required minLength={2} maxLength={80} />
              </label>
              <label>
                Email
                <input name="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required maxLength={254} />
              </label>
              <label>
                Message
                <textarea name="message" value={form.message} onChange={set('message')} required minLength={10} maxLength={2000} placeholder="How can we help?" />
              </label>
              <label className="legal-hp" aria-hidden="true">
                Website
                <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
              </label>
              {error ? <p className="legal-error" role="alert">{error}</p> : null}
              <button type="submit" className="lp-btn lp-btn-sm" disabled={status === 'saving'}>
                {status === 'saving' ? 'Sending…' : 'Send message'}
              </button>
            </form>
          )}
        </section>
        <aside className="legal-card legal-aside">
          <h2>What to include</h2>
          <ul>
            <li>The Gmail address on your Mailtix account, if the question is about tracking or billing.</li>
            <li>What you expected to happen, and what you saw instead.</li>
            <li>For a privacy or deletion request, say which email address to remove.</li>
          </ul>
          <p>We read every message. Product updates are separate — use “Stay in the loop” in the footer if you only want news.</p>
        </aside>
      </div>
    </LegalLayout>
  )
}
