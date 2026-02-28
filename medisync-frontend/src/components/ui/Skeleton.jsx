import clsx from 'clsx';

const skeletonBase =
  'inline-block animate-[shimmer_1.5s_ease-in-out_infinite] bg-gradient-to-r from-gray-100 via-gray-200 to-gray-100 bg-[length:200%_100%]';

export function SkeletonText({ className }) {
  return (
    <span
      className={clsx(
        skeletonBase,
        'h-4 w-full rounded',
        className,
      )}
    />
  );
}

export function SkeletonCard({ className }) {
  return (
    <div
      className={clsx(
        skeletonBase,
        'h-40 w-full rounded-xl',
        className,
      )}
    />
  );
}

export function SkeletonAvatar({ className }) {
  return (
    <div
      className={clsx(
        skeletonBase,
        'h-10 w-10 rounded-full',
        className,
      )}
    />
  );
}

export function SkeletonTableRow({ columns }) {
  return (
    <tr>
      {Array.from({ length: columns }).map((_, idx) => (
        // eslint-disable-next-line react/no-array-index-key
        <td key={idx} className="px-4 py-3">
          <SkeletonText />
        </td>
      ))}
    </tr>
  );
}

