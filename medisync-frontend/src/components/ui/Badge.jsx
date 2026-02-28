import clsx from 'clsx';

const variantClasses = {
  success: 'bg-green-100 text-green-700',
  blue: 'bg-blue-100 text-blue-700',
  warning: 'bg-yellow-100 text-yellow-700',
  danger: 'bg-red-100 text-red-700',
  gray: 'bg-gray-100 text-gray-700',
  purple: 'bg-purple-100 text-purple-700',
};

export function Badge({ children, variant = 'gray', className }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function statusToBadge(status) {
  if (!status) return { label: '', variant: 'gray' };

  const normalized = String(status).toUpperCase();

  const mapping = {
    AUTO_APPROVE: { label: 'Auto Approved', variant: 'success' },
    PENDING_PHARMACIST_APPROVAL: { label: 'Under Review', variant: 'warning' },
    REJECTED: { label: 'Rejected', variant: 'danger' },
    REQUEST_PRESCRIPTION: { label: 'Rx Required', variant: 'warning' },
    PARTIAL_APPROVE: { label: 'Partial', variant: 'blue' },
    PENDING_PAYMENT: { label: 'Pending Payment', variant: 'blue' },
    APPROVED: { label: 'Approved', variant: 'success' },
    PREPARING: { label: 'Preparing', variant: 'blue' },
    DISPATCHED: { label: 'Dispatched', variant: 'blue' },
    DELIVERED: { label: 'Delivered', variant: 'success' },
    CANCELLED: { label: 'Cancelled', variant: 'danger' },
    LOW: { label: 'Low Risk', variant: 'success' },
    MEDIUM: { label: 'Medium Risk', variant: 'warning' },
    HIGH: { label: 'High Risk', variant: 'danger' },
    VALIDATED: { label: 'Validated', variant: 'success' },
    MANUAL_REVIEW: { label: 'Review Needed', variant: 'warning' },
  };

  return mapping[normalized] || { label: status, variant: 'gray' };
}

