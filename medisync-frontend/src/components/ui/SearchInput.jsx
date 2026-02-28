import { useEffect, useState } from 'react';
import { X, Search } from 'lucide-react';
import clsx from 'clsx';

export function SearchInput({
  onSearch,
  placeholder = 'Search...',
  debounceMs = 400,
  value: controlledValue,
  className,
  variant = 'light',
}) {
  const [value, setValue] = useState(controlledValue || '');
  const isDark = variant === 'dark';

  useEffect(() => {
    setValue(controlledValue || '');
  }, [controlledValue]);

  useEffect(() => {
    const id = setTimeout(() => {
      onSearch?.(value);
    }, debounceMs);
    return () => clearTimeout(id);
  }, [value, debounceMs, onSearch]);

  return (
    <div
      className={clsx(
        'relative flex items-center rounded-xl border px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-brand.blueLight',
        isDark
          ? 'border-white/20 bg-white/10 text-white shadow-none'
          : 'border-gray-200 bg-white shadow-sm',
        className,
      )}
    >
      <Search
        className={clsx('mr-2 h-4 w-4', isDark ? 'text-white/70' : 'text-gray-400')}
        aria-hidden="true"
      />
      <input
        type="text"
        className={clsx(
          'flex-1 border-none bg-transparent text-sm outline-none',
          isDark ? 'text-white placeholder:text-white/60' : 'placeholder:text-gray-400',
        )}
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      {value && (
        <button
          type="button"
          onClick={() => setValue('')}
          className={clsx(
            'ml-2',
            isDark ? 'text-white/60 hover:text-white' : 'text-gray-400 hover:text-gray-600',
          )}
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

