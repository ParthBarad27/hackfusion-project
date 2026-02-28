import { AlertTriangle, WifiOff, Lock, Search } from 'lucide-react';
import { Button } from './Button';
import { useNavigate } from 'react-router-dom';

/**
 * Reusable error state component for different error types
 * @param {string} type - Error type: '404' | '500' | 'network' | 'unauthorized'
 * @param {string} message - Custom error message
 * @param {function} onRetry - Retry callback function
 */
export default function ErrorState({ type = '500', message, onRetry }) {
  const navigate = useNavigate();

  const errorConfig = {
    404: {
      icon: Search,
      title: 'Page Not Found',
      defaultMessage: "The page you're looking for doesn't exist or has been moved.",
      action: { label: 'Go Home', onClick: () => navigate('/') },
      iconColor: 'text-gray-400',
    },
    500: {
      icon: AlertTriangle,
      title: 'Something Went Wrong',
      defaultMessage: 'An unexpected error occurred. Please try again.',
      action: { label: 'Retry', onClick: onRetry || (() => window.location.reload()) },
      iconColor: 'text-red-400',
    },
    network: {
      icon: WifiOff,
      title: 'Connection Error',
      defaultMessage: 'Please check your internet connection and try again.',
      action: { label: 'Retry', onClick: onRetry || (() => window.location.reload()) },
      iconColor: 'text-orange-400',
    },
    unauthorized: {
      icon: Lock,
      title: 'Access Denied',
      defaultMessage: "You don't have permission to view this page.",
      action: { label: 'Go Back', onClick: () => navigate(-1) },
      iconColor: 'text-red-400',
    },
  };

  const config = errorConfig[type] || errorConfig['500'];
  const Icon = config.icon;

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
      <Icon className={`w-24 h-24 ${config.iconColor} mb-6`} strokeWidth={1.5} />
      <h1 className="text-3xl font-bold text-gray-900 mb-3">{config.title}</h1>
      <p className="text-gray-600 text-center max-w-md mb-8">
        {message || config.defaultMessage}
      </p>
      <Button onClick={config.action.onClick} size="lg">
        {config.action.label}
      </Button>
    </div>
  );
}
