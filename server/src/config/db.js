import { resetMemory, useFirestore, useMemory } from '../db/store.js'
import { config } from './env.js'

/**
 * Connects Cloud Firestore. Tests set DB_DRIVER=memory and never touch Firebase.
 * MongoDB is not used.
 */
export async function connectDb() {
  if (process.env.DB_DRIVER === 'memory') {
    useMemory()
    return
  }

  const { initializeApp, getApps, cert } = await import('firebase-admin/app')
  const { getFirestore } = await import('firebase-admin/firestore')

  if (!getApps().length) {
    const projectId = config.firebaseProjectId
    if (!projectId) {
      throw new Error('Set FIREBASE_PROJECT_ID. Mailtix stores data in Cloud Firestore, not MongoDB.')
    }
    if (config.firebaseClientEmail && config.firebasePrivateKey) {
      initializeApp({
        credential: cert({
          projectId,
          clientEmail: config.firebaseClientEmail,
          privateKey: config.firebasePrivateKey,
        }),
        projectId,
      })
    } else {
      // Application default credentials, or the Firestore emulator when FIRESTORE_EMULATOR_HOST is set.
      initializeApp({ projectId })
    }
  }

  useFirestore(getFirestore())
}

export async function disconnectDb() {
  resetMemory()
}
