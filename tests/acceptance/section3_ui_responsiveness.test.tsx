import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Navbar } from '../../src/components/layout/Navbar';
import { Sidebar } from '../../src/components/layout/Sidebar';
import { ToastContainer } from '../../src/components/common/ToastContainer';
import { ROAllocationView } from '../../src/features/ro/ROAllocationView';
import { AppProvider } from '../../src/context/AppContext';

describe('Section 3 — UI/UX & Mobile/Tablet Responsiveness Verification', () => {
  it('renders mobile sidebar toggle, search button, and responsive role switcher in Navbar', () => {
    const html = renderToStaticMarkup(
      <AppProvider>
        <Navbar
          onToggleSidebar={vi.fn()}
          onOpenNotifications={vi.fn()}
          onSearchClick={vi.fn()}
          onNavigateTab={vi.fn()}
        />
      </AppProvider>
    );

    expect(html).toContain('aria-label="Toggle workspace navigation"');
    expect(html).toContain('aria-label="Quick Search Applications"');
    expect(html).toContain('lg:hidden');
    expect(html).toContain('#1');
    expect(html).toContain('#6');
  });

  it('renders Sidebar cleanly on mobile with valid z-index and mobile close control', () => {
    const html = renderToStaticMarkup(
      <AppProvider>
        <Sidebar
          currentTab="inst-apps"
          onSelectTab={vi.fn()}
          isOpen={true}
          onToggle={vi.fn()}
          isMobile={true}
        />
      </AppProvider>
    );

    expect(html).toContain('aria-label="Close navigation menu"');
    expect(html).toContain('z-50');
    expect(html).not.toContain('z-35');

    const sidebarSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/layout/Sidebar.tsx'),
      'utf-8'
    );
    expect(sidebarSrc).toContain('key={item.id}');
  });

  it('renders ToastContainer cleanly and corrects ROAllocationView and SessionGate labels', () => {
    const toastHtml = renderToStaticMarkup(
      <AppProvider>
        <ToastContainer />
      </AppProvider>
    );
    expect(toastHtml).toBe('');

    const roHtml = renderToStaticMarkup(
      <AppProvider>
        <ROAllocationView />
      </AppProvider>
    );
    expect(roHtml).toContain('Role 4 Regional Officer');
    expect(roHtml).not.toContain('Role 2 Regional Officer');

    const gateSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/auth/SessionGate.tsx'),
      'utf-8'
    );
    expect(gateSrc).toContain('6 seeded technical institutions');
    expect(gateSrc).not.toContain('5 seeded technical institutions');

    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );
    expect(appSrc).not.toContain('fallback={null}');
    expect(appSrc).not.toContain('lazy(');
    expect(gateSrc).not.toContain('lazy(');
    expect(appSrc).toContain("e.key === 'Escape'");

    const portalImportSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/portalImport/PortalImportView.tsx'),
      'utf-8'
    );
    expect(portalImportSrc).toContain('fix.id || fix.previewId');
    expect(portalImportSrc).toContain('def.id || def.deficiencyId');
  });
});
