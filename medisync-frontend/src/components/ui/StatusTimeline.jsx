import clsx from 'clsx';
import { CheckCircle2 } from 'lucide-react';

const stepsOrder = [
  'pending_payment',
  'approved',
  'preparing',
  'dispatched',
  'delivered',
];

export function StatusTimeline({ currentStatus, timestamps = {} }) {
  const normalizedStatus = String(currentStatus || '').toLowerCase();
  const currentIndex = stepsOrder.indexOf(normalizedStatus);

  return (
    <ol className="flex w-full items-center justify-between gap-3">
      {stepsOrder.map((step, index) => {
        const isCompleted = currentIndex > index;
        const isCurrent = currentIndex === index;
        const date = timestamps[step];

        return (
          <li key={step} className="flex flex-1 items-center">
            <div className="flex flex-col items-center text-center">
              <div
                className={clsx(
                  'flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold',
                  isCompleted &&
                    'border-brand.green bg-brand.green text-black animate-none',
                  isCurrent &&
                    'border-brand.blue bg-white text-brand.blue animate-pulse',
                  !isCompleted &&
                    !isCurrent &&
                    'border-gray-300 bg-white text-gray-400',
                )}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  index + 1
                )}
              </div>
              <p className="mt-2 text-xs font-medium uppercase tracking-wide text-gray-700">
                {step.replace('_', ' ')}
              </p>
              {date && (
                <p className="mt-0.5 text-xs text-gray-400">
                  {new Date(date).toLocaleString()}
                </p>
              )}
            </div>
            {index < stepsOrder.length - 1 && (
              <div
                className={clsx(
                  'mx-2 h-1 flex-1 rounded-full bg-gray-200',
                  (isCompleted || currentIndex > index + 1) &&
                    'bg-brand.green',
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}


