import { useState } from 'react';
import { Camera, Keyboard, Loader2 } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { chatService } from '../../services/chat.service';
import { getMedicineIcon, formatCurrency } from '../../utils/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import { Badge } from '../ui/Badge';
import FileUpload from '../ui/FileUpload';
import toast from 'react-hot-toast';

export default function BarcodeScanner({ onMedicineFound }) {
  const [activeTab, setActiveTab] = useState('upload');
  const [barcode, setBarcode] = useState('');
  const [result, setResult] = useState(null);

  const scanMutation = useMutation({
    mutationFn: async (data) => {
      if (data.type === 'image') {
        const formData = new FormData();
        formData.append('file', data.file);
        formData.append('message', 'Scan the barcode in this image and find the medicine');
        formData.append('sessionId', Date.now().toString());
        return chatService.sendMessage(formData);
      } else {
        return chatService.sendMessage({
          message: `Find medicine with barcode: ${data.barcode}`,
          sessionId: Date.now().toString(),
        });
      }
    },
    onSuccess: (response) => {
      if (response.medicine) {
        setResult(response.medicine);
        if (onMedicineFound) {
          onMedicineFound(response.medicine);
        }
      } else {
        toast.error('No medicine found for this barcode');
      }
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to scan barcode');
    },
  });

  const handleImageUpload = (files) => {
    if (files.length > 0) {
      scanMutation.mutate({ type: 'image', file: files[0] });
    }
  };

  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    if (barcode.trim()) {
      scanMutation.mutate({ type: 'code', barcode });
    }
  };

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab('upload')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'upload'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Camera className="w-4 h-4 inline mr-2" />
          Upload Image
        </button>
        <button
          onClick={() => setActiveTab('code')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'code'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Keyboard className="w-4 h-4 inline mr-2" />
          Enter Code
        </button>
      </div>

      {/* Upload Tab */}
      {activeTab === 'upload' && (
        <Card className="p-6">
          <FileUpload
            accept="image/*"
            maxFiles={1}
            onFilesSelected={handleImageUpload}
            disabled={scanMutation.isPending}
          />
          {scanMutation.isPending && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Scanning barcode...</span>
            </div>
          )}
        </Card>
      )}

      {/* Enter Code Tab */}
      {activeTab === 'code' && (
        <Card className="p-6">
          <form onSubmit={handleBarcodeSubmit} className="space-y-4">
            <Input
              label="Barcode Number"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Enter barcode number"
              disabled={scanMutation.isPending}
            />
            <Button
              type="submit"
              disabled={!barcode.trim() || scanMutation.isPending}
              isLoading={scanMutation.isPending}
            >
              Scan Barcode
            </Button>
          </form>
        </Card>
      )}

      {/* Result */}
      {result && (
        <Card className="p-6">
          <h3 className="font-semibold mb-4">Medicine Found</h3>
          <div className="flex items-start gap-4">
            <div
              className={`p-3 rounded-xl ${getMedicineIcon(result.form).bgColor}`}
            >
              {(() => {
                const { Icon, iconColor } = getMedicineIcon(result.form);
                return <Icon className={`w-8 h-8 ${iconColor}`} />;
              })()}
            </div>
            <div className="flex-1">
              <h4 className="font-semibold text-lg">{result.name}</h4>
              {result.genericName && (
                <p className="text-sm text-gray-600">{result.genericName}</p>
              )}
              <div className="flex items-center gap-3 mt-2">
                <Badge variant="secondary">{result.form}</Badge>
                {result.prescriptionRequired && (
                  <Badge variant="warning">Rx Required</Badge>
                )}
              </div>
              <div className="flex items-center justify-between mt-4">
                <div>
                  <p className="text-2xl font-bold text-brand-green">
                    {formatCurrency(result.price)}
                  </p>
                  <p className="text-sm text-gray-600">
                    {result.stockQuantity > 0 ? (
                      <span className="text-green-600">In Stock ({result.stockQuantity})</span>
                    ) : (
                      <span className="text-red-600">Out of Stock</span>
                    )}
                  </p>
                </div>
                <Button
                  disabled={result.stockQuantity === 0}
                  size="lg"
                  className="w-full bg-[#b5f0a6] text-black hover:bg-[#a8e896] font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  onClick={() => {
                    // Add to cart logic
                    toast.success('Added to cart');
                  }}
                >
                  Add to Cart
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
