import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { connectDb, disconnectDb } from '../src/config/db.js'
import UninstallFeedback from '../src/models/UninstallFeedback.js'

let app

beforeAll(async () => {
  await connectDb()
  app = createApp()
})
afterAll(async () => {
  await disconnectDb()
})
beforeEach(async () => {
  await UninstallFeedback.deleteMany({})
})

describe('uninstall feedback form', () => {
  it('saves feedback with reason only', async () => {
    const res = await request(app).post('/api/feedback/uninstall').send({
      reason: 'I only needed it once',
    })
    expect(res.status).toBe(201)
    expect(res.body).toEqual({ ok: true })
    const saved = await UninstallFeedback.find({}).lean()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      reason: 'I only needed it once',
      email: null,
      note: '',
    })
  })

  it('saves feedback with optional email and note', async () => {
    const res = await request(app).post('/api/feedback/uninstall').send({
      reason: 'Too many permissions',
      email: 'Parth@Example.com',
      note: 'Would prefer fewer scopes.',
    })
    expect(res.status).toBe(201)
    const saved = await UninstallFeedback.find({}).lean()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      reason: 'Too many permissions',
      email: 'parth@example.com',
      note: 'Would prefer fewer scopes.',
    })
  })

  it('does not store a honeypot submission', async () => {
    const res = await request(app).post('/api/feedback/uninstall').send({
      reason: 'Other',
      website: 'https://spam.example',
    })
    expect(res.status).toBe(201)
    expect(await UninstallFeedback.countDocuments()).toBe(0)
  })

  it('rejects an invalid reason', async () => {
    const res = await request(app).post('/api/feedback/uninstall').send({
      reason: 'Not a listed reason',
    })
    expect(res.status).toBe(400)
  })
})
