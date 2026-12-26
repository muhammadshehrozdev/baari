import { randomBytes } from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, inject } from 'vitest';
import { addMonths, dateInPakistan } from '../../src/domain/schedule.js';
import { setUpApp } from '../../src/setUpApp.js';

export const PASSWORD = 'correct horse battery';
export const today = dateInPakistan();
export const nextWeek = dateInPakistan(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
export const lastMonth = addMonths(today, -1);

// A database of its own for each test file.
export function useApp() {
  const url = new URL(inject('mongoUri'));
  url.pathname = `/test-${randomBytes(6).toString('hex')}`;
  const app = setUpApp(express(), { mongoUri: url.href, trustProxy: 1 });
  beforeAll(async () => {
    await request(app).get('/api/health').expect(200);
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  return app;
}

let counter = 0;

export async function newPerson(app, name) {
  counter += 1;
  // Everybody comes from an address of their own, so the limits per address do not mix people up.
  const agent = request.agent(app).set('X-Forwarded-For', `10.0.${counter >> 8}.${counter & 255}`);
  const email = `person${counter}@example.com`;
  const { body } = await agent.post('/api/auth/register').send({ name, email, password: PASSWORD }).expect(201);
  return Object.assign(agent, { id: body.user.id, email, personName: name });
}

export async function newCommittee(organizer, plan = {}) {
  const { body } = await organizer.post('/api/committees')
    .send({ name: 'Test committee', amount: 1000, seats: 3, startDate: nextWeek, ...plan })
    .expect(201);
  return `/api/committees/${body.id}`;
}

export const read = async (person, url) => (await person.get(url).expect(200)).body.committee;

export async function join(organizer, url, person) {
  const { inviteCode } = await read(organizer, url);
  await person.post(`/api/invites/${inviteCode}`).expect(204);
  await organizer.post(`${url}/members/${person.id}`).expect(204);
}

export async function sealedCommittee(organizer, members, plan = {}) {
  const url = await newCommittee(organizer, { seats: members.length + 1, ...plan });
  for (const member of members) await join(organizer, url, member);
  await organizer.post(`${url}/seal`).expect(204);
  return url;
}

export async function drawnCommittee(organizer, members, plan = {}) {
  const url = await sealedCommittee(organizer, members, plan);
  for (const [index, person] of [organizer, ...members].entries()) {
    await person.put(`${url}/number`).send({ number: 1000 + index }).expect(204);
  }
  await organizer.post(`${url}/draw`).expect(204);
  return url;
}

export const errorOf = (response) => [response.status, response.body.error?.code];
