import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createApp } from '../src/app.js'
import { connectDb, disconnectDb } from '../src/config/db.js'

let mongod
let app

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  await connectDb(mongod.getUri('mailpulse_subscribe'))
  app = createApp()
})
afterAll(async () => {
  await disconnectDb()
  await mongod?.stop()
})
beforeEach(async () => {
  await mongoose.model('Subscriber').deleteMany({})
})

describe('product updates list', () => {
  it('saves a new email and treats a repeat as already joined', async () => {
    const first = await request(app).post('/api/subscribe').send({ email: 'Ada@Example.com' })
    expect(first.status).toBe(201)
    expect(first.body).toEqual({ ok: true, already: false })

    const again = await request(app).post('/api/subscribe').send({ email: 'ada@example.com' })
    expect(again.status).toBe(200)
    expect(again.body).toEqual({ ok: true, already: true })
    expect(await mongoose.model('Subscriber').countDocuments()).toBe(1)
  })

  it('rejects an address that is not an email', async () => {
    const res = await request(app).post('/api/subscribe').send({ email: 'not-an-email' })
    expect(res.status).toBe(400)
  })
})
