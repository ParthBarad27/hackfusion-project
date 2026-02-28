import clsx from 'clsx';

export function Tabs({ tabs, activeTab, onChange }) {
  return (
    <div className="bg-white/70 backdrop-blur rounded-2xl p-2 shadow-lg border border-gray-200/50">
      <nav className="flex gap-2" aria-label="Tabs">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={clsx(
                'relative inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all transform',
                isActive
                  ? 'bg-gradient-to-r from-brand.green to-brand.greenDark text-brand.blue shadow-lg scale-105'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100',
              )}
            >
              {Icon && <Icon className={clsx('h-5 w-5', isActive ? 'text-brand.blue' : 'text-gray-500')} aria-hidden="true" />}
              <span>{tab.label}</span>
              {isActive && (
                <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand.green/20 to-brand.blue/20 animate-pulse" style={{ zIndex: -1 }} />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

