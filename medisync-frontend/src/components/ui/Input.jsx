import { useState } from 'react';
import clsx from 'clsx';
import { Eye, EyeOff } from 'lucide-react';

export function Input({
  label,
  name,
  type = 'text',
  placeholder,
  error,
  icon: Icon,
  required,
  register,
  value,
  onChange,
  disabled,
  hint,
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword && showPassword ? 'text' : type;

  const sharedProps = {
    name,
    id: name,
    placeholder,
    disabled,
    className: clsx(
      'w-full rounded-lg border bg-white px-3 py-2 text-sm shadow-sm outline-none transition-all',
      'focus:ring-2 focus:ring-brand.blueLight focus:border-brand.blueLight',
      error && 'border-red-400 ring-red-200 focus:ring-red-300',
      Icon && 'pl-9',
      isPassword && 'pr-9',
    ),
    ...(register ? register(name, { required }) : {}),
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={name}
          className="block text-sm font-medium text-gray-700"
        >
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}

      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
        )}

        {register ? (
          <input type={inputType} {...sharedProps} {...props} />
        ) : (
          <input
            type={inputType}
            {...sharedProps}
            value={value}
            onChange={onChange}
            {...props}
          />
        )}

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center text-gray-400 hover:text-gray-600"
            tabIndex={-1}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {hint && !error && (
        <p className="text-xs text-gray-400" aria-live="polite">
          {hint}
        </p>
      )}

      {error && (
        <p className="text-xs font-medium text-red-500" aria-live="assertive">
          {error}
        </p>
      )}
    </div>
  );
}

