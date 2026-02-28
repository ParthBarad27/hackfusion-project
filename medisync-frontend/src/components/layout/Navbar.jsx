import {
  Bell,
  LogIn,
  Menu,
  Pill,
  Search,
  UserPlus,
  ShoppingCart,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useNotificationStore from '../../stores/notificationStore';
import useAuthStore from '../../stores/authStore';
import useCartStore from '../../stores/cartStore';
import { Button, SearchInput, Badge } from '../ui';
import { LanguageSwitcher } from './LanguageSwitcher';

const navbarLogo = '/project-logo.png?v=3';

export function Navbar({ minimal = false }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const { user, isLoggedIn, logout, role } = useAuthStore();
  const { items } = useCartStore();
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleSearch = (value) => {
    if (!value) return;
    navigate(`/medicines?search=${encodeURIComponent(value)}`);
  };

  const initials =
    user?.name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase() || 'M';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header
      className="sticky top-0 z-50 border-b border-white/10 text-white shadow-sm"
      style={{ backgroundColor: '#0c45b3' }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-3 transition-opacity hover:opacity-80">
          <img
            src={navbarLogo}
            alt="KlugMed Logo"
            className="h-32 w-auto"
          />
        </Link>

        {!minimal && (
          <div className="hidden flex-1 justify-center md:flex">
            <div className="w-full max-w-xs">
              <SearchInput
                onSearch={handleSearch}
                placeholder={t('nav.searchPlaceholder')}
                variant="dark"
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 md:gap-3 text-white">
          {isLoggedIn ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/cart')}
                className="relative inline-flex items-center justify-center h-10 rounded-lg px-3 bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-semibold shadow-md hover:shadow-lg transition-all transform hover:scale-105"
                title="Shopping Cart"
              >
                <ShoppingCart className="h-5 w-5" />
                {itemCount > 0 && (
                  <span className="absolute -right-2 -top-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white shadow-lg">
                    {itemCount > 9 ? '9+' : itemCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('/notifications')}
                className="relative inline-flex items-center justify-center h-10 rounded-lg px-3 bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-semibold shadow-md hover:shadow-lg transition-all transform hover:scale-105"
                title="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white shadow-lg">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg px-3 py-2 h-10 bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-semibold shadow-md hover:shadow-lg transition-all text-sm"
                  onClick={() => {
                    if (role === 'admin') navigate('/admin');
                    else if (role === 'pharmacist') navigate('/pharmacist');
                    else navigate('/profile');
                  }}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                    {initials}
                  </span>
                  <span className="hidden sm:block">
                    {user?.name || 'Account'}
                  </span>
                </button>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="hidden md:inline-flex bg-[#b5f0a6] text-white hover:bg-[#a3e896] font-semibold transition-colors"
              >
                {t('nav.logout')}
              </Button>
            </>
          ) : (
            !minimal && (
              <div className="hidden items-center gap-2 md:flex">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={LogIn}
                  onClick={() => navigate('/login')}
                  className="text-white hover:bg-white/10"
                >
                  {t('nav.login')}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={UserPlus}
                  onClick={() => navigate('/signup')}
                >
                  {t('nav.signup')}
                </Button>
              </div>
            )
          )}

          <LanguageSwitcher />

          <button
            type="button"
            className="flex items-center justify-center h-10 w-10 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-all"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {!minimal && (
        <div className="border-t border-white/10 px-4 py-2 md:hidden">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <div className="flex items-center rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-sm">
                <Search className="mr-2 h-4 w-4 text-white/70" />
                <input
                  type="text"
                  className="flex-1 border-none bg-transparent text-sm text-white outline-none placeholder:text-white/60"
                  placeholder={t('nav.searchPlaceholder')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearch(e.target.value);
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {mobileOpen && (
        <div>
          <div className="border-t border-gray-100 bg-white px-4 py-3">
            {!isLoggedIn && (
              <div className="mb-3 flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  icon={LogIn}
                  onClick={() => navigate('/login')}
                >
                  Login
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  icon={UserPlus}
                  onClick={() => navigate('/signup')}
                >
                  {t('nav.signup')}
                </Button>
              </div>
            )}
            <nav className="grid gap-2 text-sm text-gray-700">
              <Link to="/" className="rounded-lg px-2 py-1 hover:bg-gray-50">
                {t('nav.home')}
              </Link>
              <Link
                to="/medicines"
                className="rounded-lg px-2 py-1 hover:bg-gray-50"
              >
                {t('nav.medicines')}
              </Link>
              {isLoggedIn && (
                <>
                  <Link
                    to="/orders"
                    className="rounded-lg px-2 py-1 hover:bg-gray-50"
                  >
                    {t('nav.orders')}
                  </Link>
                  <Link
                    to="/refills"
                    className="rounded-lg px-2 py-1 hover:bg-gray-50"
                  >
                    Refills
                  </Link>
                  <Link
                    to="/feedback"
                    className="rounded-lg px-2 py-1 hover:bg-gray-50"
                  >
                    Feedback
                  </Link>
                  <Link
                    to="/chat"
                    className="rounded-lg px-2 py-1 hover:bg-gray-50"
                  >
                    {t('nav.chat')}
                  </Link>
                </>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}


