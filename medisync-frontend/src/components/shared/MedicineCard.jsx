import {
  Activity,
  Calendar,
  Circle,
  Droplet,
  Eye,
  Package,
  Pill,
  Sparkles,
} from 'lucide-react';
import clsx from 'clsx';
import { Badge, Button, Card } from '../ui';
import useChatStore from '../../stores/chatStore';

const iconMap = {
  tablet: { icon: Pill, className: 'bg-brand.green/20 text-brand.green' },
  capsule: { icon: Circle, className: 'bg-blue-100 text-blue-500' },
  syrup: { icon: Droplet, className: 'bg-brand.blueLight/20 text-brand.blueLight' },
  injection: { icon: Activity, className: 'bg-brand.blue/20 text-brand.blue' },
  cream: { icon: Sparkles, className: 'bg-purple-100 text-purple-500' },
  drops: { icon: Eye, className: 'bg-teal-100 text-teal-500' },
  default: { icon: Package, className: 'bg-gray-100 text-gray-500' },
};

const sizeMap = {
  sm: {
    card: 'p-4',
    icon: 'h-10 w-10',
  },
  md: {
    card: 'p-5',
    icon: 'h-12 w-12',
  },
  lg: {
    card: 'p-6',
    icon: 'h-16 w-16',
  },
};

const stockStyles = {
  'in stock': 'bg-green-100 text-green-700',
  'low stock': 'bg-yellow-100 text-yellow-700',
  'out of stock': 'bg-red-100 text-red-700',
};

export function MedicineCard({
  medicine,
  size = 'md',
  showActions = true,
  onAddToCart,
  onView,
}) {
  const { openChat, setDraftMessage } = useChatStore();
  const typeKey = String(medicine?.form || medicine?.type || 'default').toLowerCase();
  const iconConfig = iconMap[typeKey] || iconMap.default;
  const Icon = iconConfig.icon;
  const sizeConfig = sizeMap[size] || sizeMap.md;
  const stockLabel = String(medicine?.stock || medicine?.availability || 'In Stock').toLowerCase();
  const stockClass = stockStyles[stockLabel] || 'bg-green-100 text-green-700';

  // Format expiry date
  const formatDate = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  };
  
  const expiryDate = medicine?.expiryDate;
  const isExpired = expiryDate && new Date(expiryDate) < new Date();
  const isExpiringSoon = expiryDate && !isExpired && new Date(expiryDate) < new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

  const handleAdd = () => {
    if (onAddToCart) {
      onAddToCart(medicine);
      return;
    }
    setDraftMessage(`I want to order ${medicine?.name || 'this medicine'}.`);
    openChat();
  };

  return (
    <Card hoverable className={clsx('group relative overflow-hidden border-l-4 border-brand.green', sizeConfig.card)}>
      {medicine?.prescriptionRequired && (
        <span className="absolute right-4 top-4 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-semibold text-black">
          Rx
        </span>
      )}
      <div className="flex justify-center">
        <div
          className={clsx(
            'flex items-center justify-center rounded-full',
            iconConfig.className,
            sizeConfig.icon,
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <div className="mt-4 space-y-1 text-center">
        <p className="text-sm font-semibold text-gray-900 truncate">{medicine?.name}</p>
        <p className="text-xs text-gray-500 truncate">{medicine?.genericName || 'Trusted formulation'}</p>
        <Badge className="bg-brand.green/10 text-brand.greenDark">{medicine?.form || 'Tablet'}</Badge>
      </div>

      {/* Dosage & Expiry Info */}
      <div className="mt-3 space-y-1.5 border-t border-gray-100 pt-3">
        {medicine?.dosage && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Dosage/Pack</span>
            <span className="font-medium text-gray-700">{medicine.dosage}</span>
          </div>
        )}
        {expiryDate && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500 flex items-center gap-1">
              <Calendar className="h-3 w-3" /> Expiry
            </span>
            <span className={clsx('font-medium', isExpired ? 'text-red-600' : isExpiringSoon ? 'text-yellow-600' : 'text-gray-700')}>
              {isExpired ? '⚠ Expired' : formatDate(expiryDate)}
            </span>
          </div>
        )}
        {medicine?.batchNumber && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Batch</span>
            <span className="font-mono text-gray-600 text-[10px]">{medicine.batchNumber}</span>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-lg font-semibold text-black">
          ₹{medicine?.price || medicine?.priceInr || 250}
        </p>
        <span className={clsx('rounded-full px-2 py-0.5 text-[10px] font-semibold', stockClass)}>
          {medicine?.stock || 'In Stock'}
        </span>
      </div>
      {showActions && (
        <div className="mt-4 flex items-center gap-3 opacity-0 transition-opacity group-hover:opacity-100">
          <Button 
            size="lg" 
            className="flex-1 bg-[#b5f0a6] text-black hover:bg-[#a8e896] font-bold shadow-md hover:shadow-lg transition-all"
            onClick={handleAdd}
          >
            Add to Cart
          </Button>
          <button
            type="button"
            onClick={() => onView?.(medicine)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-brand.blue/20 text-brand.blue hover:bg-brand.blue/10 transition-all"
            aria-label="View medicine"
          >
            <Eye className="h-5 w-5" />
          </button>
        </div>
      )}
    </Card>
  );
}

