import clsx from 'clsx';
import { Spinner } from './Spinner';

const baseStyles =
  'inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-200 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand.blue disabled:opacity-60 disabled:cursor-not-allowed shadow-sm hover:shadow-md';

const variantStyles = {
  primary: 'bg-brand.blue text-gray-900 hover:bg-blue-700 active:bg-blue-800 shadow-md hover:shadow-lg',
  secondary:
    'border-2 border-brand.blue text-brand.blue bg-white hover:bg-blue-50 hover:border-blue-700',
  success: 'bg-brand.green text-gray-900 hover:bg-green-700 active:bg-green-800 shadow-md hover:shadow-lg',
  ghost: 'bg-transparent text-gray-700 hover:bg-gray-100',
  danger: 'bg-red-500 text-gray-900 hover:bg-red-600 active:bg-red-700 shadow-md hover:shadow-lg',
};

const sizeStyles = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-3 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  fullWidth = false,
  type = 'button',
  disabled,
  className,
  children,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      className={clsx(
        baseStyles,
        variantStyles[variant],
        sizeStyles[size],
        fullWidth && 'w-full',
        className,
      )}
      disabled={isDisabled}
      {...props}
    >
      {loading && (
        <span className="mr-2">
          <Spinner size="sm" color={variant === 'ghost' ? 'blue' : 'white'} />
        </span>
      )}
      {Icon && !loading && (
        <Icon className="mr-2 h-4 w-4" aria-hidden="true" />
      )}
      <span>{children}</span>
    </button>
  );
}


