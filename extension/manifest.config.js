import { defineManifest } from '@crxjs/vite-plugin'
import { loadEnv } from 'vite'

export default defineManifest(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Only the Gmail origin, the Mailtix API origin and the Mailtix dashboard origin are used.
  const apiOrigin = new URL(env.VITE_API_BASE_URL || 'http://localhost:5000').origin
  const dashboardOrigin = new URL(env.VITE_DASHBOARD_URL || 'http://localhost:5173').origin

  return {
    manifest_version: 3,
    name: 'Mailtix – Email Tracker for Gmail',
    version: '1.0.0',
    description:
      'Know when your Gmail emails are opened. Seen ticks, open counts, and real-time alerts — right inside Gmail.',
    icons: {
      16: 'extension_icon.png',
      32: 'extension_icon.png',
      48: 'extension_icon.png',
      128: 'extension_icon.png',
    },
    action: {
      default_icon: {
        16: 'extension_icon.png',
        32: 'extension_icon.png',
        48: 'extension_icon.png',
        128: 'extension_icon.png',
      },
      default_popup: 'popup.html',
      default_title: 'Mailtix – Email Tracker for Gmail',
    },
    background: {
      service_worker: 'src/background/serviceWorker.js',
      type: 'module',
    },
    content_scripts: [
      {
        matches: ['https://mail.google.com/*'],
        js: ['src/content/gmail.js'],
        run_at: 'document_idle',
      },
      {
        // Signs the extension in when the user connects on the dashboard (onboarding flow).
        matches: [`${dashboardOrigin}/*`],
        js: ['src/content/dashboardBridge.js'],
        run_at: 'document_start',
      },
    ],
    permissions: ['storage', 'alarms', 'notifications'],
    host_permissions: ['https://mail.google.com/*', `${apiOrigin}/*`],
    web_accessible_resources: [
      {
        resources: ['extension_icon.png'],
        matches: ['https://mail.google.com/*'],
      },
    ],
  }
})
