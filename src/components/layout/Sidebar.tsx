import React from 'react';
import { useApp } from '../../context/AppContext';
import { getSession } from '../../services/session';
import { REGULATORY_ROLES } from '../../features/auth/SessionGate';
import { getActiveInstitutionScope, isApplicationForScope, isComplianceForScope, isNotificationForRole } from '../../utils/institutionScope';
import {
  FolderKanban,
  FileCheck,
  CalendarCheck,
  ShieldCheck,
  FileWarning,
  Clock,
  BarChart3,
  History,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Globe2,
  Lock,
  Users,
  MapPin,
  Layers,
  Award,
  Building2,
  Send,
  FileText,
  Bell,
  Scale,
  UploadCloud,
  Gavel,
  X
} from 'lucide-react';

export type RolePortalId = 1 | 2 | 3 | 4 | 5 | 6;
export type NavTab = string;

export interface RoleNavItem {
  id: string;
  label: string;
  icon: any;
  badge?: string | number;
  badgeColor?: string;
}

export const ROLE_NAV_ITEMS: Record<RolePortalId, { portalTitle: string; subtitle: string; items: RoleNavItem[] }> = {
  1: {
    portalTitle: 'Applicant Portal',
    subtitle: 'Technical Institution Signatory Workspace',
    items: [
      { id: 'inst-apps', label: '1. My Applications & Live Status', icon: FolderKanban },
      { id: 'inst-deficiencies', label: '2. Deficiency Responses & Document Cures', icon: FileWarning },
      { id: 'inst-decision-docs', label: '3. Decision Letters (LoA / EoA)', icon: FileText },
      { id: 'inst-renewals', label: '4. Post-Approval Obligations & Undertakings', icon: ShieldCheck },
      { id: 'inst-dossier', label: '5. Document Validity & Lease Expiry', icon: FileCheck },
      { id: 'inst-appeals', label: '6. Applicant Appeals & Grievance Desk', icon: Scale },
      { id: 'notifications', label: '7. Official Notices & Deadline Alerts', icon: Bell },
    ]
  },
  2: {
    portalTitle: 'Scrutiny Committee Cell',
    subtitle: 'Desk Review • Expert Review Panel',
    items: [
      { id: 'scrutiny-eval', label: '1. Desk Scrutiny Evaluation & Deficiencies', icon: FileCheck },
      { id: 'scrutiny-rescrutiny', label: '2. Differential Re-Scrutiny (Locked C3)', icon: Lock },
      { id: 'scrutiny-portal-import', label: '3. Portal Report Ingestion', icon: UploadCloud },
      { id: 'scrutiny-committee', label: '4. Expert Roster & Declarations', icon: Users },
      { id: 'scrutiny-queue', label: '5. Assigned Application Queue', icon: FolderKanban },
      { id: 'notifications', label: '6. Scrutiny SLA Timers & Deadlines', icon: Bell },
    ]
  },
  3: {
    portalTitle: 'EVC Committee Portal',
    subtitle: 'Expert Visit & Physical Inspection Panel',
    items: [
      { id: 'evc-inspect', label: '1. Campus Inspections & Telemetry', icon: MapPin },
      { id: 'evc-reports', label: '2. Signed Inspection Reports', icon: FileText },
      { id: 'notifications', label: '3. Inspection Deadlines & Alerts', icon: Bell },
    ]
  },
  4: {
    portalTitle: 'Regional Office Desk (RO)',
    subtitle: 'Western Regional Office (WRO) • Operations Desk',
    items: [
      { id: 'ro-allocation', label: '1. Committee Allocation & Workloads', icon: Users },
      { id: 'ro-pendency', label: '2. Regional Pendency & SLA Matrix', icon: Clock },
      { id: 'ro-appeals-hearings', label: '3. SHC Hearing', icon: Scale },
      { id: 'ro-obligations', label: '4. Post-Approval Compliance & 4-Clock Timers', icon: ShieldCheck },
      { id: 'notifications', label: '5. Regional Alerts & Escalations', icon: Bell },
    ]
  },
  5: {
    portalTitle: 'Approval Bureau & Council',
    subtitle: 'Competent Authority • Executive Committee Chamber',
    items: [
      { id: 'ca-decision', label: '1. Statutory Decision Gate', icon: Award },
      { id: 'ca-decision-docs', label: '2. Decision Letters & PDF Signing', icon: FileText },
      { id: 'ca-appeals', label: '3. SAC Appeals & Dispositions', icon: Gavel },
      { id: 'notifications', label: '4. Council Alerts & Escalations', icon: Bell },
    ]
  },
  6: {
    portalTitle: 'Central Policy Administration',
    subtitle: 'Policy Engine & WORM Governance',
    items: [
      { id: 'admin-policy', label: '1. Policy Registry & Dynamic Rules', icon: Sliders },
      { id: 'admin-worm', label: '2. WORM Cryptographic Audit Trail', icon: History },
      { id: 'admin-adapters', label: '3. National Ecosystem Endpoints', icon: Globe2 },
      { id: 'admin-analytics', label: '4. Consolidated Statutory Analytics', icon: BarChart3 },
      { id: 'notifications', label: '5. System Alert Logs & Audits', icon: Bell },
    ]
  }
};

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  isMobile: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onToggle,
  isMobile,
}) => {
  const session = getSession();
  const activeActor = session?.actor;
  const { applications, notifications, complianceItems, auditLog } = useApp();

  // Determine active role portal (1-6) - Priority order: Institution -> Regional -> Bureau -> EVC -> Reviewer -> Admin
  const roleNumber: RolePortalId = 
    (activeActor?.id?.startsWith('usr-inst-') || activeActor?.roles?.includes('institution')) ? 1 :
    (activeActor?.id === 'usr-ro-western' || activeActor?.roles?.includes('regional_officer')) ? 4 :
    (activeActor?.id === 'usr-bureau-hq' || activeActor?.roles?.includes('demo_authority') || activeActor?.roles?.includes('bureau_officer')) ? 5 :
    (activeActor?.id === 'usr-evc-chair' || activeActor?.roles?.includes('evc')) ? 3 :
    (activeActor?.id === 'usr-scrutiny-reviewer' || activeActor?.roles?.includes('reviewer')) ? 2 :
    6;

  const currentPortal = ROLE_NAV_ITEMS[roleNumber] || ROLE_NAV_ITEMS[4];

  // Derive dynamic context-aware badges without hardcoded counts
  const getDynamicBadge = (itemId: string): { text: string | number; color?: string } | null => {
    const instScope = getActiveInstitutionScope(activeActor);

    if (itemId === 'inst-apps') {
      const count = applications.filter(a => {
        if (roleNumber !== 1) return true;
        return isApplicationForScope(a, instScope);
      }).length;
      return count > 0 ? { text: count, color: 'bg-blue-600 text-white font-bold' } : null;
    }
    if (itemId === 'inst-deficiencies') {
      const defCount = applications.filter(a => {
        if (roleNumber === 1 && !isApplicationForScope(a, instScope)) return false;
        return a.currentStage === 'Deficiency Communicated' || a.documents?.some(d => d.status === 'Rejected');
      }).length;
      return defCount > 0 ? { text: defCount, color: 'bg-amber-400 text-slate-900 font-bold' } : null;
    }
    if (itemId === 'inst-renewals') {
      const pendingObl = complianceItems.filter(i => isComplianceForScope(i, instScope) && i.status !== 'Verified').length;
      return pendingObl > 0 ? { text: pendingObl, color: 'bg-amber-400 text-slate-900 font-bold' } : null;
    }
    if (itemId === 'ro-obligations') {
      const pendingObl = complianceItems.filter(i => i.status !== 'Verified').length;
      return pendingObl > 0 ? { text: pendingObl, color: 'bg-amber-400 text-slate-900 font-bold' } : null;
    }
    if (itemId === 'notifications') {
      const unread = notifications.filter(n => !n.isRead && isNotificationForRole(n, roleNumber, instScope)).length;
      return unread > 0 ? { text: unread, color: 'bg-rose-600 text-white font-bold' } : null;
    }
    if (itemId === 'scrutiny-eval') {
      const pendingScrutiny = applications.filter(a => a.currentStage === 'Scrutiny in Progress' || a.currentStage === 'Application Submitted').length;
      return pendingScrutiny > 0 ? { text: pendingScrutiny, color: 'bg-amber-400 text-slate-900 font-bold' } : null;
    }
    if (itemId === 'scrutiny-rescrutiny') {
      const pendingRescrutiny = applications.filter(a => a.currentStage === 'Deficiency Communicated').length;
      return pendingRescrutiny > 0 ? { text: pendingRescrutiny, color: 'bg-amber-400 text-slate-900 font-bold' } : null;
    }
    if (itemId === 'evc-inspect') {
      const pendingEVC = applications.filter(
        a =>
          a.currentStage === 'EVC Scheduled' ||
          (a.currentStage === 'Scrutiny Cleared' && (a.route?.stages?.includes('evc_pending') || (a.routeType || '').toLowerCase().includes('evc')))
      ).length;
      return pendingEVC > 0 ? { text: pendingEVC, color: 'bg-purple-600 text-white font-bold' } : null;
    }
    if (itemId === 'ca-decision') {
      const pendingDec = applications.filter(
        a =>
          a.currentStage === 'Executive Committee Approval' ||
          a.currentStage === 'EVC Inspection Completed' ||
          (a as any).state === 'decision_pending' ||
          (a.currentStage === 'Scrutiny Cleared' && (!a.route?.stages?.includes('evc_pending') && !(a.routeType || '').toLowerCase().includes('evc')))
      ).length;
      return pendingDec > 0 ? { text: pendingDec, color: 'bg-rose-600 text-white font-bold' } : null;
    }
    if (itemId === 'admin-worm') {
      return auditLog.length > 0 ? { text: auditLog.length, color: 'bg-emerald-600 text-white font-bold' } : null;
    }
    if (itemId === 'inst-nsws') {
      return { text: 'SIM', color: 'bg-blue-500/40 text-blue-200 font-bold' };
    }
    return null;
  };

  return (
    <>
      {isMobile && isOpen && (
        <div
          className="fixed inset-0 z-40 modal-backdrop"
          onClick={onToggle}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 flex flex-col text-slate-200 transition-all duration-300 ease-in-out ${
          isMobile
            ? isOpen
              ? 'z-50 w-[288px] translate-x-0'
              : 'z-50 -translate-x-full w-[288px]'
            : isOpen
            ? 'z-30 w-[288px] translate-x-0 static'
            : 'z-30 w-[68px] translate-x-0 static'
        }`}
        style={{
          background: 'linear-gradient(180deg, #071A2E 0%, #0A2540 40%, #0B2C4C 100%)',
          borderRight: '1px solid rgba(255,255,255,0.06)',
          boxShadow: '4px 0 24px -4px rgba(0,0,0,0.2)',
        }}
      >
        {/* Role Portal Header */}
        <div
          className="h-[60px] px-4 flex items-center justify-between"
          style={{
            background: 'linear-gradient(180deg, rgba(4,16,29,0.7), transparent)',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-black text-xs text-white shadow-sm ${
                roleNumber === 1 ? 'bg-blue-600' :
                roleNumber === 2 ? 'bg-amber-600' :
                roleNumber === 3 ? 'bg-purple-600' :
                roleNumber === 4 ? 'bg-emerald-600' :
                roleNumber === 5 ? 'bg-rose-600' : 'bg-slate-700'
              }`}
            >
              #{roleNumber}
            </div>
            {isOpen && (
              <div className="overflow-hidden anim-fade-in">
                <span className="font-extrabold text-xs tracking-tight text-white block truncate">
                  {currentPortal.portalTitle}
                </span>
                <span className="text-[10px] text-slate-400 block truncate font-mono">
                  {roleNumber === 1 ? (
                    (activeActor?.id === 'usr-inst-giits' || (activeActor as any)?.email === 'principal@giits.ac.in') ? 'GIITS • ID 1-462589176' :
                    (activeActor?.id === 'usr-inst-pdimtr' || (activeActor as any)?.email === 'principal@pdimtr.ac.in') ? 'PDIMTR • ID 1-109704178' :
                    (activeActor?.id === 'usr-inst-apex' || (activeActor as any)?.email === 'principal@apex.ac.in') ? 'Apex • ID 1-33104928' :
                    (activeActor?.id === 'usr-inst-batu' || (activeActor as any)?.email === 'principal@batu.ac.in') ? 'BATU Lonere • ID 1-19201481' :
                    (activeActor?.id === 'usr-inst-vvit' || (activeActor as any)?.email === 'principal@vvit.ac.in') ? 'VVIT • ID 1-55449921' :
                    (activeActor?.id === 'usr-inst-coep' || (activeActor as any)?.email === 'principal@coep.ac.in') ? 'COEP • ID 1-435789102' :
                    (() => {
                      const instScope = getActiveInstitutionScope(activeActor);
                      const scopedApp = applications.find((a) => isApplicationForScope(a, instScope));
                      if (scopedApp?.institutionName) {
                        return `${scopedApp.institutionName.slice(0, 18)} • ID ${scopedApp.applicationNumber || scopedApp.id || '1-CUSTOM'}`;
                      }
                      try {
                        const active = JSON.parse(localStorage.getItem('sih_active_custom_institution') || 'null');
                        const aName = String(active?.name || '').trim();
                        if (aName && !/^custom\s+techn/i.test(aName)) {
                          return `${aName.slice(0, 18)} • ID ${active.reference || active.id || '1-CUSTOM'}`;
                        }
                      } catch {}
                      return 'Custom Institution • ID 1-CUSTOM';
                    })()
                  ) : currentPortal.subtitle}
                </span>
              </div>
            )}
          </div>
          <button
            onClick={onToggle}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label={isMobile ? 'Close navigation menu' : (isOpen ? 'Collapse sidebar' : 'Expand sidebar')}
          >
            {isMobile ? <X className="w-4 h-4" /> : isOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        {/* Dedicated Role Navigation Items */}
        <div className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1.5">
          {roleNumber === 1 && (
            <div className="mb-3 px-1">
              <button
                onClick={() => {
                  onSelectTab('inst-nsws');
                  if (isMobile) onToggle();
                }}
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all border ${
                  currentTab === 'inst-nsws'
                    ? 'bg-blue-600 text-white border-blue-400 ring-2 ring-blue-400/50'
                    : 'bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white border-blue-500/40'
                }`}
                title="Start a new AICTE Approval Application via National Single Window System"
              >
                <Globe2 className="w-4 h-4 text-cyan-300 shrink-0" />
                {isOpen && <span>+ Start NSWS Intake</span>}
              </button>
            </div>
          )}
          {isOpen && (
            <p className="px-3 text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400/80 mb-2">
              Role #{roleNumber} Workspace Tabs
            </p>
          )}

          {currentPortal.items.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            const dynamicBadge = getDynamicBadge(item.id);

            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  if (isMobile) onToggle();
                }}
                title={!isOpen ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all group ${
                  isActive
                    ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-600/30 ring-1 ring-blue-400/40'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <div className={`w-5 h-5 flex items-center justify-center shrink-0 ${
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-300'
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                {isOpen && (
                  <div className="flex-1 flex items-center justify-between min-w-0 gap-1.5 overflow-hidden">
                    <span className="truncate text-left text-xs">{item.label}</span>

                  </div>
                )}
                {isOpen && dynamicBadge && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono min-w-[18px] text-center shrink-0 ${
                      dynamicBadge.color || 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {dynamicBadge.text}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Sidebar Footer */}
        {isOpen && (
          <div className="p-3.5 text-[11px] text-slate-400 border-t border-white/5 bg-slate-950/40">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-semibold text-slate-200 text-[11px]">NIC Sovereign Gateway</span>
            </div>
            <p className="text-[10px] text-slate-500 font-mono">
              WORM Cryptographic Chain: Active
            </p>
          </div>
        )}
      </aside>
    </>
  );
};
