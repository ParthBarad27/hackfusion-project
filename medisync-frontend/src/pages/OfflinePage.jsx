import { WifiOff } from 'lucide-react';
import { Button } from '../components/ui/Button';

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center max-w-md">
        <WifiOff className="w-24 h-24 text-gray-400 mx-auto mb-6" strokeWidth={1.5} />
        <h1 className="text-3xl font-bold text-gray-900 mb-3">You're Offline</h1>
        <p className="text-gray-600 mb-8">
          It looks like you've lost your internet connection.
          <br />
          Check your connection and try again.
        </p>
        <Button onClick={handleRetry} size="lg">
          Retry
        </Button>
        
        {/* PWA offline capabilities info */}
        <div className="mt-12 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-900">
            <strong>Tip:</strong> Some features are available offline when you install the app.
          </p>
        </div>
      </div>
    </div>
  );
}
