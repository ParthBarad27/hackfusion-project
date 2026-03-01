import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Clock,
  Database,
  Eye,
  FileText,
  Heart,
  LayoutDashboard,
  Network,
  Package,
  Pill,
  Pin,
  PinOff,
  Settings,
  ShoppingCart,
  UserCheck,
  Users,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useState } from 'react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

export const PHARMACIST_MENU = [
  { label: 'sidebar.dashboard', icon: LayoutDashboard, path: '/pharmacist' },
  {
    label: 'sidebar.pendingOrders',
    icon: Clock,
    path: '/pharmacist/orders/pending',
    badgeKey: 'pendingOrders',
  },
  {
    label: 'sidebar.orderHistory',
    icon: Clock,
    path: '/pharmacist/orders/history',
  },
  {
    label: 'sidebar.prescriptions',
    icon: FileText,
    path: '/pharmacist/prescriptions',
    badgeKey: 'prescriptions',
  },
  { label: 'sidebar.inventory', icon: Package, path: '/pharmacist/inventory' },
  {
    label: 'sidebar.lowStock',
    icon: AlertTriangle,
    path: '/pharmacist/inventory/low-stock',
    badgeKey: 'lowStock',
  },
  {
    label: 'sidebar.notifications',
    icon: Bell,
    path: '/pharmacist/notifications',
    badgeKey: 'notifications',
  },
  {
    label: 'sidebar.aiAssistant',
    icon: Bot,
    path: '/pharmacist/chat',
  },
];

export const ADMIN_MENU = [
  { label: 'sidebar.dashboard', icon: LayoutDashboard, path: '/admin' },
  { label: 'sidebar.dataDashboard', icon: Database, path: '/admin/data' },
  { label: 'sidebar.users', icon: Users, path: '/admin/users' },
  { label: 'sidebar.pharmacists', icon: UserCheck, path: '/admin/pharmacists' },
  { label: 'sidebar.medicines', icon: Pill, path: '/admin/medicines' },
  { label: 'sidebar.orders', icon: ShoppingCart, path: '/admin/orders' },
  { label: 'sidebar.analytics', icon: BarChart3, path: '/admin/analytics' },
  { label: 'sidebar.configFlags', icon: Settings, path: '/admin/config' },
  { label: 'sidebar.notifications', icon: Bell, path: '/admin/notifications' },
  { label: 'sidebar.observability', icon: Eye, path: '/admin/observability' },
  { label: 'sidebar.healthStatus', icon: Heart, path: '/admin/health' },
  { label: 'sidebar.agentWorkflow', icon: Network, path: '/langfuse-langchain' },
];

export function Sidebar({ menu, collapsedDefault = true }) {
  const { t } = useTranslation();
  // pinned = user manually locked it open; hovered = mouse is over sidebar
  const [pinned, setPinned] = useState(!collapsedDefault);
  const [hovered, setHovered] = useState(false);

  // Sidebar is expanded when pinned OR when hovered
  const expanded = pinned || hovered;

  return (
    <aside
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={clsx(
        'absolute top-0 left-0 flex flex-col border-r border-gray-100 bg-white transition-all duration-300 ease-in-out z-40',
        // Height fills remaining viewport under the navbar (calc based on the sidebar being inside the flex row below navbar)
        'bottom-0',
        expanded ? 'w-60 shadow-xl' : 'w-[60px]',
      )}
    >
      {/* Header */}
      <div className="flex h-14 items-center justify-between overflow-hidden px-3">
        <div
          className={clsx(
            'flex items-center gap-2 transition-all duration-300',
            expanded ? 'opacity-100 w-auto' : 'opacity-0 w-0 pointer-events-none',
          )}
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-[#9cf06a]">
            <Pill className="h-4 w-4 text-[#0c45b3]" />
          </div>
          <span className="whitespace-nowrap text-sm font-semibold text-[#0c45b3]">
            {t('sidebar.dashboard')}
          </span>
        </div>

        {/* Pin/unpin button — only visible when expanded */}
        {expanded && (
          <button
            type="button"
            onClick={() => setPinned((prev) => !prev)}
            title={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
            className="flex-shrink-0 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Nav items */}
      <nav className="mt-1 flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2 pb-4">
        {menu.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              title={!expanded ? t(item.label) : undefined}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900',
                  isActive && 'bg-[#9cf06a]/20 text-[#0c45b3] font-semibold',
                )
              }
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              <span
                className={clsx(
                  'whitespace-nowrap transition-all duration-300',
                  expanded ? 'opacity-100 max-w-[160px]' : 'opacity-0 max-w-0 overflow-hidden',
                )}
              >
                {t(item.label)}
              </span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}

