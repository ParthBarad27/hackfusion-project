import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  FileText,
  Heart,
  Leaf,
  MessageCircle,
  Pill,
  Search,
  Shield,
  Sparkles,
  Truck,
  Zap,
  Brain,
  Lock,
} from 'lucide-react';
import { Badge, Button, Card, OrderMethodModal } from '../components/ui';
import { MedicineCard } from '../components/shared/MedicineCard';
import { medicineService } from '../services/medicine.service';

const popularSearches = ['Paracetamol', 'Azithromycin', 'Amlodipine', 'Metformin', 'Aspirin'];

const categories = [
  { nameKey: 'home.painRelief', icon: Pill, className: 'bg-red-50 border-red-100' },
  { nameKey: 'home.antibiotics', icon: Shield, className: 'bg-blue-50 border-blue-100' },
  { nameKey: 'home.cardiacCare', icon: Heart, className: 'bg-pink-50 border-pink-100' },
  { nameKey: 'home.diabetesCare', icon: Activity, className: 'bg-purple-50 border-purple-100' },
  { nameKey: 'home.vitamins', icon: Leaf, className: 'bg-brand.green/10 border-brand.green/20' },
  { nameKey: 'home.skinCare', icon: Sparkles, className: 'bg-yellow-50 border-yellow-100' },
];

const aiFeatureKeys = [
  'home.aiMedicineExtraction',
  'home.drugInteraction',
  'home.smartDosage',
  'home.autoRefillReminders',
  'home.prescriptionOCR',
  'home.voiceOrdering',
];

export default function HomePage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [showOrderMethodModal, setShowOrderMethodModal] = useState(false);

  const { data } = useQuery({
    queryKey: ['featured-medicines'],
    queryFn: () => medicineService.list({ page: 1, limit: 8 }),
  });

  const featured = useMemo(() => {
    const items = data?.items || data?.data?.items || data?.medicines || [];
    return items.slice(0, 8);
  }, [data]);

  const handleOrderNow = () => {
    setShowOrderMethodModal(true);
  };

  const handleOrderMethodSelect = (method) => {
    if (method === 'chatbot') {
      navigate('/chat');
    } else if (method === 'ai-avatar') {
      window.location.href = 'http://localhost:5174';
    }
  };

  useEffect(() => {
    const elements = document.querySelectorAll('[data-animate]');
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('animate-fade-in-up');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 },
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <div className="animate-fadeIn relative">
      {/* Hero Section */}
      <section className="relative min-h-screen bg-transparent overflow-hidden">
        {/* Animated background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 right-10 w-96 h-96 rounded-full blur-3xl animate-float" style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.35), transparent 70%)' }} />
          <div className="absolute bottom-20 left-10 w-80 h-80 rounded-full blur-3xl animate-float" style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.30), transparent 70%)', animationDelay: '2s' }} />
          <div className="absolute top-1/2 left-1/3 w-72 h-72 rounded-full blur-3xl animate-float" style={{ background: 'radial-gradient(circle, rgba(30,64,175,0.25), transparent 70%)', animationDelay: '4s' }} />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 pt-20 pb-10 lg:pt-28 lg:pb-12">
          <div className="flex items-center justify-center">
            {/* Centered Content */}
            <div data-animate className="text-center animate-fadeInUp space-y-6 max-w-3xl">

              {/* ──── Themed title glass background ──── */}
              <div className="relative rounded-3xl overflow-hidden px-6 py-10 sm:px-10 sm:py-12">
                {/* Animated gradient blobs */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
                  <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full animate-float" style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.35), transparent 70%)', filter: 'blur(45px)' }} />
                  <div className="absolute -bottom-16 -right-16 w-72 h-72 rounded-full animate-float" style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.30), transparent 70%)', filter: 'blur(45px)', animationDelay: '2s' }} />
                </div>
                {/* Themed glass overlay */}
                <div className="absolute inset-0 rounded-3xl backdrop-blur-xl" style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.12), rgba(16,185,129,0.10))' }} />
                {/* Glass border */}
                <div
                  className="absolute inset-0 rounded-3xl pointer-events-none"
                  style={{ border: '1px solid rgba(37,99,235,0.20)', boxShadow: '0 8px 32px rgba(37,99,235,0.15), 0 2px 8px rgba(16,185,129,0.12)' }}
                />
                {/* Title content */}
                <div className="relative z-10 space-y-5">
                  <h1 className="text-5xl lg:text-6xl font-black leading-tight text-black" style={{ fontFamily: '"Inter", "Poppins", system-ui, -apple-system, sans-serif', fontWeight: 900, letterSpacing: '-0.02em' }}>
                    {t('home.heroTitle')}
                  </h1>
                  
                  <p className="text-base text-black max-w-2xl mx-auto leading-relaxed">
                    {t('home.heroSubtitle')}
                  </p>
                </div>
              </div>
              {/* ──── End themed title background ──── */}

              <div className="flex flex-wrap gap-4 justify-center pt-4">
                <Button 
                  size="lg" 
                  onClick={handleOrderNow}
                  className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-black font-semibold px-8 shadow-lg hover:shadow-xl transition-all transform hover:scale-110 duration-300 hover:-translate-y-1"
                >
                  {t('home.orderNow')}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => navigate('/medicines')}
                  className="border-2 border-black text-black hover:bg-black hover:text-white font-semibold px-8 backdrop-blur transform hover:scale-110 transition-all duration-300 hover:-translate-y-1"
                >
                  {t('home.browseMedicines')}
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs font-semibold text-black">
                <span className="rounded-full px-3 py-1 backdrop-blur-sm" style={{ background: 'rgba(37,99,235,0.12)', border: '1px solid rgba(37,99,235,0.25)' }}>{t('home.trustedPatients')}</span>
                <span className="rounded-full px-3 py-1 backdrop-blur-sm" style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)' }}>{t('home.verifiedPartners')}</span>
                <span className="rounded-full px-3 py-1 backdrop-blur-sm" style={{ background: 'rgba(30,64,175,0.12)', border: '1px solid rgba(30,64,175,0.25)' }}>{t('home.support247')}</span>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                <div className="rounded-2xl p-6 text-left shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg backdrop-blur-sm" style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.12), rgba(16,185,129,0.08))', border: '1px solid rgba(37,99,235,0.18)' }}>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ background: 'rgba(37,99,235,0.18)', border: '1px solid rgba(37,99,235,0.25)' }}>
                    <Search className="h-6 w-6 text-black" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-black">{t('home.barcodeScanner')}</h3>
                  <p className="mt-2 text-sm text-black/70">{t('home.barcodeScannerDesc')}</p>
                </div>

                <div className="rounded-2xl p-6 text-left shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg backdrop-blur-sm" style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(37,99,235,0.08))', border: '1px solid rgba(16,185,129,0.18)' }}>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ background: 'rgba(16,185,129,0.18)', border: '1px solid rgba(16,185,129,0.25)' }}>
                    <MessageCircle className="h-6 w-6 text-black" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-black">{t('home.aiChatBot')}</h3>
                  <p className="mt-2 text-sm text-black/70">{t('home.aiChatBotDesc')}</p>
                </div>

                <div className="rounded-2xl p-6 text-left shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg backdrop-blur-sm" style={{ background: 'linear-gradient(135deg, rgba(30,64,175,0.12), rgba(5,150,105,0.08))', border: '1px solid rgba(30,64,175,0.18)' }}>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ background: 'rgba(30,64,175,0.18)', border: '1px solid rgba(30,64,175,0.25)' }}>
                    <FileText className="h-6 w-6 text-black" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-black">{t('home.prescriptionUpload')}</h3>
                  <p className="mt-2 text-sm text-black/70">{t('home.prescriptionUploadDesc')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* Categories Section */}
      <section className="relative py-20" data-animate style={{ background: 'linear-gradient(180deg, rgba(37,99,235,0.05), rgba(16,185,129,0.07))' }}>
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center mb-12 animate-fadeInUp">
            <h2 className="text-4xl font-black text-black border-4 border-double border-black px-4 py-2 inline-block rounded-lg">
              {t('home.browseByCategory')}
            </h2>
            <p className="mt-2 text-gray-600">{t('home.categoryDesc')}</p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category, idx) => (
              <button
                key={category.nameKey}
                type="button"
                onClick={() => navigate(`/medicines?category=${encodeURIComponent(t(category.nameKey))}`)}
                className="group relative overflow-hidden rounded-2xl p-8 text-left shadow-md transition-all hover:shadow-xl hover:-translate-y-2 animate-fadeInUp backdrop-blur-sm"
                style={{ animationDelay: `${idx * 80}ms`, background: 'linear-gradient(135deg, rgba(37,99,235,0.08), rgba(16,185,129,0.06))', border: '1px solid rgba(37,99,235,0.15)' }}
              >
                {/* Gradient background on hover */}
                <div className="absolute inset-0 bg-gradient-to-br from-brand.green/5 to-brand.blue/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                
                <div className="relative z-10">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand.green/20 to-brand.blue/20 group-hover:from-brand.green/40 group-hover:to-brand.blue/40 transition-colors">
                    <category.icon className="h-7 w-7 text-black group-hover:text-black transition-colors" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-gray-900">{t(category.nameKey)}</h3>
                  <p className="mt-1 text-sm text-gray-500">{t('home.medicinesCount')}</p>
                  <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-black opacity-0 group-hover:opacity-100 transition-opacity">
                    {t('home.explore')} <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Medicines Section */}
      <section className="relative py-10" data-animate style={{ background: 'rgba(30,64,175,0.03)' }}>
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center justify-between mb-8 animate-fadeInUp">
            <div>
              <h2 className="text-5xl font-bold text-black">
                {t('home.popularMedicines')}
              </h2>
              <p className="mt-2 text-lg text-black">{t('home.trustedByThousands')}</p>
            </div>
            <button
              type="button"
              className="group flex items-center gap-2 text-black font-semibold hover:gap-3 transition-all border-2 border-black rounded-lg px-4 py-2 hover:bg-black/5"
              onClick={() => navigate('/medicines')}
            >
              {t('home.viewAll')} <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((medicine, idx) => (
              <div key={medicine.id || medicine._id} className="animate-fadeInUp" style={{ animationDelay: `${idx * 100}ms` }}>
                <MedicineCard
                  medicine={medicine}
                  size="sm"
                  showActions
                  onView={() => navigate(`/medicines/${medicine.id || medicine._id}`)}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="relative py-20" data-animate style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.06), rgba(16,185,129,0.05), rgba(30,64,175,0.06))' }}>
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center mb-16 animate-fadeInUp">
            <h2 className="text-4xl font-black text-black border-4 border-double border-black px-4 py-2 inline-block rounded-lg">
              {t('home.howItWorks')}
            </h2>
            <p className="mt-2 text-gray-600 max-w-xl mx-auto">
              {t('home.howItWorksDesc')}
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-4">
            {[
              { icon: MessageCircle, title: t('home.chatOrSearch'), desc: t('home.chatOrSearchDesc'), color: 'from-brand.green to-brand.greenDark' },
              { icon: FileText, title: t('home.uploadPrescription'), desc: t('home.uploadPrescriptionDesc'), color: 'from-brand.blue to-brand.blueLight' },
              { icon: Lock, title: t('home.paySecurely'), desc: t('home.paySecurelyDesc'), color: 'from-brand.blueLight to-brand.green' },
              { icon: Truck, title: t('home.getDelivered'), desc: t('home.getDeliveredDesc'), color: 'from-brand.green to-brand.blue' },
            ].map((step, index) => (
              <div 
                key={step.title} 
                className="group relative animate-fadeInUp"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                {/* Connector line */}
                {index < 3 && (
                  <div className="absolute -right-4 top-8 w-8 h-px bg-gradient-to-r from-brand.green to-transparent lg:block hidden" />
                )}

                <div className="relative rounded-2xl backdrop-blur-sm p-6 shadow-md transition-all hover:shadow-xl hover:-translate-y-2" style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.10), rgba(16,185,129,0.07))', border: '1px solid rgba(37,99,235,0.15)' }}>
                  {/* Step number */}
                  <div className="absolute -top-5 left-6 flex h-10 w-10 items-center justify-center rounded-full bg-black text-white font-bold text-sm">
                    {index + 1}
                  </div>

                  <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand.green/30 to-brand.blue/30 group-hover:from-brand.green/50 group-hover:to-brand.blue/50 transition-colors">
                    <step.icon className="h-6 w-6 text-black group-hover:text-black transition-colors" />
                  </div>

                  <h3 className="mt-4 text-base font-bold text-gray-900">{step.title}</h3>
                  <p className="mt-2 text-sm text-gray-600">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Features Section */}
      <section className="relative py-20" data-animate style={{ background: 'linear-gradient(180deg, rgba(16,185,129,0.04), rgba(37,99,235,0.06))' }}>
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr] items-center">
            {/* Features List */}
            <div className="space-y-8 animate-fadeInUp">
              <div>
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0c45b3] border border-[#0c45b3] mb-4">
                  <Brain className="h-4 w-4 text-white" />
                  <span className="text-sm font-semibold text-white">{t('home.poweredByAI')}</span>
                </div>
                <h2 className="text-4xl font-bold text-black">
                  {t('home.smartFeatures')}
                </h2>
                <p className="mt-4 text-gray-600 max-w-lg">
                  {t('home.smartFeaturesDesc')}
                </p>
              </div>

              <div className="space-y-4">
                {aiFeatureKeys.map((key, idx) => (
                  <div 
                    key={key} 
                    className="flex items-start gap-4 p-4 rounded-xl transition-all animate-fadeInUp backdrop-blur-sm"
                    style={{ animationDelay: `${idx * 60}ms`, background: 'linear-gradient(135deg, rgba(37,99,235,0.09), rgba(16,185,129,0.07))', border: '1px solid rgba(37,99,235,0.15)' }}
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand.green/20 flex-shrink-0 mt-0.5">
                      <Zap className="h-4 w-4 text-black" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{t(key)}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Refill Reminder Feature Card */}
              <div className="mt-6 p-6 rounded-2xl bg-gradient-to-br from-brand.blueLight/20 to-brand.blueLight/5 backdrop-blur border border-brand.blueLight/30 shadow-lg hover:shadow-xl transition-all animate-fadeInUp hover:bg-[#0c45b3]/15">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.blue text-white flex-shrink-0">
                    <Bell className="h-6 w-6 text-black" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-lg">{t('home.smartRefillReminders')}</p>
                    <p className="text-sm text-gray-600 mt-2">{t('home.smartRefillRemindersDesc')}</p>
                  </div>
                </div>
              </div>

              {/* Prescription Analysis Feature Card */}
              <div className="mt-4 p-6 rounded-2xl bg-gradient-to-br from-brand.blue/20 to-brand.blue/5 backdrop-blur border border-brand.blue/30 shadow-lg hover:shadow-xl transition-all animate-fadeInUp hover:bg-[#0c45b3]/15">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.blue text-white flex-shrink-0">
                    <FileText className="h-6 w-6 text-black" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-lg">{t('home.aiPrescriptionAnalysis')}</p>
                    <p className="text-sm text-gray-600 mt-2">{t('home.aiPrescriptionAnalysisDesc')}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Chat Interface */}
            <div className="relative animate-fadeInUp" style={{ animationDelay: '200ms' }}>
              <div className="rounded-3xl backdrop-blur p-8 shadow-xl overflow-hidden" style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.10), rgba(16,185,129,0.08))', border: '1px solid rgba(37,99,235,0.18)' }}>
                {/* Decorative background */}
                <div className="absolute inset-0 opacity-50" style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.10), rgba(37,99,235,0.10))' }} />
                
                <div className="relative z-10 space-y-4">
                  <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">{t('home.aiAssistant')}</p>
                  
                  <div className="rounded-2xl bg-brand.blue/10 border border-brand.blue/20 p-4 text-sm text-gray-800">
                    <p className="font-semibold text-black">KlugMed AI</p>
                    <p className="mt-2">{t('home.aiDetectedInteraction')}</p>
                  </div>

                  <div className="space-y-2 ml-auto w-3/4">
                    <div className="rounded-2xl bg-gradient-to-r from-brand.green to-brand.greenDark text-white p-4 text-sm">
                      {t('home.canISaferAlternative')}
                    </div>
                  </div>

                  <div className="rounded-2xl p-4 text-sm text-gray-800" style={{ background: 'rgba(37,99,235,0.08)', border: '1px solid rgba(37,99,235,0.15)' }}>
                    <p>{t('home.sureSubstitutes')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative bg-gradient-to-br from-brand.blue via-brand.blueLight to-brand.blue py-24 overflow-hidden" data-animate>
        {/* Decorative elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-10 right-10 w-72 h-72 bg-brand.green/20 rounded-full blur-3xl" />
          <div className="absolute bottom-10 left-10 w-80 h-80 rounded-full blur-3xl" style={{ background: 'rgba(16,185,129,0.15)' }} />
        </div>

        <div className="relative z-10 mx-auto max-w-3xl px-4 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 border border-white/30 mb-6 backdrop-blur">
            <Sparkles className="h-4 w-4 text-black" />
            <span className="text-sm font-semibold text-black">{t('home.readyToStart')}</span>
          </div>

          <h2 className="text-5xl font-bold text-gray-900">
            {t('home.startOrdering')}
          </h2>
          <p className="mt-4 text-lg text-gray-700 max-w-xl mx-auto">
            {t('home.startOrderingDesc')}
          </p>

          <div className="mt-10 flex flex-wrap gap-4 justify-center">
            <Button
              size="lg"
              onClick={() => navigate('/signup')}
              className="bg-white text-black hover:bg-gray-100 font-bold px-8 shadow-lg hover:shadow-xl transform hover:scale-110 transition-all duration-300 hover:-translate-y-1"
            >
              {t('home.getStartedFree')}
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate('/medicines')}
              className="border-2 border-black text-black hover:bg-black hover:text-white font-bold px-8 backdrop-blur transform hover:scale-110 transition-all duration-300 hover:-translate-y-1"
            >
              {t('home.browseMedicines')}
            </Button>
          </div>
        </div>
      </section>

      {/* Order Method Modal */}
      <OrderMethodModal
        isOpen={showOrderMethodModal}
        onClose={() => setShowOrderMethodModal(false)}
        onSelect={handleOrderMethodSelect}
      />
    </div>
  );
}


