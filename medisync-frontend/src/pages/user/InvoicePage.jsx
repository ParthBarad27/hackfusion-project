import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MainLayout } from '../../components/layout/MainLayout';
import { Button, Spinner } from '../../components/ui';
import { ArrowLeft, Download, FileText } from 'lucide-react';

const InvoicePage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [invoiceUrl, setInvoiceUrl] = useState(null);

  useEffect(() => {
    fetchInvoice();
  }, [orderId]);

  const fetchInvoice = async () => {
    try {
      setLoading(true);
      setError(null);

      const token = window.localStorage.getItem('accessToken');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/v1/invoices/${orderId}`,
        {
          credentials: 'include',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );

      const data = await response.json();

      if (data.success) {
        setInvoiceUrl(data.data.invoiceUrl);
      } else {
        setError(data.error?.message || 'Failed to load invoice');
      }
    } catch (err) {
      console.error('Error fetching invoice:', err);
      setError('Failed to load invoice. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (invoiceUrl) {
      const cleanUrl = invoiceUrl.startsWith('/') ? invoiceUrl.slice(1) : invoiceUrl;
      const fullUrl = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/${cleanUrl}`;
      window.open(fullUrl, '_blank');
    }
  };

  return (
    <MainLayout>
      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => navigate('/orders')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Orders
          </Button>
          
          {invoiceUrl && (
            <Button
              onClick={handleDownload}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download Invoice
            </Button>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <Spinner size="lg" />
            <p className="mt-4 text-gray-600">Loading invoice...</p>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <FileText className="w-12 h-12 text-red-400 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-red-900 mb-2">
              Failed to Load Invoice
            </h3>
            <p className="text-red-700 mb-4">{error}</p>
            <Button onClick={fetchInvoice} variant="outline">
              Try Again
            </Button>
          </div>
        )}

        {/* PDF Viewer */}
        {invoiceUrl && !loading && !error && (
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-4">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-6 h-6" />
                Invoice - Order #{orderId}
              </h2>
            </div>
            
            <div className="p-4">
              <iframe
                src={`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/${invoiceUrl.startsWith('/') ? invoiceUrl.slice(1) : invoiceUrl}`}
                className="w-full h-[calc(100vh-250px)] border-0 rounded"
                title="Invoice PDF"
                onError={() => setError('Failed to display PDF. Click Download to view.')}
              />
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
};

export default InvoicePage;
