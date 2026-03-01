import { Navbar } from './Navbar';
import { Sidebar, ADMIN_MENU, PHARMACIST_MENU } from './Sidebar';
import useAuthStore from '../../stores/authStore';

export function DashboardLayout({ children }) {
  const { role } = useAuthStore();
  const menu = role === 'admin' ? ADMIN_MENU : PHARMACIST_MENU;

  return (
    <div className="flex min-h-screen flex-col bg-gray-50" style={{ background: 'rgba(249,250,251,0.65)' }}>
      <Navbar minimal />
      <div className="flex flex-1 relative">
        {/* Sidebar slot — always 60px wide; sidebar itself expands as overlay */}
        <div className="relative w-[60px] flex-shrink-0">
          <Sidebar menu={menu} />
        </div>
        <main className="flex-1 overflow-auto bg-gray-50 p-4" style={{ background: 'rgba(249,250,251,0.65)' }}>
          {children}
        </main>
      </div>
    </div>
  );
}

