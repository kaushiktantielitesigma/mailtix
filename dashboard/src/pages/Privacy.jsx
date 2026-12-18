import LegalLayout from '../components/LegalLayout.jsx'
import { go } from '../components/SiteChrome.jsx'

export default function Privacy() {
  return (
    <LegalLayout
      active="privacy"
      kicker="Legal"
      title="Privacy policy"
      lead="This policy explains what Mailtix collects when you use the website, the dashboard, and the Gmail extension, and how that information is used."
    >
      <p className="legal-updated">Last updated December 17, 2026</p>
      <div className="legal-stack">
        <section className="legal-card">
          <h2>Who this covers</h2>
          <p>
            Mailtix is an email-tracking tool for Gmail. This policy applies to the Mailtix website, dashboard, Chrome extension, and the tracking signals those products record.
            It does not cover sites you link to, or Google and payment pages you open during sign-in or checkout.
          </p>
        </section>

        <section className="legal-card">
          <h2>Account information</h2>
          <ul>
            <li>You sign in with Google. We store the email address on your Mailtix account and a session so the dashboard and extension stay signed in.</li>
            <li>If you allow Mailtix to send mail as you, we store an encrypted Google refresh token. That permission is used to deliver multi-recipient tracked copies from your Gmail address. You can decline it and still use single-email tracking.</li>
            <li>We store your plan (Free or Pro), billing period, and Whop membership identifiers when you upgrade. We do not store your card number.</li>
          </ul>
        </section>

        <section className="legal-card">
          <h2>Emails you choose to track</h2>
          <p>When the Mailtix switch is on for a send, we store:</p>
          <ul>
            <li>Recipient address, and name when Gmail provides one</li>
            <li>Subject line</li>
            <li>Sent, opened, and clicked status, with timestamps and counts</li>
            <li>Web link addresses and labels from that email, so clicks can be counted</li>
          </ul>
          <p>
            For a message with several recipients, the extension sends the composed HTML to our server so each person can receive their own tracked copy.
            That HTML is used to send the mail. It is not saved as the tracking record. Mailtix does not read your inbox.
          </p>
        </section>

        <section className="legal-card">
          <h2>Opens and clicks</h2>
          <p>
            A tracked email includes a small image. When a mail app loads that image, we record the time, a shortened user-agent string, and a hash of the IP address.
            The hash is used to tell likely scanners and proxies apart from a person. We do not store the raw IP address, and we do not show it in the dashboard.
          </p>
          <p>
            Links in a tracked email can be rewritten to a Mailtix address that redirects to the original page. On Pro, a click is stored with the time it happened.
            On Free, the link still opens and the click is not saved. Open detection is approximate: images can be blocked, cached, or preloaded.
          </p>
        </section>

        <section className="legal-card">
          <h2>Website forms</h2>
          <ul>
            <li>The footer “Stay in the loop” box stores the email address you submit, and only for product updates.</li>
            <li>The contact form stores your name, email, and message so we can reply. Messages that look automated are dropped and not stored.</li>
          </ul>
        </section>

        <section className="legal-card">
          <h2>How we use this</h2>
          <ul>
            <li>To run tracking, the dashboard, notifications, and the extension</li>
            <li>To tell your own opens and clicks apart from a recipient’s, using short “you are looking at this email” windows</li>
            <li>To provide Free and Pro features and to confirm a paid plan</li>
            <li>To answer contact messages and send product updates you asked for</li>
            <li>To keep the service reliable and to limit abuse</li>
          </ul>
          <p>We do not sell personal information.</p>
        </section>

        <section className="legal-card">
          <h2>Who we share it with</h2>
          <ul>
            <li>Google, for sign-in and, if you grant it, for sending multi-recipient mail from your account</li>
            <li>Whop, when you start a Pro checkout</li>
            <li>The infrastructure that hosts Mailtix and its database</li>
          </ul>
          <p>
            Recipients do not get a Mailtix account. Their mail app requests the tracking image or follows a rewritten link, and that request is what we record.
            A recipient can see a Mailtix address when they hover a rewritten link. The visible link text stays as you wrote it.
          </p>
        </section>

        <section className="legal-card">
          <h2>Your choices</h2>
          <ul>
            <li>Turn tracking off for any single email before you send it.</li>
            <li>Delete a tracked email from the dashboard. That removes that record from your account.</li>
            <li>Skip the product-updates list, or write to us if you want an address removed.</li>
            <li>Disconnect Gmail’s send permission from your Google account settings.</li>
            <li>Ask us to delete your Mailtix account and the contact or newsletter details we hold. Use the <a href="/contact" onClick={go('/contact')}>contact page</a>.</li>
          </ul>
          <p>
            Tracking can be regulated where your recipients live. You are responsible for telling them when the law requires it.
          </p>
        </section>

        <section className="legal-card">
          <h2>Security and changes</h2>
          <p>
            Tracking tokens are stored as hashes. The Gmail refresh token is encrypted. No method of storage is perfect, and you should use a Google account you control.
          </p>
          <p>
            If this policy changes, we will update the date at the top of this page. Continued use of Mailtix after that date means you are using the service under the updated policy.
          </p>
        </section>
      </div>
    </LegalLayout>
  )
}
