import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Filter,
  Pill,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sparkles,
  X,
  AlertCircle,
  ShoppingCart,
  Search,
  ArrowRight,
  Zap,
  Calendar,
  Package,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Pagination,
  SearchInput,
  SkeletonCard,
  Modal,
} from '../../components/ui';
import { PrescriptionUploadModal } from '../../components/ui/PrescriptionUploadModal';
import { UltraMathBackground, MedicinesBackground } from '../../components/ui';
import { medicineService } from '../../services/medicine.service';
import useCartStore from '../../stores/cartStore';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

const LIMIT = 12;

// Image mapping based on category
const getCategoryImage = (category, imageUrl) => {
  if (imageUrl) return imageUrl;
  
  const categoryImages = {
    'Antibiotic': '/images/pexels-byb-byb-412101727-19471013.jpg',
    'Pain relief': '/images/pexels-karola-g-4047000.jpg',
    'Supplements': '/images/three-different-colored-supplement-bottles-row.jpg',
    'Vitamins & Supplements': '/images/three-different-colored-supplement-bottles-row.jpg',
    'Dermacare': '/images/medicines-palm-hand.jpg',
    'Skin Care': '/images/medicines-palm-hand.jpg',
    'Cardiac care': '/images/pexels-byb-byb-412101727-19471013.jpg',
    'Wellness': '/images/three-different-colored-supplement-bottles-row.jpg',
    'Eye Care': '/images/pexels-karola-g-4047000.jpg',
    'Personal Care': '/images/medicines-palm-hand.jpg',
  };
  
  return categoryImages[category] || '/images/pexels-karola-g-4047000.jpg';
};

// Format date for display
const formatDate = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

// Get expiry status
const getExpiryInfo = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  const diffMs = d - now;
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return { label: 'Expired', color: 'text-red-600', bg: 'bg-red-50' };
  if (diffDays < 90) return { label: `Exp: ${formatDate(dateStr)}`, color: 'text-amber-600', bg: 'bg-amber-50' };
  return { label: `Exp: ${formatDate(dateStr)}`, color: 'text-green-600', bg: 'bg-green-50' };
};

const sampleMedicines = [
  {
    id: 'med-1',
    name: 'Azithral 500 Tablet',
    category: 'Antibiotic',
    price: 220,
    rating: 4.6,
    rxRequired: true,
    stock: 'In stock',
    image: '/images/pexels-byb-byb-412101727-19471013.jpg',
  },
  {
    id: 'med-2',
    name: 'Dolo 650 Tablet',
    category: 'Pain relief',
    price: 88,
    rating: 4.4,
    rxRequired: false,
    stock: 'High demand',
    image: '/images/pexels-karola-g-4047000.jpg',
  },
  {
    id: 'med-3',
    name: 'Omega-3 Vegan Capsules',
    category: 'Supplements',
    price: 480,
    rating: 4.8,
    rxRequired: false,
    stock: 'In stock',
    image: '/images/three-different-colored-supplement-bottles-row.jpg',
  },
  {
    id: 'med-4',
    name: 'Eucerin Skin Relief Lotion',
    category: 'Dermacare',
    price: 520,
    rating: 4.5,
    rxRequired: false,
    stock: 'Limited',
    image: '/images/medicines-palm-hand.jpg',
  },
  {
    id: 'med-5',
    name: 'Ramipril 10 mg Tablets',
    category: 'Cardiac care',
    price: 160,
    rating: 4.3,
    rxRequired: true,
    stock: 'In stock',
    image: '/images/pexels-byb-byb-412101727-19471013.jpg',
  },
  {
    id: 'med-6',
    name: 'Multivitamin Gummies',
    category: 'Wellness',
    price: 340,
    rating: 4.7,
    rxRequired: false,
    stock: 'In stock',
    image: '/images/three-different-colored-supplement-bottles-row.jpg',
  },
];

export default function MedicinesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [form, setForm] = useState(searchParams.get('form') || 'all');
  const [availability, setAvailability] = useState(
    searchParams.get('availability') || 'all',
  );
  const { addItem } = useCartStore();
  const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState(null);

  const handleAddToCart = (medicine) => {
    // Check if prescription is required
    if (medicine.prescriptionRequired) {
      setSelectedMedicine(medicine);
      setPrescriptionModalOpen(true);
      return;
    }
    
    // Directly add to cart if no prescription required
    addItem(medicine);
    toast.success(`${medicine.name} ${t('medicines.addedToCart')}!`);
  };

  const handlePrescriptionUpload = async (file) => {
    // TODO: Upload prescription to backend
    // For now, just add to cart after upload
    if (selectedMedicine) {
      addItem(selectedMedicine);
      toast.success(`${selectedMedicine.name} added to cart with prescription!`);
    }
  };
  const [sort, setSort] = useState(searchParams.get('sort') || 'popular');
  const [priceRange, setPriceRange] = useState(
    searchParams.get('priceRange') || 'all',
  );
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [interactionModalOpen, setInteractionModalOpen] = useState(false);
  const [selectedMedicinesForCheck, setSelectedMedicinesForCheck] = useState([]);
  const [interactionSearch, setInteractionSearch] = useState('');

  // Debounced search effect
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category !== 'all') params.set('category', category);
    if (form !== 'all') params.set('form', form);
    if (availability !== 'all') params.set('availability', availability);
    if (sort !== 'popular') params.set('sort', sort);
    if (priceRange !== 'all') params.set('priceRange', priceRange);
    if (page !== 1) params.set('page', String(page));
    setSearchParams(params, { replace: true });
  }, [search, category, form, availability, sort, priceRange, page, setSearchParams]);

  const queryParams = useMemo(
    () => ({
      page,
      limit: LIMIT,
      search,
      category: category === 'all' ? undefined : category,
      form: form === 'all' ? undefined : form,
      availability: availability === 'all' ? undefined : availability,
      sort,
      priceRange: priceRange === 'all' ? undefined : priceRange,
    }),
    [page, search, category, form, availability, sort, priceRange],
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ['medicines', queryParams],
    queryFn: () => medicineService.list(queryParams),
    retry: 1,
  });

  // Extract medicines from API response
  const apiItems =
    data?.data?.medicines ||
    data?.medicines ||
    data?.items ||
    data?.data?.items ||
    data?.data ||
    [];
  
  // Use API data if available, fallback to sample medicines if API is empty or error
  const items = apiItems.length > 0 ? apiItems : (isError || !data) ? sampleMedicines : [];
  
  // Extract pagination info
  const paginationInfo = data?.data?.pagination || data?.pagination || {};
  const totalItems = paginationInfo?.total || items.length;
  const totalPages = paginationInfo?.pages || Math.max(1, Math.ceil(totalItems / LIMIT));

  // Search medicines for interaction check
  const { data: searchResults } = useQuery({
    queryKey: ['medicine-search', interactionSearch],
    queryFn: () => medicineService.search(interactionSearch),
    enabled: interactionSearch.length > 2,
  });

  // Active filters for chips
  const activeFilters = [];
  if (search) activeFilters.push({ key: 'search', label: `Search: ${search}`, value: search });
  if (category !== 'all') activeFilters.push({ key: 'category', label: `Category: ${category}`, value: category });
  if (form !== 'all') activeFilters.push({ key: 'form', label: `Form: ${form}`, value: form });
  if (availability !== 'all') activeFilters.push({ key: 'availability', label: `Availability: ${availability}`, value: availability });
  if (priceRange !== 'all') activeFilters.push({ key: 'priceRange', label: `Price: ${priceRange}`, value: priceRange });

  const clearFilter = (key) => {
    switch (key) {
      case 'search':
        setSearch('');
        setSearchInput('');
        break;
      case 'category':
        setCategory('all');
        break;
      case 'form':
        setForm('all');
        break;
      case 'availability':
        setAvailability('all');
        break;
      case 'priceRange':
        setPriceRange('all');
        break;
    }
    setPage(1);
  };

  const clearAllFilters = () => {
    setSearch('');
    setSearchInput('');
    setCategory('all');
    setForm('all');
    setAvailability('all');
    setPriceRange('all');
    setSort('popular');
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5">
      {/* Header Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand.blue via-brand.blueLight to-brand.blue pb-16 pt-12">
        {/* Math Background */}
        <div className="absolute inset-0 -z-10">
          <MedicinesBackground intensity="low" />
        </div>

        {/* Animated background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-10 right-10 w-80 h-80 bg-brand.green/20 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-10 left-10 w-72 h-72 bg-white/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4">
          <div className="max-w-3xl animate-fadeInUp">
            <Badge className="inline-flex items-center gap-2 rounded-full bg-[#b5f0a6] px-4 py-2 text-sm font-semibold text-black border border-[#b5f0a6] backdrop-blur mb-6">
              <Sparkles className="h-4 w-4" />
              {t('medicines.curatedCatalog')}
            </Badge>
            <h1 className="text-5xl lg:text-6xl font-semibold text-gray-900 leading-tight">
              {t('medicines.findRight')} <span className="font-bold text-white bg-[#9cf06a] border border-[#9cf06a] rounded px-2">{t('medicines.medicine')}</span> {t('medicines.faster')}
            </h1>
            <p className="mt-4 text-lg text-gray-700 max-w-2xl">
              {t('medicines.browseDescription')}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="relative z-0 mx-auto max-w-7xl px-4 py-10">
        {/* Main Content Area */}
        <div className="animate-fadeInUp">
            {/* Top Bar with Sort and Stats */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 p-6 rounded-2xl bg-white/90 backdrop-blur border border-gray-200 shadow-lg">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {t('medicines.showingOf', { count: items.length, total: totalItems })}
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs text-gray-600">
                  <SlidersHorizontal className="h-4 w-4 text-brand.blue" />
                  {t('medicines.smartCatalog')}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  {t('medicines.sortBy')}
                </span>
                <select
                  className="rounded-lg border border-gray-200 bg-white/80 backdrop-blur px-4 py-2.5 text-sm font-medium focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="popular">{t('medicines.mostPopular')}</option>
                  <option value="price-low">{t('medicines.priceLowHigh')}</option>
                  <option value="price-high">{t('medicines.priceHighLow')}</option>
                  <option value="rating">{t('medicines.topRated')}</option>
                </select>
                <button
                  className="rounded-lg border border-gray-200 bg-white/80 backdrop-blur px-4 py-2.5 text-sm font-medium hover:border-brand.green hover:bg-white transition-all flex items-center gap-2"
                  onClick={() => setFiltersOpen(true)}
                >
                  <Filter className="h-4 w-4" />
                  {t('medicines.allFilters')}
                  {activeFilters.length > 0 && (
                    <span className="ml-1 px-2 py-0.5 rounded-full bg-brand.green text-white text-xs font-semibold">
                      {activeFilters.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Active Filters */}
            {activeFilters.length > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-3 p-4 rounded-xl bg-brand.green/5 border border-brand.green/20">
                <span className="text-sm font-semibold text-gray-700">{t('medicines.activeFilters')}</span>
                {activeFilters.map((filter) => (
                  <Badge
                    key={filter.key}
                    className="flex items-center gap-2 bg-white border border-brand.green text-brand.blue font-medium cursor-pointer hover:bg-red-50 hover:border-red-300 transition-all"
                    onClick={() => clearFilter(filter.key)}
                  >
                    {filter.label}
                    <X className="h-3.5 w-3.5 group-hover:text-red-600" />
                  </Badge>
                ))}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-bold text-brand.blue hover:text-brand.greenDark underline transition-colors"
                >
                  {t('medicines.clearAll')}
                </button>
              </div>
            )}

            {/* Medicine Cards Grid */}
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {isLoading &&
                Array.from({ length: 6 }).map((_, index) => (
                  <SkeletonCard key={`skeleton-${index}`} className="h-80 rounded-2xl" />
                ))}

              {!isLoading && items.length === 0 && (
                <div className="col-span-full">
                  <EmptyState
                    icon={Pill}
                    title={t('medicines.noResults')}
                    message={t('medicines.tryAdjusting')}
                    action={{
                      label: t('common.reset'),
                      onClick: clearAllFilters,
                    }}
                  />
                </div>
              )}

              {!isLoading && items.length > 0 &&
                items.map((medicine, idx) => (
                  <div key={medicine.id || medicine._id} className="group animate-fadeInUp" style={{ animationDelay: `${idx * 50}ms` }}>
                    <Card className="overflow-hidden h-full border-0 bg-white/95 backdrop-blur shadow-lg hover:shadow-2xl transition-all hover:-translate-y-2 group hover:border-brand.green cursor-pointer"
                      onClick={() => navigate(`/medicines/${medicine._id || medicine.id}`)}
                    >
                      {/* Image Container */}
                      <div className="relative overflow-hidden h-48 bg-gradient-to-br from-gray-100 to-gray-50">
                        <img
                          src={getCategoryImage(medicine.category, medicine.imageUrl || medicine.image)}
                          alt={medicine.name}
                          className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-300"
                        />
                        {(medicine.rxRequired || medicine.prescriptionRequired) && (
                          <Badge className="absolute left-3 top-3 bg-red-500/90 text-gray-900 font-semibold border-0">
                            {t('medicines.rxRequired')}
                          </Badge>
                        )}
                        {medicine.stock === 'Limited' && (
                          <div className="absolute right-3 top-3 animate-pulse px-3 py-1 rounded-full bg-orange-500/90 text-gray-900 text-xs font-bold">
                            Limited
                          </div>
                        )}
                        {/* Expiry Badge */}
                        {(() => {
                          const expiry = getExpiryInfo(medicine.expiryDate);
                          if (expiry) return (
                            <div className={`absolute right-3 bottom-3 px-2 py-1 rounded-full ${expiry.bg} ${expiry.color} text-xs font-semibold flex items-center gap-1 backdrop-blur-sm`}>
                              <Calendar className="h-3 w-3" />
                              {expiry.label}
                            </div>
                          );
                          return null;
                        })()}
                      </div>

                      {/* Content */}
                      <div className="p-5 space-y-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                            {medicine.category || 'General Care'}
                          </p>
                          <h3 className="text-base font-bold text-gray-900 line-clamp-2 group-hover:text-brand.blue transition-colors">
                            {medicine.name}
                          </h3>
                        </div>

                        {/* Dosage & Form */}
                        {(medicine.dosage || medicine.form) && (
                          <div className="flex items-center gap-2 text-xs text-gray-600">
                            <Package className="h-3.5 w-3.5 text-gray-400" />
                            <span className="font-medium">
                              {medicine.dosage}{medicine.dosage && medicine.form ? ' · ' : ''}{medicine.form}
                            </span>
                          </div>
                        )}

                        {/* Batch Number */}
                        {medicine.batchNumber && (
                          <div className="text-xs text-gray-400 font-mono">
                            {t('medicines.batch')}: {medicine.batchNumber}
                          </div>
                        )}

                        {/* Rating & Stock */}
                        <div className="flex items-center gap-3 text-xs text-gray-600 border-t border-gray-100/50 pt-3">
                          <div className="flex items-center gap-1">
                            <Star className="h-4 w-4 text-yellow-400 fill-yellow-400" />
                            <span className="font-semibold">{medicine.rating || '4.5'}</span>
                          </div>
                          <span className="text-gray-300">•</span>
                          <div className="flex items-center gap-1">
                            <ShieldCheck className="h-4 w-4 text-brand.green" />
                            <span className="font-medium text-gray-700">{medicine.stockStatus || medicine.stock || 'In stock'}</span>
                          </div>
                        </div>

                        {/* Price & Button */}
                        <div className="flex items-center justify-between gap-3 border-t border-gray-100/50 pt-3">
                          <div>
                            <p className="text-xs text-gray-500">{t('medicines.price')}</p>
                            <p className="text-2xl font-black text-black">
                              ₹{medicine.price || '250'}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                            onClick={(e) => { e.stopPropagation(); handleAddToCart(medicine); }}
                          >
                            <ShoppingCart className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </div>
                ))}
            </div>

            {/* Error Message */}
            {isError && (
              <div className="mt-6 rounded-2xl border border-red-200/50 bg-red-50/80 backdrop-blur px-6 py-4 text-sm text-red-700 font-medium">
                <p>Unable to load medicines. Showing curated results while we improve things.</p>
              </div>
            )}

            {/* Pagination */}
            {!isLoading && items.length > 0 && (
              <div className="mt-10 flex justify-center">
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  limit={LIMIT}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>
      </div>

      {/* Drug Interaction Modal */}
      <Modal
        isOpen={interactionModalOpen}
        onClose={() => setInteractionModalOpen(false)}
        title={t('medicines.checkInteractions')}
        size="lg"
      >
        <div className="space-y-4 p-6">
          <p className="text-sm text-gray-600">
            {t('medicines.addMedicinesToCheck')}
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
                  key={med._id || med.id}
                  onClick={() => {
                    if (!selectedMedicinesForCheck.find((m) => m._id === med._id || m.id === med.id)) {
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
                Selected Medicines ({selectedMedicinesForCheck.length}):
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedMedicinesForCheck.map((med) => (
                  <Badge
                    key={med._id || med.id}
                    variant="secondary"
                    className="cursor-pointer"
                    onClick={() =>
                      setSelectedMedicinesForCheck(
                        selectedMedicinesForCheck.filter(
                          (m) => (m._id || m.id) !== (med._id || med.id)
                        )
                      )
                    }
                  >
                    {med.name} <X className="ml-1 h-3 w-3" />
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <Button
            variant="primary"
            fullWidth
            disabled={selectedMedicinesForCheck.length < 2}
          >
            {t('medicines.checkInteractions')}
          </Button>

          {selectedMedicinesForCheck.length < 2 && (
            <p className="text-xs text-gray-500">
              Add at least 2 medicines to check for interactions
            </p>
          )}
        </div>
      </Modal>

      {/* Filters Modal */}
      <Modal
        isOpen={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t('medicines.allFilters')}
        size="md"
      >
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {/* Category Filter */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-brand.blue mb-3 block">
              {t('medicines.filterCategory')}
            </label>
            <select
              className="w-full rounded-xl border border-gray-200 bg-white/80 backdrop-blur px-4 py-3 text-sm font-medium focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All categories</option>
              <option value="antibiotic">Antibiotic</option>
              <option value="wellness">Wellness</option>
              <option value="derma">Dermacare</option>
              <option value="cardiac">Cardiac care</option>
              <option value="pediatric">Pediatric</option>
            </select>
          </div>

          {/* Form Filter */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-brand.blue mb-3 block">
              {t('medicines.filterForm')}
            </label>
            <select
              className="w-full rounded-xl border border-gray-200 bg-white/80 backdrop-blur px-4 py-3 text-sm font-medium focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
              value={form}
              onChange={(event) => {
                setForm(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All forms</option>
              <option value="tablet">Tablet</option>
              <option value="capsule">Capsule</option>
              <option value="syrup">Syrup</option>
              <option value="ointment">Ointment</option>
            </select>
          </div>

          {/* Availability Filter */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-brand.blue mb-3 block">
              {t('medicines.filterAvailability')}
            </label>
            <div className="flex flex-col gap-2">
              {['all', 'in-stock', 'limited'].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`rounded-lg px-4 py-2.5 text-sm font-semibold capitalize transition-all ${
                    availability === status
                      ? 'bg-gradient-to-r from-brand.green to-brand.greenDark text-brand.blue shadow-lg'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                  onClick={() => {
                    setAvailability(status);
                    setPage(1);
                  }}
                >
                  {status.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range Filter */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-brand.blue mb-3 block">
              {t('medicines.filterPrice')}
            </label>
            <div className="grid gap-2">
              {[
                { value: 'all', label: 'All prices' },
                { value: 'under-200', label: 'Under ₹200' },
                { value: '200-500', label: '₹200 - ₹500' },
                { value: '500-plus', label: 'Above ₹500' },
              ].map((range) => (
                <button
                  key={range.value}
                  type="button"
                  className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-left transition-all ${
                    priceRange === range.value
                      ? 'bg-brand.blue text-gray-900 shadow-lg'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                  onClick={() => {
                    setPriceRange(range.value);
                    setPage(1);
                  }}
                >
                  {range.label}
                </button>
              ))}
            </div>
          </div>

          {/* Apply Filters Button */}
          <Button
            fullWidth
            size="lg"
            className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-bold shadow-lg"
            onClick={() => setFiltersOpen(false)}
          >
            {t('medicines.applyFilters')}
          </Button>

          {/* Quick Actions in Modal */}
          <div className="border-t border-gray-200 pt-6 mt-6">
            <p className="text-xs font-bold uppercase tracking-wider text-brand.blue mb-3">
              {t('medicines.quickActions')}
            </p>
            <div className="space-y-3">
              <Button
                fullWidth
                size="sm"
                className="bg-gradient-to-r from-brand.blue to-brand.blueLight hover:from-brand.blueLight hover:to-brand.blue text-gray-900 font-semibold"
                onClick={() => {
                  setFiltersOpen(false);
                  navigate('/barcode-scanner');
                }}
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                {t('medicines.scanBarcode')}
              </Button>
              <Button
                fullWidth
                size="sm"
                className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-semibold"
                onClick={() => {
                  setFiltersOpen(false);
                  navigate('/chat');
                }}
              >
                <Sparkles className="h-4 w-4 mr-2" />
                {t('medicines.askAI')}
              </Button>
              <Button
                fullWidth
                size="sm"
                variant="outline"
                className="border-2 border-brand.blue text-brand.blue hover:bg-brand.blue/5 font-semibold"
                onClick={() => {
                  setFiltersOpen(false);
                  setInteractionModalOpen(true);
                }}
              >
                <AlertCircle className="h-4 w-4 mr-2" />
                {t('medicines.checkInteractions')}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Prescription Upload Modal */}
      <PrescriptionUploadModal
        isOpen={prescriptionModalOpen}
        onClose={() => {
          setPrescriptionModalOpen(false);
          setSelectedMedicine(null);
        }}
        onUpload={handlePrescriptionUpload}
        medicineName={selectedMedicine?.name || ''}
        medicineId={selectedMedicine?._id || selectedMedicine?.id}
      />
    </div>
  );
}


