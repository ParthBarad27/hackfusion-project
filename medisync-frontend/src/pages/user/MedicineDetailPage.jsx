import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  ChevronRight,
  Factory,
  Hash,
  Home,
  Info,
  Pill,
  Plus,
  Minus,
  Share2,
  ShieldAlert,
  Clock,
  Package,
  Star,
  Layers,
} from 'lucide-react';
import { medicineService } from '../../services/medicine.service';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/SearchInput';
import { Spinner } from '../../components/ui/Spinner';
import useChatStore from '../../stores/chatStore';
import { resolveMedicineImage } from '../../utils/medicineImages';

const riskColorMap = {
  low: 'success',
  medium: 'warning',
  high: 'danger',
};

const typeIconMap = {
  tablet: Pill,
  capsule: Pill,
  syrup: Package,
  injection: AlertCircle,
  cream: Package,
  drops: Package,
};

export default function MedicineDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { openChat, setDraftMessage } = useChatStore();
  
  const [activeTab, setActiveTab] = useState('overview');
  const [quantity, setQuantity] = useState(1);
  const [interactionModalOpen, setInteractionModalOpen] = useState(false);
  const [selectedMedicinesForCheck, setSelectedMedicinesForCheck] = useState([]);
  const [interactionSearch, setInteractionSearch] = useState('');
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  // Fetch medicine details
  const { data: medicine, isLoading } = useQuery({
    queryKey: ['medicine', id],
    queryFn: () => medicineService.getById(id),
    enabled: !!id,
  });

  // Fetch alternatives
  const { data: alternatives } = useQuery({
    queryKey: ['medicine-alternatives', id],
    queryFn: () => medicineService.getAlternatives(id),
    enabled: !!id,
  });

  // Search medicines for interaction check
  const { data: searchResults } = useQuery({
    queryKey: ['medicine-search', interactionSearch],
    queryFn: () => medicineService.search(interactionSearch),
    enabled: interactionSearch.length > 2,
  });

  useEffect(() => {
    setImageLoadFailed(false);
  }, [medicine?._id, medicine?.imageUrl]);

  const handleQuantityChange = (delta) => {
    setQuantity((prev) => Math.max(1, prev + delta));
  };

  const handleStartOrder = () => {
    const message = `I need ${quantity} unit${quantity > 1 ? 's' : ''} of ${medicine.name}`;
    setDraftMessage(message);
    openChat();
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: medicine.name,
        text: `Check out ${medicine.name} on KlugMed`,
        url: window.location.href,
      });
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Info },
    { id: 'dosage', label: 'Dosage', icon: Clock },
    { id: 'safety', label: 'Safety', icon: ShieldAlert },
    { id: 'side-effects', label: 'Side Effects', icon: AlertTriangle },
    { id: 'alternatives', label: 'Alternatives', icon: Package },
  ];

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!medicine) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <AlertCircle className="h-16 w-16 text-gray-400" />
        <p className="text-lg text-gray-600">Medicine not found</p>
        <Button onClick={() => navigate('/medicines')}>
          Browse Medicines
        </Button>
      </div>
    );
  }

  const TypeIcon = typeIconMap[medicine.form] || typeIconMap[medicine.type] || Pill;
  const stockQuantity = Number(medicine.stockQuantity || medicine.stock || 0);
  const displayForm = medicine.form || medicine.type || 'unit';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-2 text-sm text-gray-600">
        <Link to="/" className="hover:text-brand-blue">
          <Home className="h-4 w-4" />
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link to="/medicines" className="hover:text-brand-blue">
          Medicines
        </Link>
        <ChevronRight className="h-4 w-4" />
        {medicine.category && (
          <>
            <Link
              to={`/medicines?category=${medicine.category}`}
              className="hover:text-brand-blue"
            >
              {medicine.category}
            </Link>
            <ChevronRight className="h-4 w-4" />
          </>
        )}
        <span className="text-gray-900">{medicine.name}</span>
      </nav>

      {/* Two Column Layout */}
      <div className="grid gap-8 lg:grid-cols-5">
        {/* LEFT COLUMN - 40% */}
        <div className="lg:col-span-2">
          <Card className="sticky top-24">
            {/* Main Product Image */}
            <div className="flex justify-center p-6">
              <div className="h-72 w-full overflow-hidden rounded-2xl bg-gray-100">
                {!imageLoadFailed ? (
                  <img
                    src={resolveMedicineImage(medicine)}
                    alt={medicine.name}
                    className="h-full w-full object-contain"
                    onError={() => setImageLoadFailed(true)}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <div className="flex h-32 w-32 items-center justify-center rounded-full bg-brand-blue/10">
                      <TypeIcon className="h-20 w-20 text-brand-blue" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Gallery Thumbnails (different strengths) */}
            <div className="flex justify-center gap-3 border-t px-4 py-3">
              <button className="rounded-lg border-2 border-brand-blue bg-brand-blue/5 p-2">
                <TypeIcon className="h-6 w-6 text-brand-blue" />
              </button>
              <button className="rounded-lg border-2 border-gray-300 p-2 hover:border-gray-400">
                <TypeIcon className="h-6 w-6 text-gray-400" />
              </button>
              <button className="rounded-lg border-2 border-gray-300 p-2 hover:border-gray-400">
                <TypeIcon className="h-6 w-6 text-gray-400" />
              </button>
            </div>

            {/* Reviews Summary */}
            {medicine.reviews && medicine.reviews.count > 0 && (
              <div className="border-t px-6 py-4">
                <div className="flex items-center gap-2">
                  <div className="flex">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < Math.round(medicine.reviews.average)
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-medium">
                    {medicine.reviews.average.toFixed(1)}
                  </span>
                  <span className="text-sm text-gray-500">
                    ({medicine.reviews.count} reviews)
                  </span>
                </div>
              </div>
            )}

            {/* Share Button */}
            <div className="border-t p-4">
              <Button
                variant="ghost"
                onClick={handleShare}
                icon={Share2}
                fullWidth
              >
                Share
              </Button>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN - 60% */}
        <div className="lg:col-span-3">
          {/* Medicine Header */}
          <div className="mb-6">
            <h1 className="mb-2 font-['Fraunces'] text-3xl font-bold text-brand.blue">
              {medicine.name}
            </h1>
            {medicine.genericName && (
              <p className="mb-3 text-gray-600">{medicine.genericName}</p>
            )}

            {/* Badge Row */}
            <div className="mb-4 flex flex-wrap gap-2">
              {medicine.drugClass && (
                <Badge variant="secondary">{medicine.drugClass}</Badge>
              )}
              {displayForm && (
                <Badge variant="secondary">{displayForm}</Badge>
              )}
              {medicine.category && (
                <Badge variant="secondary">{medicine.category}</Badge>
              )}
            </div>

            {/* Price */}
            <div className="mb-4">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-black">
                  ₹{medicine.price}
                </span>
                <span className="text-gray-600">per {displayForm}</span>
              </div>
            </div>

            {/* Stock Status */}
            <div className="mb-4">
              {stockQuantity > 0 ? (
                <Badge variant="success">✓ {stockQuantity} units in stock</Badge>
              ) : (
                <Badge variant="danger">Out of stock</Badge>
              )}
            </div>

            {/* Prescription Warning */}
            {medicine.prescriptionRequired && (
              <div className="mb-6 rounded-xl border-2 border-yellow-400 bg-yellow-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-6 w-6 flex-shrink-0 text-yellow-600" />
                  <div>
                    <p className="font-semibold text-yellow-900">
                      Prescription Required
                    </p>
                    <p className="text-sm text-yellow-700">
                      This medicine requires a valid prescription from a licensed
                      healthcare provider.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Risk Level */}
            {medicine.riskLevel && (
              <div className="mb-6">
                <Badge variant={riskColorMap[String(medicine.riskLevel || '').toLowerCase()] || 'secondary'}>
                  {medicine.riskLevel} RISK
                </Badge>
              </div>
            )}

            {/* Product Information Card */}
            <Card className="mb-6">
              <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                <Package className="h-5 w-5 text-brand-blue" />
                Product Information
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {medicine.dosage && (
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-1">
                      <Pill className="h-3.5 w-3.5" /> Dosage / Pack Size
                    </p>
                    <p className="text-sm font-semibold text-gray-900">{medicine.dosage}</p>
                  </div>
                )}
                {medicine.manufacturer && (
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-1">
                      <Factory className="h-3.5 w-3.5" /> Manufacturer
                    </p>
                    <p className="text-sm font-semibold text-gray-900">{medicine.manufacturer}</p>
                  </div>
                )}
                {medicine.manufacturingDate && (
                  <div className="rounded-lg bg-blue-50 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-blue-600 mb-1">
                      <Calendar className="h-3.5 w-3.5" /> Manufacturing Date
                    </p>
                    <p className="text-sm font-semibold text-gray-900">
                      {new Date(medicine.manufacturingDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                )}
                {medicine.expiryDate && (
                  <div className={`rounded-lg p-3 ${
                    new Date(medicine.expiryDate) < new Date() ? 'bg-red-50' :
                    new Date(medicine.expiryDate) < new Date(Date.now() + 90*24*60*60*1000) ? 'bg-yellow-50' :
                    'bg-green-50'
                  }`}>
                    <p className={`flex items-center gap-1.5 text-xs font-medium mb-1 ${
                      new Date(medicine.expiryDate) < new Date() ? 'text-red-600' :
                      new Date(medicine.expiryDate) < new Date(Date.now() + 90*24*60*60*1000) ? 'text-yellow-600' :
                      'text-green-600'
                    }`}>
                      <Calendar className="h-3.5 w-3.5" /> Expiry Date
                    </p>
                    <p className={`text-sm font-semibold ${
                      new Date(medicine.expiryDate) < new Date() ? 'text-red-700' : 'text-gray-900'
                    }`}>
                      {new Date(medicine.expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {new Date(medicine.expiryDate) < new Date() && ' ⚠ EXPIRED'}
                    </p>
                  </div>
                )}
                {medicine.batchNumber && (
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-1">
                      <Hash className="h-3.5 w-3.5" /> Batch Number
                    </p>
                    <p className="text-sm font-mono font-semibold text-gray-900">{medicine.batchNumber}</p>
                  </div>
                )}
                {medicine.form && (
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-1">
                      <Layers className="h-3.5 w-3.5" /> Form
                    </p>
                    <p className="text-sm font-semibold text-gray-900 capitalize">{medicine.form}</p>
                  </div>
                )}
              </div>
            </Card>

            {/* Sticky Action Box */}
            <Card className="md:sticky md:top-24">
              <div className="space-y-4">
                {/* Quantity Selector */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Quantity
                  </label>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Minus}
                      onClick={() => handleQuantityChange(-1)}
                      disabled={quantity <= 1}
                    />
                    <input
                      type="number"
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(1, parseInt(e.target.value) || 1))
                      }
                      className="w-20 rounded-lg border border-gray-300 px-3 py-2 text-center focus:border-brand-blue focus:outline-none"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Plus}
                      onClick={() => handleQuantityChange(1)}
                      disabled={quantity >= stockQuantity}
                    />
                  </div>
                </div>

                {/* Start Order Button */}
                <Button
                  variant="success"
                  fullWidth
                  onClick={handleStartOrder}
                  disabled={stockQuantity === 0}
                >
                  Start Order in Chat
                </Button>

                {/* Check Drug Interactions */}
                <Button
                  variant="ghost"
                  fullWidth
                  icon={AlertCircle}
                  onClick={() => setInteractionModalOpen(true)}
                >
                  Check Drug Interactions
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Tabs Section */}
      <div className="mt-12">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        <div className="mt-6">
          {activeTab === 'overview' && (
            <Card>
              <div className="space-y-6">
                {medicine.description && (
                  <div>
                    <h3 className="mb-2 font-semibold text-gray-900">
                      Description
                    </h3>
                    <p className="text-gray-700">{medicine.description}</p>
                  </div>
                )}
                {medicine.activeIngredients && medicine.activeIngredients.length > 0 && (
                  <div>
                    <h3 className="mb-2 font-semibold text-gray-900">
                      Active Ingredients
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {medicine.activeIngredients.map((ing, i) => (
                        <span key={i} className="rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-800">{ing}</span>
                      ))}
                    </div>
                  </div>
                )}
                {medicine.treats && (
                  <div>
                    <h3 className="mb-2 font-semibold text-gray-900">
                      Treats Conditions
                    </h3>
                    <p className="text-gray-700">{medicine.treats}</p>
                  </div>
                )}
                {medicine.suitableFor && (
                  <div>
                    <h3 className="mb-2 font-semibold text-gray-900">
                      Suitable For
                    </h3>
                    <p className="text-gray-700">{medicine.suitableFor}</p>
                  </div>
                )}
                {/* Quick Product Facts */}
                <div>
                  <h3 className="mb-3 font-semibold text-gray-900">Quick Facts</h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border bg-white p-3 text-center">
                      <p className="text-xs text-gray-500">Category</p>
                      <p className="mt-1 text-sm font-semibold">{medicine.category || 'General'}</p>
                    </div>
                    <div className="rounded-lg border bg-white p-3 text-center">
                      <p className="text-xs text-gray-500">Form</p>
                      <p className="mt-1 text-sm font-semibold capitalize">{medicine.form || medicine.type || 'Tablet'}</p>
                    </div>
                    <div className="rounded-lg border bg-white p-3 text-center">
                      <p className="text-xs text-gray-500">Pack Size</p>
                      <p className="mt-1 text-sm font-semibold">{medicine.dosage || 'Standard'}</p>
                    </div>
                    <div className="rounded-lg border bg-white p-3 text-center">
                      <p className="text-xs text-gray-500">Manufacturer</p>
                      <p className="mt-1 text-sm font-semibold">{medicine.manufacturer || 'N/A'}</p>
                    </div>
                    <div className="rounded-lg border bg-white p-3 text-center">
                      <p className="text-xs text-gray-500">Prescription</p>
                      <p className="mt-1 text-sm font-semibold">{medicine.prescriptionRequired ? 'Required' : 'OTC'}</p>
                    </div>
                    <div className="rounded-lg border bg-white p-3 text-center">
                      <p className="text-xs text-gray-500">Stock</p>
                      <p className="mt-1 text-sm font-semibold">{medicine.stockQuantity || medicine.stock || 0} units</p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {activeTab === 'dosage' && (
            <Card>
              <div className="space-y-6">
                <div>
                  <h3 className="mb-3 font-semibold text-gray-900">
                    Standard Dosage
                  </h3>
                  <div className="rounded-lg bg-gray-50 p-4">
                    <p className="font-medium text-gray-900">
                      {medicine.dosage || '1 tablet twice daily'}
                    </p>
                    <p className="mt-1 text-sm text-gray-600">
                      Maximum daily dose: {medicine.maxDailyDose || 'As prescribed'}
                    </p>
                  </div>
                </div>
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                  <p className="text-sm text-blue-900">
                    <strong>Important:</strong> Always follow your doctor's
                    prescribed dosage. Do not exceed the recommended dose.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {activeTab === 'safety' && (
            <Card>
              <div className="space-y-6">
                <div>
                  <h3 className="mb-3 font-semibold text-gray-900">
                    Contraindications
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border-2 border-red-200 bg-red-50 p-3">
                      <p className="text-sm font-medium text-red-900">
                        ✗ Liver disease
                      </p>
                    </div>
                    <div className="rounded-lg border-2 border-red-200 bg-red-50 p-3">
                      <p className="text-sm font-medium text-red-900">
                        ✗ Kidney disease
                      </p>
                    </div>
                    <div className="rounded-lg border-2 border-red-200 bg-red-50 p-3">
                      <p className="text-sm font-medium text-red-900">
                        ✗ Pregnancy (first trimester)
                      </p>
                    </div>
                    <div className="rounded-lg border-2 border-red-200 bg-red-50 p-3">
                      <p className="text-sm font-medium text-red-900">
                        ✗ Alcohol consumption
                      </p>
                    </div>
                  </div>
                </div>
                {medicine.foodInteractions && (
                  <div>
                    <h3 className="mb-2 font-semibold text-gray-900">
                      Food Interactions
                    </h3>
                    <p className="text-gray-700">{medicine.foodInteractions}</p>
                  </div>
                )}
              </div>
            </Card>
          )}

          {activeTab === 'side-effects' && (
            <Card>
              <div className="space-y-6">
                <div>
                  <h3 className="mb-3 font-semibold text-gray-900">
                    Known Side Effects
                  </h3>
                  {medicine.sideEffects && medicine.sideEffects.length > 0 ? (
                    <div className="space-y-2">
                      {medicine.sideEffects.map((effect, idx) => (
                        <div key={idx} className="flex items-start gap-2 rounded-lg bg-yellow-50 p-3">
                          <div className="h-2 w-2 flex-shrink-0 rounded-full bg-yellow-400 mt-1.5" />
                          <p className="text-sm text-gray-700">{effect}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-start gap-2 rounded-lg bg-yellow-50 p-3">
                        <div className="h-2 w-2 flex-shrink-0 rounded-full bg-yellow-400 mt-1.5" />
                        <p className="text-sm text-gray-700">Nausea or vomiting</p>
                      </div>
                      <div className="flex items-start gap-2 rounded-lg bg-yellow-50 p-3">
                        <div className="h-2 w-2 flex-shrink-0 rounded-full bg-yellow-400 mt-1.5" />
                        <p className="text-sm text-gray-700">Headache</p>
                      </div>
                      <div className="flex items-start gap-2 rounded-lg bg-yellow-50 p-3">
                        <div className="h-2 w-2 flex-shrink-0 rounded-full bg-yellow-400 mt-1.5" />
                        <p className="text-sm text-gray-700">Dizziness</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Contraindications */}
                {medicine.contraindications && medicine.contraindications.length > 0 && (
                  <div>
                    <h3 className="mb-3 font-semibold text-gray-900">
                      Contraindications
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {medicine.contraindications.map((c, idx) => (
                        <div key={idx} className="rounded-lg border-2 border-red-200 bg-red-50 p-3">
                          <p className="text-sm font-medium text-red-900">✗ {c}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="mb-3 font-semibold text-gray-900">
                    Serious Side Effects
                  </h3>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2 rounded-lg bg-orange-50 p-3">
                      <div className="h-2 w-2 flex-shrink-0 rounded-full bg-orange-500 mt-1.5" />
                      <p className="text-sm text-gray-700">Severe allergic reactions</p>
                    </div>
                    <div className="flex items-start gap-2 rounded-lg bg-orange-50 p-3">
                      <div className="h-2 w-2 flex-shrink-0 rounded-full bg-orange-500 mt-1.5" />
                      <p className="text-sm text-gray-700">Difficulty breathing</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border-2 border-red-500 bg-red-50 p-4">
                  <p className="font-semibold text-red-900">⚠️ Emergency Signs</p>
                  <p className="mt-1 text-sm text-red-800">
                    Seek immediate medical attention if you experience chest pain,
                    severe rash, or swelling of face/throat.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {activeTab === 'alternatives' && (
            <Card>
              <h3 className="mb-4 font-semibold text-gray-900">
                Alternative Medicines
              </h3>
              {alternatives && alternatives.length > 0 ? (
                <div className="flex gap-4 overflow-x-auto pb-4">
                  {alternatives.map((alt) => {
                    const AltIcon = typeIconMap[alt.type] || Pill;
                    return (
                      <button
                        key={alt._id}
                        onClick={() => navigate(`/medicines/${alt._id}`)}
                        className="flex-shrink-0 w-48 rounded-xl border-2 border-gray-200 p-4 text-left transition-all hover:border-brand-blue hover:shadow-lg"
                      >
                        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-blue/10">
                          <AltIcon className="h-6 w-6 text-brand-blue" />
                        </div>
                        <p className="mb-1 font-semibold text-gray-900">
                          {alt.name}
                        </p>
                        <p className="mb-2 text-sm text-gray-600">
                          {alt.genericName}
                        </p>
                        <p className="text-lg font-bold text-black">
                          ₹{alt.price}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-600">No alternatives available</p>
              )}
            </Card>
          )}
        </div>
      </div>

      {/* Drug Interaction Modal */}
      <Modal
        isOpen={interactionModalOpen}
        onClose={() => setInteractionModalOpen(false)}
        title="Check Drug Interactions"
        size="lg"
      >
        <div className="space-y-4 p-6">
          <p className="text-sm text-gray-600">
            Add medicines you're currently taking to check for potential interactions
            with {medicine.name}.
          </p>

          <SearchInput
            value={interactionSearch}
            onChange={setInteractionSearch}
            placeholder="Search for medicines..."
          />

          {/* Search Results */}
          {interactionSearch.length > 2 && searchResults && (
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {searchResults.map((med) => (
                <button
                  key={med._id}
                  onClick={() => {
                    if (!selectedMedicinesForCheck.find((m) => m._id === med._id)) {
                      setSelectedMedicinesForCheck([...selectedMedicinesForCheck, med]);
                    }
                    setInteractionSearch('');
                  }}
                  className="w-full rounded-lg border p-3 text-left hover:border-brand-blue"
                >
                  <p className="font-medium">{med.name}</p>
                  <p className="text-sm text-gray-600">{med.genericName}</p>
                </button>
              ))}
            </div>
          )}

          {/* Selected Medicines */}
          {selectedMedicinesForCheck.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700">
                Selected Medicines:
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedMedicinesForCheck.map((med) => (
                  <Badge
                    key={med._id}
                    variant="secondary"
                    className="cursor-pointer"
                    onClick={() =>
                      setSelectedMedicinesForCheck(
                        selectedMedicinesForCheck.filter((m) => m._id !== med._id)
                      )
                    }
                  >
                    {med.name} ✕
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <Button
            variant="primary"
            fullWidth
            disabled={selectedMedicinesForCheck.length === 0}
          >
            Check Interactions
          </Button>
        </div>
      </Modal>
    </div>
  );
}

