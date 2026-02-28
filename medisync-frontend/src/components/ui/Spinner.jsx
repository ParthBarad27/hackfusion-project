import clsx from 'clsx';

const sizeMap = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-10 h-10',
};

const colorMap = {
  white: 'border-white border-t-transparent',
  blue: 'border-brand.blue border-t-transparent',
  green: 'border-brand.green border-t-transparent',
};

export function Spinner({ size = 'md', color = 'blue', className }) {
  return (
    <span
      className={clsx(
        'inline-block animate-spin rounded-full border-2',
        sizeMap[size],
        colorMap[color],
        className,
      )}
      aria-label="Loading"
    />
  );
}

