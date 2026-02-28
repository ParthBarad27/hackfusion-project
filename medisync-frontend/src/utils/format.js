import { 
  Pill, 
  Droplet, 
  Syringe, 
  Tablets, 
  Wind, 
  Beaker,
  Package 
} from 'lucide-react';

/**
 * Format currency with Indian Rupee
 */
export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};

/**
 * Format date to locale string
 */
export const formatDate = (date) => {
  if (!date) return 'N/A';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

/**
 * Format time elapsed from now
 */
export const formatTime = (date) => {
  if (!date) return 'N/A';
  const d = new Date(date);
  const now = new Date();
  const diffMs = now - d;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  
  return formatDate(date);
};

/**
 * Format relative time using Intl API
 */
export const formatRelativeTime = (date) => {
  if (!date) return 'N/A';
  
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const now = new Date();
  const d = new Date(date);
  const diffMs = d - now;
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (Math.abs(diffDays) > 0) return rtf.format(diffDays, 'day');
  if (Math.abs(diffHours) > 0) return rtf.format(diffHours, 'hour');
  if (Math.abs(diffMins) > 0) return rtf.format(diffMins, 'minute');
  return rtf.format(diffSecs, 'second');
};

/**
 * Get medicine icon based on form
 */
export const getMedicineIcon = (form) => {
  const formLower = (form || '').toLowerCase();
  
  const iconMap = {
    tablet: { Icon: Pill, bgColor: 'bg-blue-50', iconColor: 'text-blue-600' },
    capsule: { Icon: Pill, bgColor: 'bg-purple-50', iconColor: 'text-purple-600' },
    syrup: { Icon: Droplet, bgColor: 'bg-orange-50', iconColor: 'text-orange-600' },
    injection: { Icon: Syringe, bgColor: 'bg-red-50', iconColor: 'text-red-600' },
    drops: { Icon: Droplet, bgColor: 'bg-cyan-50', iconColor: 'text-cyan-600' },
    inhaler: { Icon: Wind, bgColor: 'bg-green-50', iconColor: 'text-green-600' },
    cream: { Icon: Beaker, bgColor: 'bg-pink-50', iconColor: 'text-pink-600' },
    ointment: { Icon: Beaker, bgColor: 'bg-yellow-50', iconColor: 'text-yellow-600' },
    gel: { Icon: Beaker, bgColor: 'bg-teal-50', iconColor: 'text-teal-600' },
    powder: { Icon: Package, bgColor: 'bg-gray-50', iconColor: 'text-gray-600' },
    suspension: { Icon: Droplet, bgColor: 'bg-indigo-50', iconColor: 'text-indigo-600' },
  };

  return iconMap[formLower] || { 
    Icon: Tablets, 
    bgColor: 'bg-gray-50', 
    iconColor: 'text-gray-600' 
  };
};

/**
 * Get status badge configuration
 */
export const getStatusBadge = (status) => {
  const statusLower = (status || '').toLowerCase().replace(/_/g, ' ');
  
  const badgeMap = {
    // Order statuses
    'auto approve': { label: 'Auto Approved', variant: 'success' },
    'pending pharmacist approval': { label: 'Under Review', variant: 'warning' },
    'rejected': { label: 'Rejected', variant: 'danger' },
    'request prescription': { label: 'Rx Required', variant: 'warning' },
    'partial approve': { label: 'Partial', variant: 'blue' },
    'pending payment': { label: 'Pending Payment', variant: 'blue' },
    'approved': { label: 'Approved', variant: 'success' },
    'preparing': { label: 'Preparing', variant: 'blue' },
    'dispatched': { label: 'Dispatched', variant: 'blue' },
    'delivered': { label: 'Delivered', variant: 'success' },
    'cancelled': { label: 'Cancelled', variant: 'danger' },
    'pending': { label: 'Pending', variant: 'warning' },
    
    // Risk levels
    'low': { label: 'Low Risk', variant: 'success' },
    'medium': { label: 'Medium Risk', variant: 'warning' },
    'high': { label: 'High Risk', variant: 'danger' },
    'critical': { label: 'Critical', variant: 'danger' },
    
    // Prescription statuses
    'validated': { label: 'Validated', variant: 'success' },
    'manual review': { label: 'Review Needed', variant: 'warning' },
    'pending validation': { label: 'Pending', variant: 'warning' },
    
    // Stock statuses
    'in stock': { label: 'In Stock', variant: 'success' },
    'low stock': { label: 'Low Stock', variant: 'warning' },
    'out of stock': { label: 'Out of Stock', variant: 'danger' },
  };

  return badgeMap[statusLower] || { 
    label: status || 'Unknown', 
    variant: 'secondary' 
  };
};

/**
 * Format phone number
 */
export const formatPhone = (phone) => {
  if (!phone) return 'N/A';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  }
  return phone;
};

/**
 * Format file size
 */
export const formatFileSize = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

/**
 * Format percentage
 */
export const formatPercentage = (value, decimals = 1) => {
  const num = Number(value) || 0;
  return `${num.toFixed(decimals)}%`;
};

/**
 * Format duration in milliseconds
 */
export const formatDuration = (ms) => {
  if (!ms || ms === 0) return '0ms';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
};

/**
 * Truncate text with ellipsis
 */
export const truncate = (text, length = 50) => {
  if (!text) return '';
  if (text.length <= length) return text;
  return `${text.substring(0, length)}...`;
};
