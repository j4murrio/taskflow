import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { useModulesStore } from '@/store/modulesStore';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type IconProp } from '@fortawesome/fontawesome-svg-core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { isAdmin, isModuleResponsible } = useAuth();
  const modules = useModulesStore((s) => s.modules);
  const isModuleEnabled = (name: string) => modules[name] !== false;
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true';
  });

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('sidebar-collapsed', String(next));
  };

  const links: { to: string; icon: IconProp; label: string }[] = [];

  if (isAdmin() && isModuleEnabled('dashboard')) {
    links.push({ to: '/', icon: 'gauge', label: t('nav.dashboard') });
  }

  if (isModuleEnabled('boards')) {
    links.push(
      { to: '/boards', icon: 'columns', label: t('nav.boards') },
    );
  }

  if (isModuleEnabled('my_tasks')) {
    links.push(
      { to: '/my-tasks', icon: 'list-check', label: t('nav.myTasks') },
    );
  }

  if (isAdmin() && isModuleEnabled('companies')) {
    links.push({ to: '/companies', icon: 'building', label: t('nav.companies') });
  }

  if (isModuleEnabled('machines')) {
    links.push({ to: '/machines', icon: 'gear', label: t('nav.machines') });
  }

  if ((isModuleResponsible() || isAdmin()) && isModuleEnabled('applications')) {
    links.push({ to: '/applications', icon: 'boxes-stacked', label: t('nav.applications') });
  }

  if (isModuleEnabled('documents')) {
    links.push({ to: '/documents', icon: 'folder-open', label: t('nav.documents') });
  }

  if (isModuleEnabled('audits')) {
    links.push({ to: '/audits', icon: 'clipboard-check', label: t('audits.title') });
  }

  if (isModuleEnabled('time_tracking')) {
    links.push({ to: '/time-tracking', icon: 'clock', label: t('nav.timeTracking') });
  }

  if (isAdmin()) {
    links.push({ to: '/admin', icon: 'gears', label: t('nav.admin') });
  }

  const navContent = (
    <nav className="flex flex-col gap-1 p-2 pt-4">
      {links.map((link) => {
        const isActive =
          pathname === link.to || (link.to !== '/' && pathname.startsWith(link.to));
        return (
          <Link
            key={link.to}
            to={link.to}
            title={collapsed && !mobileOpen ? link.label : undefined}
            onClick={onMobileClose}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              collapsed && !mobileOpen && 'justify-center px-2',
            )}
          >
            <FontAwesomeIcon icon={link.icon} className="h-4 w-4 flex-shrink-0" />
            {(!collapsed || mobileOpen) && <span className="whitespace-nowrap">{link.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={onMobileClose} />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-background border-r shadow-lg">
            <div className="flex items-center justify-between h-16 px-4 border-b">
              <Link to="/" className="flex items-center gap-2" onClick={onMobileClose}>
                <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                  <span className="text-primary-foreground font-bold text-sm">TF</span>
                </div>
                <span className="text-xl font-bold">TaskFlow</span>
              </Link>
              <button onClick={onMobileClose} className="p-2">
                <FontAwesomeIcon icon="xmark" className="h-5 w-5" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden relative border-r bg-background md:block transition-all duration-300',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <button
          onClick={toggleCollapsed}
          className="absolute -right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border bg-background shadow-sm hover:bg-accent transition-colors"
          title={collapsed ? t('nav.expand', 'Expand') : t('nav.collapse', 'Collapse')}
        >
          <FontAwesomeIcon icon={collapsed ? 'chevron-right' : 'chevron-left'} className="h-2.5 w-2.5" />
        </button>
        {navContent}
      </aside>
    </>
  );
}
