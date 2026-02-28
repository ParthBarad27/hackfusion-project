import { Loader2 } from 'lucide-react';

/**
 * Full page spinner for initial page loads
 * Used with React lazy loading Suspense fallback
 */
export default function FullPageSpinner({ message = 'Loading...' }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-white z-50">
      <div className="text-center">
        {/* Logo placeholder - replace with actual logo */}
        <div className="mb-6">
          <div className="w-16 h-16 bg-brand-blue rounded-2xl mx-auto flex items-center justify-center">
            <div className="w-10 h-10 bg-brand-green rounded-xl"></div>
          </div>
        </div>
        
        {/* Spinner */}
        <Loader2 className="w-10 h-10 text-brand-blue animate-spin mx-auto mb-4" />
        
        {/* Message */}
        <p className="text-gray-600 font-medium">{message}</p>
      </div>
    </div>
  );
}
