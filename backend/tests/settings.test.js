import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './testDb.js';
import { loginAdmin, registerUser, createProduct } from './helpers.js';

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await closeTestDb();
});

beforeEach(async () => {
  await clearTestDb();
});

describe('Paramètres de la boutique', () => {
  it('renvoie les réglages par défaut publiquement', async () => {
    const res = await request(app).get('/api/settings');

    expect(res.statusCode).toBe(200);
    expect(res.body.appName).toBe('NovaTech');
    expect(res.body.social).toEqual(
      expect.objectContaining({ facebook: '', instagram: '' })
    );
  });

  it('permet à un admin de modifier les réglages', async () => {
    const admin = await loginAdmin(app);

    const updated = await request(app)
      .put('/api/admin/settings')
      .set(bearer(admin.body.token))
      .send({
        appName: 'NovaStore',
        email: 'hello@novastore.tn',
        phone: '+216 70 000 000',
        fax: '+216 70 000 001',
        address: '10 rue du Test, Tunis',
        hoursOpen: '08:00',
        hoursClose: '19:00',
        social: { facebook: 'https://facebook.com/novastore' }
      });

    expect(updated.statusCode).toBe(200);
    expect(updated.body.appName).toBe('NovaStore');
    expect(updated.body.hoursClose).toBe('19:00');
    expect(updated.body.social.facebook).toBe('https://facebook.com/novastore');

    const publicRes = await request(app).get('/api/settings');
    expect(publicRes.body.appName).toBe('NovaStore');
  });

  it('refuse la modification par un client (403)', async () => {
    const customer = await registerUser(app);
    const res = await request(app)
      .put('/api/admin/settings')
      .set(bearer(customer.body.token))
      .send({ appName: 'Pirate' });

    expect(res.statusCode).toBe(403);
  });

  it('refuse un nom trop court (400)', async () => {
    const admin = await loginAdmin(app);
    const res = await request(app)
      .put('/api/admin/settings')
      .set(bearer(admin.body.token))
      .send({ appName: 'A' });

    expect(res.statusCode).toBe(400);
  });
});

describe('Marques', () => {
  it('crée, liste, modifie et supprime une marque', async () => {
    const admin = await loginAdmin(app);

    const created = await request(app)
      .post('/api/admin/brands')
      .set(bearer(admin.body.token))
      .send({ name: 'BMAX', logoUrl: '/api/media/logo', website: 'https://bmax.example' });

    expect(created.statusCode).toBe(201);

    const list = await request(app).get('/api/brands');
    expect(list.statusCode).toBe(200);
    expect(list.body[0].name).toBe('BMAX');

    const updated = await request(app)
      .put(`/api/admin/brands/${created.body._id}`)
      .set(bearer(admin.body.token))
      .send({ name: 'BMAX Pro' });

    expect(updated.statusCode).toBe(200);
    expect(updated.body.name).toBe('BMAX Pro');

    const removed = await request(app)
      .delete(`/api/admin/brands/${created.body._id}`)
      .set(bearer(admin.body.token));

    expect(removed.statusCode).toBe(200);
    expect((await request(app).get('/api/brands')).body).toHaveLength(0);
  });

  it('refuse la gestion des marques à un client (403)', async () => {
    const customer = await registerUser(app);
    const res = await request(app)
      .post('/api/admin/brands')
      .set(bearer(customer.body.token))
      .send({ name: 'Interdite' });

    expect(res.statusCode).toBe(403);
  });
});

describe('Marque produit', () => {
  it('enregistre la marque d’un produit', async () => {
    const admin = await loginAdmin(app);

    const res = await request(app)
      .post('/api/admin/products')
      .set(bearer(admin.body.token))
      .send({
        name: 'Portable BMAX',
        description: 'Portable avec marque.',
        price: 999,
        category: 'Ordinateurs',
        stock: 3,
        brand: 'BMAX'
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.brand).toBe('BMAX');

    const direct = await createProduct({ name: 'Autre', brand: 'HP' });
    expect(direct.brand).toBe('HP');
  });
});
