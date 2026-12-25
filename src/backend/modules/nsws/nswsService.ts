/**
 * NIYAMSETU — National Single Window System (NSWS) Simulation Service
 * Smart India Hackathon 2026 | Problem Statement 26262: AICTE Regulation Bureau
 *
 * Sourced from:
 * - AICTE Approval Process & NSWS Portal Registration Guide (2024–27)
 * - Member 2 Research on NSWS Onboarding, emBridge and crypto-tokens
 *
 * GUARDRAIL:
 * SIMULATION ONLY. Never claim live NSWS or AICTE API transactions.
 * Fictional test accounts only. Never collect real PANs or token secrets.
 */

import mongoose from 'mongoose';
import { evaluateDynamicRoute, DynamicRouteResult } from '../../policy/dynamicRouteEngine';
import type { Application } from '../../../shared/contracts';

export interface NSWSSimulatedProfile {
  investorId: string;
  entityName: string;
  entityType: 'Trust' | 'Society' | 'Section 8 Company' | 'Government / Autonomous';
  contactPerson: string;
  email: string;
  mobile: string;
  pan: string;
  panVerified: boolean;
  dscVerified: boolean;
  dscDetails?: {
    certSerialNumber: string;
    signatoryName: string;
    tokenType: 'ePass2003Auto USB Cryptographic Token' | 'mSigner Soft Token PKI' | (string & {});
    verifiedAt: string;
  };
  onboardedAt: string;
}

export interface NSWSSubmissionPayload {
  investorId: string;
  institutionName: string;
  institutionId?: string;
  institutionCode?: string;
  region: 'Western' | 'South-Central' | 'Northern' | 'Eastern' | 'Southern' | 'Central' | 'North-West' | 'South-Western';
  state: string;
  city: string;
  address: string;
  category: 'new_institution' | 'increase_intake' | 'extension_of_approval' | 'restoration_or_shifting';
  session: string;
  program: 'engineering' | 'management' | 'pharmacy' | 'applied_arts';
  course: string;
  currentIntake: number;
  proposedIntake: number;
  nbaAccredited?: boolean;
  nbaValidTill?: string;
  siteVerificationRequired?: boolean;
  landAreaAcre: number;
  builtUpAreaSqm: number;
  terChargesPaidInr: number;
}

// In-memory store of simulated NSWS profiles
export const simulatedProfiles: Map<string, NSWSSimulatedProfile> = new Map([
  [
    'NSWS-INV-DEMO-01',
    {
      investorId: 'NSWS-INV-DEMO-01',
      entityName: 'Pratibha Educational & Welfare Trust',
      entityType: 'Trust',
      contactPerson: 'Dr. R. K. Verma',
      email: 'trustee.verma@demo-institution.org',
      mobile: '+91 98765 43210',
      pan: 'AAATP1234F',
      panVerified: true,
      dscVerified: true,
      dscDetails: {
        certSerialNumber: 'CCA-DEMO-2026-9988',
        signatoryName: 'Dr. R. K. Verma (Authorized Trustee)',
        tokenType: 'ePass2003Auto USB Cryptographic Token',
        verifiedAt: '2026-10-25T10:00:00.000Z'
      },
      onboardedAt: '2026-10-25T10:00:00.000Z'
    }
  ]
]);

export async function persistNSWSProfileToMongo(profile: NSWSSimulatedProfile): Promise<void> {
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.collection('nsws_profiles').updateOne(
        { investorId: profile.investorId },
        { $set: profile },
        { upsert: true }
      );
    }
  } catch {
    // Non-blocking fallback
  }
}

export async function syncNSWSProfilesFromMongo(): Promise<number> {
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      const profiles = await mongoose.connection.db.collection('nsws_profiles').find({}).toArray();
      let count = 0;
      for (const raw of profiles) {
        const p = { ...(raw as any) };
        delete p._id;
        if (p?.investorId) {
          simulatedProfiles.set(p.investorId, p as NSWSSimulatedProfile);
          count++;
        }
      }
      return count;
    }
  } catch {
    // Non-blocking
  }
  return 0;
}

export function onboardInvestor(data: {
  entityName: string;
  entityType: NSWSSimulatedProfile['entityType'];
  contactPerson: string;
  email: string;
  mobile: string;
  investorId?: string;
  pan?: string;
  institutionId?: string;
}): NSWSSimulatedProfile {
  let investorId = data.investorId;
  if (!investorId) {
    if (data.pan && /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(data.pan)) {
      investorId = `NSWS-INV-${data.pan.toUpperCase()}`;
    } else if (data.institutionId) {
      investorId = `NSWS-INV-${data.institutionId.replace(/[^A-Za-z0-9]/g, '')}`;
    } else {
      const slug = data.entityName.replace(/[^A-Za-z0-9]/g, '').slice(0, 10).toUpperCase();
      investorId = `NSWS-INV-${slug || 'DEMO'}`;
    }
  }

  // Reuse existing profile if already onboarded to preserve idempotency
  const existing = simulatedProfiles.get(investorId);
  if (existing) {
    existing.entityName = data.entityName || existing.entityName;
    existing.contactPerson = data.contactPerson || existing.contactPerson;
    existing.email = data.email || existing.email;
    existing.mobile = data.mobile || existing.mobile;
    if (data.pan) {
      existing.pan = data.pan.toUpperCase();
      existing.panVerified = true;
    }
    void persistNSWSProfileToMongo(existing);
    return existing;
  }

  const profile: NSWSSimulatedProfile = {
    investorId,
    entityName: data.entityName,
    entityType: data.entityType,
    contactPerson: data.contactPerson,
    email: data.email,
    mobile: data.mobile,
    pan: data.pan ? data.pan.toUpperCase() : '',
    panVerified: Boolean(data.pan),
    dscVerified: false,
    onboardedAt: new Date().toISOString()
  };
  simulatedProfiles.set(investorId, profile);
  void persistNSWSProfileToMongo(profile);
  return profile;
}

export function verifyPan(investorId: string, panNumber: string): { success: boolean; pan: string; message: string } {
  const profile = simulatedProfiles.get(investorId);
  if (!profile) throw new Error('NSWS Investor profile not found.');

  // Validate format (5 letters, 4 digits, 1 letter)
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  if (!panRegex.test(panNumber.toUpperCase())) {
    throw new Error('Invalid PAN format. Sample valid demo format: AAATP1234F');
  }

  profile.pan = panNumber.toUpperCase();
  profile.panVerified = true;
  simulatedProfiles.set(investorId, profile);
  void persistNSWSProfileToMongo(profile);

  return {
    success: true,
    pan: profile.pan,
    message: 'SIMULATED: PAN record verified via simulated Income Tax Department database.'
  };
}

export function verifyDSC(investorId: string): { success: boolean; dscDetails: any; message: string } {
  const profile = simulatedProfiles.get(investorId);
  if (!profile) throw new Error('NSWS Investor profile not found.');
  if (!profile.panVerified) throw new Error('PAN must be verified before DSC authentication.');

  profile.dscVerified = true;
  profile.dscDetails = {
    certSerialNumber: `CCA-DEMO-${Date.now().toString().slice(-4)}`,
    signatoryName: `${profile.contactPerson} (${profile.entityName})`,
    tokenType: 'ePass2003Auto USB Cryptographic Token',
    verifiedAt: new Date().toISOString()
  };
  simulatedProfiles.set(investorId, profile);
  void persistNSWSProfileToMongo(profile);

  return {
    success: true,
    dscDetails: profile.dscDetails,
    message: 'SIMULATED: emBridge USB crypto-token signature validated successfully.'
  };
}

export function buildApplicationFromNSWS(payload: NSWSSubmissionPayload): {
  application: Application;
  routeExplanation: DynamicRouteResult;
} {
  const panVal = (payload as any).pan;
  const investorId = payload.investorId || (payload as any).nswsReference || (panVal ? Array.from(simulatedProfiles.values()).find(p => p.pan === panVal)?.investorId : undefined) || (panVal ? ('NSWS-INV-' + panVal) : undefined);
  let profile = investorId ? simulatedProfiles.get(investorId) : undefined;
  if (!profile && investorId) {
    profile = {
      investorId,
      entityName: payload.institutionName || 'Applicant Institution',
      entityType: 'Trust',
      contactPerson: (payload as any).signatoryName || 'Authorized Signatory',
      email: 'applicant@aicte.gov.in',
      mobile: '+91 98765 43210',
      pan: (payload as any).pan || 'AAACB1234F',
      panVerified: true,
      dscVerified: true,
      onboardedAt: new Date().toISOString()
    };
    simulatedProfiles.set(investorId, profile);
  }
  if (!profile) throw new Error('NSWS Investor profile not found.');

  if ((payload as any).pan) profile.panVerified = true;
  if ((payload as any).dscTokenSerial || (payload as any).dscSigned) profile.dscVerified = true;

  if (!profile.panVerified || !profile.dscVerified) {
    throw new Error('PRECONDITION_FAILED: Both PAN and DSC authentication must be successfully simulated before application submission.');
  }

  const nowIso = new Date().toISOString();

  // Deterministic Application ID & Reference generation (Idempotent NSWS intake)
  const instRaw = (payload.institutionId || (payload as any).institutionCode || profile.investorId || 'INST').replace(/^INST-/, '');
  const catRaw = (payload.category || (payload as any).facts?.category || 'INTAKE').replace(/[^A-Za-z0-9]/g, '-').slice(0, 10).toUpperCase();

  const appId = (payload as any).id || (payload as any).applicationId || `APP-2026-NSWS-${instRaw.toUpperCase()}-${catRaw}`;
  const reference = (payload as any).reference || (payload as any).applicationNumber || `1-NSWS-${instRaw.toUpperCase()}-${catRaw}`;

  const nestedFacts = (payload as any).facts || {};
  // Evaluate route dynamically using source-grounded route engine
  const factsForRoute = {
    ...nestedFacts,
    ...payload,
    category: payload.category || nestedFacts.category,
    session: payload.session || nestedFacts.session || '2026-27',
    program: payload.program || nestedFacts.program,
    level: (payload as any).level || nestedFacts.level,
    existingIntake: (payload as any).existingIntake ?? nestedFacts.existingIntake ?? payload.currentIntake ?? nestedFacts.currentIntake,
    currentIntake: payload.currentIntake ?? nestedFacts.currentIntake ?? (payload as any).existingIntake ?? nestedFacts.existingIntake,
    proposedIntake: payload.proposedIntake || nestedFacts.proposedIntake,
    nbaAccredited: (payload.nbaAccredited ?? nestedFacts.nbaAccredited) ?? false,
    nbaScore: (payload as any).nbaScore ?? nestedFacts.nbaScore,
    nbaValidTill: payload.nbaValidTill || nestedFacts.nbaValidTill,
    accreditedCoursesCount: (payload as any).accreditedCoursesCount ?? nestedFacts.accreditedCoursesCount,
    siteVerificationRequired: payload.siteVerificationRequired ?? nestedFacts.siteVerificationRequired ?? false,
    isRegionalLanguageCourse: (payload as any).isRegionalLanguageCourse ?? nestedFacts.isRegionalLanguageCourse ?? false,
    landAreaAcre: (payload as any).landAreaAcre ?? nestedFacts.landAreaAcre,
    builtUpAreaSqM: (payload as any).builtUpAreaSqM ?? nestedFacts.builtUpAreaSqM ?? (payload as any).builtUpAreaSqm ?? nestedFacts.builtUpAreaSqm,
    institutionType: (payload as any).institutionType || nestedFacts.institutionType || (payload.category === 'new_institution' ? 'new' : 'existing'),
    coreBranchesCount: (payload as any).coreBranchesCount ?? nestedFacts.coreBranchesCount,
    nonCsCoreBranchesCount: (payload as any).nonCsCoreBranchesCount ?? nestedFacts.nonCsCoreBranchesCount,
    passOutBatchesCount: (payload as any).passOutBatchesCount ?? nestedFacts.passOutBatchesCount,
    isPartialProgrammeApplication: (payload as any).isPartialProgrammeApplication ?? nestedFacts.isPartialProgrammeApplication ?? false,
    terChargesPaidInr: (payload as any).terChargesPaidInr ?? nestedFacts.terChargesPaidInr
  };

  const routeResult = evaluateDynamicRoute(factsForRoute);

  const application: Application = {
    id: appId,
    reference,
    institutionId: (payload as any).institutionId || `INST-${appId.slice(-5)}`,
    regionId: (payload.region || (payload as any).regionId || 'Western') as any,
    category: (payload.category || 'increase_intake') as any,
    session: payload.session || '2026-27',
    facts: {
      ...nestedFacts,
      institutionName: String(payload.institutionName || nestedFacts.institutionName || profile.entityName || (payload as any).institutionId || '').trim(),
      entityName: profile.entityName,
      entityType: profile.entityType,
      contactPerson: profile.contactPerson,
      email: profile.email,
      mobile: profile.mobile,
      pan: profile.pan,
      dscSignatory: profile.dscDetails?.signatoryName || (payload as any).signatoryName,
      city: payload.city,
      state: payload.state,
      address: payload.address,
      program: payload.program || nestedFacts.program,
      course: payload.course || nestedFacts.course,
      existingIntake: (payload as any).existingIntake ?? nestedFacts.existingIntake ?? payload.currentIntake ?? nestedFacts.currentIntake,
    currentIntake: payload.currentIntake ?? nestedFacts.currentIntake ?? (payload as any).existingIntake ?? nestedFacts.existingIntake,
      proposedIntake: payload.proposedIntake || nestedFacts.proposedIntake,
      nbaAccredited: (payload.nbaAccredited ?? nestedFacts.nbaAccredited) || false,
      nbaValidTill: payload.nbaValidTill,
      siteVerificationRequired: payload.siteVerificationRequired || false,
      landAreaAcre: payload.landAreaAcre,
      builtUpAreaSqm: payload.builtUpAreaSqm,
      terChargesPaidInr: payload.terChargesPaidInr,
      intakeChannel: 'NSWS_SIMULATION',
      isDemo: true,
      policyVersionPinned: routeResult.ruleVersion || 'AY-2026-27-V1',
      intakeFormulaApplied: routeResult.allowedIntakeCalculation?.formulaApplied || 'Standard Intake Formula',
      nswsInvestorId: investorId,
      submittedAt: nowIso
    },
    policyRevisionId: routeResult.policyRevisionId,
    state: routeResult.result === 'review_required' ? 'policy_review_required' : 'submitted',
    version: 1,
    route: {
      policyRevisionId: routeResult.policyRevisionId,
      session: payload.session || '2026-27',
      category: (payload.category || 'increase_intake') as any,
      evaluatedFacts: routeResult.evaluatedFacts,
      result: routeResult.result,
      stages: routeResult.result === 'review_required' ? [] : routeResult.stages,
      reasons: routeResult.reasons,
      sources: routeResult.sources,
      reviewReasons: routeResult.result === 'review_required' ? ((routeResult.unresolvedFlags && routeResult.unresolvedFlags.length > 0) ? routeResult.unresolvedFlags : (routeResult.reasons && routeResult.reasons.length > 0) ? routeResult.reasons : ['Statutory policy review required under AICTE norms']) : undefined
    },
    stageEnteredAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  return { application, routeExplanation: routeResult };
}
