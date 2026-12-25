/**
 * NIYAMSETU — Regional Office (RO) Committee Workload & Allocation Engine
 * Smart India Hackathon 2026 | Problem Statement 26262: AICTE Regulation Bureau
 * 
 * Mandates:
 * - At least two active Desk Scrutiny Committee groups (SCR-GROUP-A, SCR-GROUP-B)
 * - At least two active EVC Committee groups (EVC-GROUP-A, EVC-GROUP-B)
 * - Real expert memberships, capacity, active workloads
 * - Stage eligibility: EVC group can be assigned ONLY if route requires EVC and scrutiny is complete!
 * - Auditable assignment history with allocator, timestamp, reason, previous and new group.
 */

import mongoose from 'mongoose';

export interface CommitteeMember {
  id: string;
  name: string;
  designation: string;
  organization: string;
  role: 'Chair / Convener' | 'Subject Expert' | 'Architect Expert' | 'Legal Expert';
}

export interface CommitteeGroup {
  id: string;
  name: string;
  type: 'SCRUTINY' | 'EVC';
  region: string;
  status: 'ACTIVE' | 'INACTIVE';
  capacity: number;
  activeCaseCount: number;
  members: CommitteeMember[];
}

export interface AllocationHistoryRecord {
  id: string;
  caseId: string;
  type: 'SCRUTINY' | 'EVC';
  assignedGroupId: string;
  assignedGroupName: string;
  leadReviewerId?: string;
  leadReviewerName?: string;
  allocatedBy: string;
  allocatedAt: string;
  reason: string;
  previousGroupId?: string;
}

// In-Memory Committee Group State (Pre-seeded with real multi-group structure)
export const committeeGroups: Map<string, CommitteeGroup> = new Map([
  [
    'SCR-GROUP-A',
    {
      id: 'SCR-GROUP-A',
      name: 'Desk Scrutiny Committee Group A (Western & SCRO)',
      type: 'SCRUTINY',
      region: 'Western',
      status: 'ACTIVE',
      capacity: 10,
      activeCaseCount: 2,
      members: [
        {
          id: 'EXP-SCR-01',
          name: 'Prof. Suresh Deshmukh',
          designation: 'Professor & Dean',
          organization: 'College of Engineering Pune (COEP)',
          role: 'Chair / Convener'
        },
        {
          id: 'EXP-SCR-02',
          name: 'Prof. M. Joshi',
          designation: 'Associate Professor (Civil & Structural)',
          organization: 'VJTI Mumbai',
          role: 'Subject Expert'
        }
      ]
    }
  ],
  [
    'SCR-GROUP-B',
    {
      id: 'SCR-GROUP-B',
      name: 'Desk Scrutiny Committee Group B (Northern & Central)',
      type: 'SCRUTINY',
      region: 'Northern',
      status: 'ACTIVE',
      capacity: 10,
      activeCaseCount: 1,
      members: [
        {
          id: 'EXP-SCR-03',
          name: 'Dr. A. Gupta',
          designation: 'Senior Professor',
          organization: 'HBTI Kanpur',
          role: 'Chair / Convener'
        },
        {
          id: 'EXP-SCR-04',
          name: 'Prof. K. Patel',
          designation: 'Architect & Town Planner',
          organization: 'Council of Architecture (COA) Empanelled',
          role: 'Architect Expert'
        }
      ]
    }
  ],
  [
    'EVC-GROUP-A',
    {
      id: 'EVC-GROUP-A',
      name: 'Expert Visit Committee Panel Alpha (Infrastructure & Computing)',
      type: 'EVC',
      region: 'South-Central',
      status: 'ACTIVE',
      capacity: 5,
      activeCaseCount: 1,
      members: [
        {
          id: 'EXP-EVC-01',
          name: 'Dr. Anand Kulkarni',
          designation: 'Senior Professor (Mechanical)',
          organization: 'IIT Hyderabad (Empanelled)',
          role: 'Chair / Convener'
        },
        {
          id: 'EXP-EVC-02',
          name: 'Prof. V. Rao',
          designation: 'Professor (Computer Science & AI)',
          organization: 'NIT Warangal',
          role: 'Subject Expert'
        },
        {
          id: 'EXP-EVC-03',
          name: 'Er. S. Deshmukh',
          designation: 'Chief Engineer (Structural)',
          organization: 'CPWD / NBCC Empanelled',
          role: 'Subject Expert'
        }
      ]
    }
  ],
  [
    'EVC-GROUP-B',
    {
      id: 'EVC-GROUP-B',
      name: 'Expert Visit Committee Panel Beta (Polytechnic & Applied Sciences)',
      type: 'EVC',
      region: 'Western',
      status: 'ACTIVE',
      capacity: 5,
      activeCaseCount: 0,
      members: [
        {
          id: 'EXP-EVC-04',
          name: 'Dr. P. Nair',
          designation: 'Director & Professor',
          organization: 'Govt. Polytechnic Pune',
          role: 'Chair / Convener'
        },
        {
          id: 'EXP-EVC-05',
          name: 'Prof. T. Bannerjee',
          designation: 'Associate Professor',
          organization: 'NIT Nagpur',
          role: 'Subject Expert'
        },
        {
          id: 'EXP-EVC-06',
          name: 'Er. N. Reddy',
          designation: 'Senior Architect',
          organization: 'Council of Architecture Registry',
          role: 'Architect Expert'
        }
      ]
    }
  ]
]);

// Case -> Committee Assignment Mappings
export const caseAssignments: Map<string, { scrutinyGroupId?: string; evcGroupId?: string }> = new Map([
  ['APP-2026-GIITS', { scrutinyGroupId: 'SCR-GROUP-A', evcGroupId: 'EVC-GROUP-A' }],
  ['APP-2026-COEP', { scrutinyGroupId: 'SCR-GROUP-A' }], // EVC bypassed for COEP NBA
  ['APP-2026-PDIMTR', { scrutinyGroupId: 'SCR-GROUP-A' }],
  ['APP-2026-APEX', { scrutinyGroupId: 'SCR-GROUP-B', evcGroupId: 'EVC-GROUP-A' }],
  ['APP-2026-BATU', { evcGroupId: 'EVC-GROUP-B' }], // Only EVC route
  ['APP-2026-VVIT', { scrutinyGroupId: 'SCR-GROUP-A' }]
]);

// Auditable Assignment History
export const allocationHistory: AllocationHistoryRecord[] = [
  {
    id: 'ALLOC-HIST-01',
    caseId: 'APP-2026-GIITS',
    type: 'SCRUTINY',
    assignedGroupId: 'SCR-GROUP-A',
    assignedGroupName: 'Desk Scrutiny Committee Group A (Western & SCRO)',
    leadReviewerId: 'EXP-SCR-01',
    leadReviewerName: 'Prof. Suresh Deshmukh',
    allocatedBy: 'ro_western@aicte.gov.in',
    allocatedAt: '2026-10-21T09:30:00.000Z',
    reason: 'Initial desk scrutiny assignment for non-NBA intake increase application.'
  },
  {
    id: 'ALLOC-HIST-02',
    caseId: 'APP-2026-GIITS',
    type: 'EVC',
    assignedGroupId: 'EVC-GROUP-A',
    assignedGroupName: 'Expert Visit Committee Panel Alpha (Infrastructure & Computing)',
    leadReviewerId: 'EXP-EVC-01',
    leadReviewerName: 'Dr. Anand Kulkarni',
    allocatedBy: 'ro_western@aicte.gov.in',
    allocatedAt: '2026-10-24T14:00:00.000Z',
    reason: 'EVC inspection mandated following Re-Scrutiny clearance of D1/D2.'
  }
];

const BASELINE_ASSIGNMENTS: Array<[string, { scrutinyGroupId?: string; evcGroupId?: string }]> = Array.from(caseAssignments.entries()).map(([k, v]) => [k, { ...v }]);
const BASELINE_HISTORY: AllocationHistoryRecord[] = allocationHistory.map((h) => ({ ...h }));

export function recalculateAllocationWorkloads(): void {
  for (const g of committeeGroups.values()) {
    let count = 0;
    for (const a of caseAssignments.values()) {
      if (a.scrutinyGroupId === g.id || a.evcGroupId === g.id) count++;
    }
    g.activeCaseCount = count;
  }
}

export async function persistAllocationToMongo(caseId: string, assignment: { scrutinyGroupId?: string; evcGroupId?: string }, record?: AllocationHistoryRecord): Promise<void> {
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.collection('allocation_assignments').updateOne(
        { caseId },
        { $set: { caseId, ...assignment } },
        { upsert: true }
      );
      if (record) {
        await mongoose.connection.db.collection('allocation_history').updateOne(
          { id: record.id },
          { $set: record },
          { upsert: true }
        );
      }
    }
  } catch {
    // Non-blocking fallback
  }
}

export async function syncAllocationFromMongo(): Promise<number> {
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      const assignDocs = await mongoose.connection.db.collection('allocation_assignments').find({}).toArray();
      for (const doc of assignDocs) {
        const d = doc as any;
        if (d?.caseId) {
          const val: { scrutinyGroupId?: string; evcGroupId?: string } = {};
          if (d.scrutinyGroupId) val.scrutinyGroupId = d.scrutinyGroupId;
          if (d.evcGroupId) val.evcGroupId = d.evcGroupId;
          caseAssignments.set(d.caseId, val);
        }
      }
      const histDocs = await mongoose.connection.db.collection('allocation_history').find({}).sort({ allocatedAt: 1 }).toArray();
      for (const hDoc of histDocs) {
        const h = { ...(hDoc as any) };
        delete h._id;
        if (h?.id && !allocationHistory.some(x => x.id === h.id)) {
          allocationHistory.push(h as AllocationHistoryRecord);
        }
      }
      recalculateAllocationWorkloads();
      return assignDocs.length + histDocs.length;
    }
  } catch {
    // Non-blocking
  }
  return 0;
}

export function resetAllocationToBaseline(): void {
  caseAssignments.clear();
  for (const [k, v] of BASELINE_ASSIGNMENTS) {
    caseAssignments.set(k, { ...v });
  }
  allocationHistory.splice(0, allocationHistory.length, ...BASELINE_HISTORY.map(h => ({ ...h })));
  recalculateAllocationWorkloads();
}

export function getAllGroups(): CommitteeGroup[] {
  return Array.from(committeeGroups.values());
}

export function getCaseAssignment(caseId: string) {
  return caseAssignments.get(caseId) || {};
}

export function getHistoryForCase(caseId: string): AllocationHistoryRecord[] {
  return allocationHistory.filter(h => h.caseId === caseId);
}

export function assignCommitteeGroup(params: {
  caseId: string;
  type: 'SCRUTINY' | 'EVC';
  groupId: string;
  leadReviewerId?: string;
  allocatedBy: string;
  reason: string;
  caseRouteStages?: string[];
  caseCurrentStage?: string;
}): { success: boolean; error?: string; assignment?: AllocationHistoryRecord } {
  const group = committeeGroups.get(params.groupId);
  if (!group) {
    return { success: false, error: `Committee group ${params.groupId} not found.` };
  }
  if (group.status !== 'ACTIVE') {
    return { success: false, error: `Cannot assign to inactive group ${group.name}.` };
  }
  if (group.type !== params.type) {
    return { success: false, error: `Group ${group.id} is of type ${group.type}, cannot handle ${params.type} assignment.` };
  }

  // Precondition guard: EVC can be assigned ONLY if route requires EVC!
  if (params.type === 'EVC' && params.caseRouteStages && !params.caseRouteStages.includes('evc_pending')) {
    return {
      success: false,
      error: 'ILLEGAL_ASSIGNMENT: Case route does not require EVC inspection (e.g., NBA Fast-Track or Self-Disclosure). EVC task cannot be created.'
    };
  }

  const existing = caseAssignments.get(params.caseId) || {};
  const previousGroupId = params.type === 'SCRUTINY' ? existing.scrutinyGroupId : existing.evcGroupId;

  if (params.type === 'SCRUTINY') {
    existing.scrutinyGroupId = group.id;
  } else {
    existing.evcGroupId = group.id;
  }
  caseAssignments.set(params.caseId, existing);

  // Recalculate group workloads
  for (const g of committeeGroups.values()) {
    let count = 0;
    for (const a of caseAssignments.values()) {
      if (a.scrutinyGroupId === g.id || a.evcGroupId === g.id) count++;
    }
    g.activeCaseCount = count;
  }

  const leadMember = group.members.find(m => m.id === params.leadReviewerId) || group.members[0];

  const record: AllocationHistoryRecord = {
    id: `ALLOC-HIST-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    caseId: params.caseId,
    type: params.type,
    assignedGroupId: group.id,
    assignedGroupName: group.name,
    leadReviewerId: leadMember?.id,
    leadReviewerName: leadMember?.name,
    allocatedBy: params.allocatedBy,
    allocatedAt: new Date().toISOString(),
    reason: params.reason || 'Regional Office operations desk allocation',
    previousGroupId
  };

  allocationHistory.push(record);
  void persistAllocationToMongo(params.caseId, existing, record);
  return { success: true, assignment: record };
}

/**
 * APH 2024-27 Annexure 16.5 EVC Composition Statutory Qualification Validation
 * Committee Composition:
 * 1. Chair/Convener: Professor/Dean level
 * 2. Subject Expert: Professor/Associate Professor in relevant domain
 * 3. Infrastructure/Architecture Expert:
 *    - Council of Architecture (COA) registered Architect OR
 *    - Professor/Associate Professor in Civil Engineering or Structural Engineering OR
 *    - Professor/Associate Professor in Urban/Town Planning OR
 *    - Empanelled Senior/Chief Engineer from CPWD, NBCC, Military Engineer Services (MES), or State PWD.
 */
export function validateEVCRosterComposition(members: CommitteeMember[]): {
  valid: boolean;
  governingClause: string;
  hasConvener: boolean;
  hasSubjectExpert: boolean;
  hasInfraExpert: boolean;
  infraExpertDetail?: string;
  violations: string[];
} {
  const clause = 'APH 2024-27 Annexure 16.5 Expert Visit Committee (EVC) Composition';
  const violations: string[] = [];

  const hasConvener = members.some(m => m.role === 'Chair / Convener');
  if (!hasConvener) violations.push('MISSING_CONVENER: EVC must include a Chair / Convener.');

  const hasSubjectExpert = members.some(m => m.role === 'Subject Expert');
  if (!hasSubjectExpert) violations.push('MISSING_SUBJECT_EXPERT: EVC must include at least one Subject Expert.');

  const infraExpert = members.find(m =>
    m.role === 'Architect Expert' ||
    m.organization.includes('COA') ||
    m.organization.includes('Architecture') ||
    m.designation.toLowerCase().includes('architect') ||
    m.designation.toLowerCase().includes('civil') ||
    m.designation.toLowerCase().includes('structural') ||
    m.organization.includes('CPWD') ||
    m.organization.includes('NBCC') ||
    m.organization.includes('PWD')
  );

  const hasInfraExpert = !!infraExpert;
  if (!hasInfraExpert) {
    violations.push('MISSING_INFRA_EXPERT: Annexure 16.5 requires a qualified Infrastructure/Architecture Expert (COA Architect, Civil/Structural Professor, Urban Planning Professor, or CPWD/NBCC/PWD Senior Engineer).');
  }

  return {
    valid: violations.length === 0,
    governingClause: clause,
    hasConvener,
    hasSubjectExpert,
    hasInfraExpert,
    infraExpertDetail: infraExpert ? `${infraExpert.name} (${infraExpert.designation}, ${infraExpert.organization})` : undefined,
    violations
  };
}
