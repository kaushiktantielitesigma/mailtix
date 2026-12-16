import crypto from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createApp } from '../src/app.js'
import { connectDb, disconnectDb } from '../src/config/db.js'
import { config } from '../src/config/env.js'

let mongod
let app
const User = () => mongoose.model('User')
const SECRET = 'whsec_test_secret'

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  await connectDb(mongod.getUri('mailpulse_billing'))
  config.whopWebhookSecret = SECRET
  app = createApp()
})
afterAll(async () => {
  config.whopWebhookSecret = ''
  config.whopCheckoutMonthly = ''
  await disconnectDb()
  await mongod?.stop()
})
beforeEach(async () => {
  await User().deleteMany({})
})

const signup = async (email = 'pay@example.com') =>
  (await request(app).post('/api/auth/register').send({ email, password: 'password123' })).body

function signed(body) {
  const raw = JSON.stringify(body)
  const id = 'msg_test'
  const ts = String(Math.floor(Date.now() / 1000))
  const sig = crypto.createHmac('sha256', SECRET).update(`${id}.${ts}.${raw}`).digest('base64')
  return request(app)
    .post('/api/billing/webhook')
    .set('Content-Type', 'application/json')
    .set('webhook-id', id)
    .set('webhook-timestamp', ts)
    .set('webhook-signature', `v1,${sig}`)
    .send(raw)
}

async function planOf(email = 'pay@example.com') {
  const user = await User().findOne({ email }).lean()
  return { plan: user.plan, billingPeriod: user.billingPeriod }
}

describe('Whop failure does not change the plan', () => {
  it('leaves the account unchanged when the payment fails', async () => {
    const { user } = await signup()
    await User().updateOne({ _id: user.id }, { plan: 'free' })

    for (const body of [
      { type: 'payment.failed', data: { status: 'failed', metadata: { user_id: user.id, email: 'pay@example.com' } } },
      { type: 'payment.succeeded', data: { status: 'failed', metadata: { user_id: user.id } } },
      { type: 'payment.succeeded', data: { status: 'pending', metadata: { user_id: user.id } } },
      { type: 'membership.activated', data: { status: 'past_due', metadata: { user_id: user.id } } },
      { type: 'membership.updated', data: { status: 'unpaid', metadata: { user_id: user.id } } },
    ]) {
      const res = await signed(body)
      expect(res.status).toBe(200)
      expect(await planOf()).toEqual({ plan: 'free', billingPeriod: null })
    }
  })

  it('grants Pro only after a paid payment', async () => {
    const { user } = await signup()
    await User().updateOne({ _id: user.id }, { plan: 'free' })
    const res = await signed({
      type: 'payment.succeeded',
      data: { status: 'paid', metadata: { user_id: user.id, period: 'yearly' } },
    })
    expect(res.status).toBe(200)
    expect(await planOf()).toEqual({ plan: 'pro', billingPeriod: 'yearly' })
  })

  it('does not store a billing period when checkout is only started', async () => {
    config.whopCheckoutMonthly = 'https://whop.com/checkout/plan_test'
    const { token } = await signup()
    await User().updateOne({ email: 'pay@example.com' }, { plan: 'free' })
    const res = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', `Bearer ${token}`)
      .send({ period: 'monthly' })
    expect(res.status).toBe(200)
    expect(res.body.purchaseUrl).toContain('whop.com')
    expect(await planOf()).toEqual({ plan: 'free', billingPeriod: null })
  })
})
