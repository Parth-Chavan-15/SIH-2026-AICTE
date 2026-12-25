import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { createCompanionApp } from '../../src/backend/companionApp';
import { initMongoDatabase } from '../../src/backend/persistence/mongoInit';
import { createMongoStorage, REQUIRED_INDEXES } from '../../src/backend/persistence/mongoCore';
import { getIdentity } from '../../src/backend/security/identity';
import {
  getActiveInstitutionScope,
  isApplicationForScope,
  isNotificationForRole,
} from '../../src/utils/institutionScope';
import { CouncilSACAppealsView } from '../../src/features/ca/CouncilSACAppealsView';
import { NSWSSimulationView, ALL_SIMULATION_OPTIONS } from '../../src/features/nsws/NSWSSimulationView';
import { AppProvider } from '../../src/context/AppContext';

describe('Section 1 — Critical Runtime Bugs, Persistence Across Restarts & NSWS Pre-Seeded Replay', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('supports /api/v1/auth/demo-quick-access for all 7 NSWS pre-seeded presets including batu-shifting and boundary-x360', async () => {
    const { app } = createCompanionApp();
    const targets: Array<{ key: string; expectedEmailActorId: string; expectedInst: string }> = [
      { key: 'coep', expectedEmailActorId: 'usr-inst-coep', expectedInst: 'INST-SOUTH' },
      { key: 'giits', expectedEmailActorId: 'usr-inst-giits', expectedInst: 'INST-NORTH' },
      { key: 'pdimtr', expectedEmailActorId: 'usr-inst-pdimtr', expectedInst: 'INST-WEST' },
      { key: 'apex', expectedEmailActorId: 'usr-inst-apex', expectedInst: 'INST-APEX' },
      { key: 'batu', expectedEmailActorId: 'usr-inst-batu', expectedInst: 'INST-BATU' },
      { key: 'batu-shifting', expectedEmailActorId: 'usr-inst-batu', expectedInst: 'INST-BATU' },
      { key: 'vvit', expectedEmailActorId: 'usr-inst-vvit', expectedInst: 'INST-VVIT' },
      { key: 'boundary-x360', expectedEmailActorId: 'usr-inst-vvit', expectedInst: 'INST-VVIT' },
    ];

    for (const target of targets) {
      const res = await request(app)
        .post('/api/v1/auth/demo-quick-access')
        .set('Origin', 'http://localhost:3000')
        .send({ personaId: target.key });
      expect(res.status, `quick-access failed for ${target.key}`).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.actor.id).toBe(target.expectedEmailActorId);
      expect(res.body.data.actor.institutionIds).toContain(target.expectedInst);
    }
  });

  it('replays live progressed state (without resetting or duplicating) when pre-seeded NSWS cases are re-submitted', async () => {
    const { app, storage } = createCompanionApp();

    // 1. Submit COEP preset through NSWS intake
    const onboardRes = await request(app)
      .post('/api/v1/nsws/onboard')
      .send({
        entityName: 'College of Engineering Pune (COEP Tech Univ)',
        entityType: 'Trust',
        signatoryName: 'Dr. Anand Deshpande',
        email: 'principal@coep.ac.in',
        mobile: '9822001122',
        pan: 'AAACB1234F',
      });
    expect(onboardRes.status).toBe(200);
    const investorId = onboardRes.body.data.investorId;

    const submitPayload = {
      id: 'APP-2026-NSWS-COEP',
      reference: '1-NSWS-COEP-2026',
      idempotencyKey: 'NSWS-2026-coep',
      nswsReference: investorId,
      institutionName: 'College of Engineering Pune (COEP Tech Univ)',
      institutionId: 'INST-SOUTH',
      regionId: 'Western',
      category: 'increase_intake',
      session: '2026-27',
      pan: 'AAACB1234F',
      signatoryName: 'Dr. Anand Deshpande',
      email: 'principal@coep.ac.in',
      mobile: '9822001122',
      dscTokenSerial: 'EP2003-8841-A99B',
      facts: {
        institutionName: 'College of Engineering Pune (COEP Tech Univ)',
        category: 'increase_intake',
        program: 'Engineering and Technology',
        level: 'Under Graduate',
        existingIntake: 120,
        proposedIntake: 180,
        nbaAccredited: true,
        nbaScore: 680,
        region: 'Western',
      },
    };

    const firstSubmit = await request(app).post('/api/v1/nsws/submit').send(submitPayload);
    expect([200, 201]).toContain(firstSubmit.status);
    expect(firstSubmit.body.data.application.id).toBe('APP-2026-NSWS-COEP');
    expect(firstSubmit.body.data.application.state).toBe('submitted');

    // 2. Advance the persisted case state as an officer (simulating workflow progression before later NSWS revisit)
    const reviewerRes = await request(app)
      .post('/api/v1/auth/demo-quick-access')
      .set('Origin', 'http://localhost:3000')
      .send({ personaId: 'scrutiny' });
    const reviewerCookie = reviewerRes.headers['set-cookie']?.[0]?.split(';')?.[0];

    const scrutinySignRes = await request(app)
      .post('/api/v1/applications/APP-2026-NSWS-COEP/scrutiny')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', reviewerCookie!)
      .send({
        checklistVersion: '1.0',
        expectedVersion: 1,
        idempotencyKey: 'TEST-PROG-COEP-NSWS-SIGN-1',
        items: [
          { itemId: 'LAND-01', result: 'accepted', reason: 'Title deed verified' },
          { itemId: 'BUILD-01', result: 'accepted', reason: 'Structural certificate verified' },
        ],
      });
    expect(scrutinySignRes.status).toBe(200);

    // 3. User returns via NSWS intake and selects the COEP preset again -> must retrieve live state!
    const replaySubmit = await request(app).post('/api/v1/nsws/submit').send(submitPayload);
    expect(replaySubmit.status).toBe(200);
    expect(replaySubmit.body.duplicateDetected).toBe(true);
    expect(replaySubmit.body.alreadySubmitted).toBe(true);
    expect(replaySubmit.body.data.application.id).toBe('APP-2026-NSWS-COEP');
    expect(replaySubmit.body.data.application.state).toBe('decision_pending');
    expect(replaySubmit.body.data.application.version).toBeGreaterThan(1);
    expect(storage.inspect().cases.filter((c: any) => c.id === 'APP-2026-NSWS-COEP')).toHaveLength(1);
  });

  it('aligns boundary-x360 preset email with principal@vvit.ac.in and resolves institution scopes cleanly', () => {
    const boundaryPreset = ALL_SIMULATION_OPTIONS.find((p) => p.id === 'boundary-x360');
    expect(boundaryPreset).toBeDefined();
    expect(boundaryPreset?.email).toBe('principal@vvit.ac.in');

    // Scope mapping with actor hints & tenant isolation
    const vvitScope = getActiveInstitutionScope({
      id: 'usr-inst-vvit',
      roles: ['institution'],
      permissions: ['case.read'],
      scope: 'scoped',
      institutionIds: ['INST-VVIT'],
      regionIds: ['Western'],
    });
    expect(vvitScope.key).toBe('vvit');
    expect(
      isApplicationForScope(
        {
          id: 'APP-2026-NSWS-BOUNDARY-X360',
          applicationNumber: '1-NSWS-BOUNDARY-X360-2026',
          institutionName: 'Vidya Vardhini Institute of Technology',
          institutionCode: 'INST-VVIT',
        } as any,
        vvitScope
      )
    ).toBe(true);

    expect(
      isNotificationForRole(
        {
          id: 'N-VVIT-NSWS',
          title: 'Boundary Hold',
          message: 'Case routed for review',
          category: 'Workflow',
          applicationId: 'APP-2026-NSWS-BOUNDARY-X360',
          institutionId: 'INST-VVIT',
          targetRole: 'institution',
          isRead: false,
        } as any,
        1,
        vvitScope
      )
    ).toBe(true);
  });

  it('preserves canonical case progress on initMongoDatabase when applications already exist ($setOnInsert only) and hydrates custom scopes', async () => {
    const applicationUpdates: Array<{ filter: any; update: any; options: any }> = [];
    const institutionUpdates: Array<{ filter: any; update: any; options: any }> = [];

    const mockCollection = (name: string) => ({
      countDocuments: async () => (name === 'applications' ? 7 : 0),
      listIndexes: () => ({ toArray: async () => [] }),
      createIndex: async () => name,
      updateOne: async (filter: any, update: any, options: any) => {
        if (name === 'applications') applicationUpdates.push({ filter, update, options });
        if (name === 'institutions') institutionUpdates.push({ filter, update, options });
        return { matchedCount: 1, modifiedCount: 0 };
      },
      insertMany: async () => ({ insertedCount: 0 }),
      find: () => ({
        sort: () => ({
          toArray: async () => [],
        }),
        toArray: async () =>
          name === 'applications'
            ? [
                {
                  caseData: { institutionId: 'INST-PERSISTED-CUSTOM', regionId: 'Western' },
                  institutionCode: 'INST-PERSISTED-CUSTOM',
                  region: 'Western',
                },
              ]
            : [],
      }),
      findOne: async () => null,
    });

    vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose as any);
    vi.spyOn(mongoose, 'connection', 'get').mockReturnValue({
      readyState: 1,
      name: 'niyamsetu_dev',
      db: {
        listCollections: () => ({
          toArray: async () => [{ name: 'applications' }, { name: 'institutions' }],
        }),
        createCollection: async () => ({}),
        collection: mockCollection,
      },
    } as any);

    const result = await initMongoDatabase('mongodb://127.0.0.1:27017/niyamsetu_dev');
    expect(result.connected).toBe(true);
    expect(applicationUpdates.length).toBeGreaterThan(0);

    for (const u of applicationUpdates) {
      expect(u.update.$setOnInsert).toBeDefined();
      expect(u.update.$set).toBeUndefined();
      expect(u.options.upsert).toBe(true);
    }
    for (const u of institutionUpdates) {
      expect(u.update.$setOnInsert).toBeDefined();
      expect(u.update.$set).toBeUndefined();
    }

    const customAcc = getIdentity().findAccount('INST-PERSISTED-CUSTOM');
    expect(customAcc).toBeDefined();
    expect(customAcc?.email).toBe('principal@custom.ac.in');
  });

  it('eliminates selectedOrder and unhoisted queryCriteria ReferenceError bugs and renders SAC/NSWS views cleanly', () => {
    const sacSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/ca/CouncilSACAppealsView.tsx'),
      'utf-8'
    );
    expect(sacSrc).not.toContain('selectedOrder');

    const nswsRouteSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/backend/modules/nsws/nswsRoutes.ts'),
      'utf-8'
    );
    const declIdx = nswsRouteSrc.indexOf('const queryCriteria: any[]');
    const mongoGuardIdx = nswsRouteSrc.indexOf('if (mongoose.connection?.readyState === 1)', declIdx - 300);
    expect(declIdx).toBeGreaterThan(-1);
    expect(declIdx).toBeLessThan(mongoGuardIdx);

    const sacHtml = renderToStaticMarkup(
      <AppProvider>
        <CouncilSACAppealsView />
      </AppProvider>
    );
    expect(sacHtml.length).toBeGreaterThan(50);

    const nswsHtml = renderToStaticMarkup(
      <AppProvider>
        <NSWSSimulationView isUnauthenticatedFlow={true} />
      </AppProvider>
    );
    expect(nswsHtml).toContain('National Single Window System');
    expect(nswsRouteSrc).not.toContain('beforeState: undefined');
  });

  it('parses CoreAudit rows containing legacy beforeState: null or tamperProofHash cleanly in storage.history()', async () => {
    const queryObj = (result: any) => ({
      session() { return this; },
      lean() { return this; },
      sort() { return this; },
      async exec() { return result; },
    });
    const fakeConn = {
      readyState: 1,
      db: {
        admin: () => ({ command: async () => ({ isWritablePrimary: true, logicalSessionTimeoutMinutes: 30 }) }),
        collection: (name: string) => ({
          listIndexes: () => ({
            toArray: async () => REQUIRED_INDEXES.filter(([c]) => c === name).map(([, key, sparse]) => ({ key: { [key]: 1 }, unique: true, sparse })),
          }),
        }),
      },
    } as any;

    const appDoc = {
      id: 'APP-TEST-AUD-1',
      reference: '1-TEST-AUD',
      institutionId: 'INST-SOUTH',
      regionId: 'Western',
      category: 'increase_intake',
      session: '2026-27',
      facts: {},
      policyRevisionId: 'POL-TEST-1',
      state: 'submitted',
      route: {
        policyRevisionId: 'POL-TEST-1',
        session: '2026-27',
        category: 'increase_intake',
        evaluatedFacts: {},
        result: 'selected',
        stages: ['submitted'],
        reasons: ['OK'],
        sources: [{ documentId: 'DOC-1', title: 'APH', location: 'p.1', sourceRevision: 'v1', reviewState: 'reviewed' }],
      },
      version: 1,
      stageEnteredAt: '2026-12-25T00:00:00.000Z',
      createdAt: '2026-12-25T00:00:00.000Z',
      updatedAt: '2026-12-25T00:00:00.000Z',
    };

    const storage = createMongoStorage({
      connection: fakeConn,
      models: {
        application: { find: () => queryObj([{ caseData: appDoc }]) },
        audit: {
          find: () =>
            queryObj([
              {
                id: 'AUDIT-NSWS-TEST-1',
                data: {
                  id: 'AUDIT-NSWS-TEST-1',
                  occurredAt: '2026-12-25T06:11:39.636Z',
                  actorId: 'NSWS_PORTAL_SIMULATION',
                  requestId: 'REQ-NSWS-1',
                  applicationId: 'APP-TEST-AUD-1',
                  action: 'APPLICATION_INGESTED_VIA_NSWS',
                  beforeState: null,
                  afterState: 'submitted',
                  caseVersion: 1,
                  reason: 'NSWS test',
                  evidenceVersionIds: [],
                  tamperProofHash: 'abc123',
                },
              },
            ]),
        },
        outbox: {},
        receipt: {},
      },
    });

    const rows = await storage.history({
      id: 'usr-admin',
      roles: ['policy_admin'],
      permissions: ['case.read', 'history.read'],
      scope: 'global',
      institutionIds: [],
      regionIds: [],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('AUDIT-NSWS-TEST-1');
    expect((rows[0] as any).tamperProofHash).toBe('abc123');
  });
});
