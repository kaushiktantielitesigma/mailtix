import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { connectDb, disconnectDb } from '../src/config/db.js'
import ContactMessage from '../src/models/ContactMessage.js'

let app

beforeAll(async () => {
  await connectDb()
  app = createApp()
})
afterAll(async () => {
  await disconnectDb()
})
beforeEach(async () => {
  await ContactMessage.deleteMany({})
})

describe('contact form', () => {
  it('saves a message', async () => {
    const res = await request(app).post('/api/contact').send({
      name: 'Parth',
      email: 'Parth@Example.com',
      message: 'I would like to know more about Pro.',
    })
    expect(res.status).toBe(201)
    expect(res.body).toEqual({ ok: true })
    const saved = await ContactMessage.find({}).lean()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      name: 'Parth',
      email: 'parth@example.com',
      message: 'I would like to know more about Pro.',
    })
  })

  it('does not store a honeypot submission', async () => {
    const res = await request(app).post('/api/contact').send({
      name: 'Bot',
      email: 'bot@example.com',
      message: 'Buy cheap links today please',
      website: 'https://spam.example',
    })
    expect(res.status).toBe(201)
    expect(await ContactMessage.countDocuments()).toBe(0)
  })

  it('rejects a message that is too short', async () => {
    const res = await request(app).post('/api/contact').send({
      name: 'Parth',
      email: 'parth@example.com',
      message: 'Hi',
    })
    expect(res.status).toBe(400)
  })
})
