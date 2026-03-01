import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Mail,
  User,
  Lock,
  Stethoscope,
  Pill,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Input } from '../../components/ui';
import { authService } from '../../services/auth.service';
import useAuthStore from '../../stores/authStore';

export default function SignupPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { isLoggedIn, role } = useAuthStore();

  const signupSchema = useMemo(() => z
    .object({
      name: z.string().min(2, t('auth.fullNameRequired')),
      email: z.string().email(t('auth.validEmail')),
      phone: z
        .string()
        .refine(
          (val) => {
            if (!val || val.trim() === '') return true;
            const cleaned = val.replace(/[\s\-\.\(\)]/g, '').replace(/^\+?91/, '');
            return /^[6-9]\d{9}$/.test(cleaned);
          },
          { message: t('auth.validPhone') }
        )
        .optional()
        .or(z.literal('')),
      role: z.enum(['user', 'pharmacist']),
      password: z.string().min(8, t('auth.passwordMin')),
      confirmPassword: z.string().min(8, t('auth.confirmRequired')),
    })
    .refine((values) => values.password === values.confirmPassword, {
      message: t('auth.passwordsMustMatch'),
      path: ['confirmPassword'],
    }), [t]);

  // Redirect if already logged in
  useEffect(() => {
    if (isLoggedIn) {
      if (role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (role === 'pharmacist') {
        navigate('/pharmacist', { replace: true });
      } else {
        navigate('/orders', { replace: true });
      }
    }
  }, [isLoggedIn, role, navigate]);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      role: 'user',
      password: '',
      confirmPassword: '',
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values) => {
    try {
      // Normalize phone: strip spaces/dashes/+91 prefix → send bare 10 digits
      let phone = values.phone
        ? values.phone.replace(/[\s\-\.\(\)]/g, '').replace(/^\+?91/, '')
        : undefined;
      if (phone === '') phone = undefined;
      
      await authService.signup({
        name: values.name,
        email: values.email,
        phone,
        password: values.password,
        role: values.role,
      });
      toast.success(t('auth.accountCreated'));
      navigate('/verify-otp', { state: { email: values.email } });
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        t('auth.unableCreate');
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark mx-auto mb-4 shadow-lg">
            <Pill className="h-8 w-8 text-gray-900" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{t('auth.signup')}</h1>
          <p className="text-gray-600">{t('auth.joinKlugMed', 'Join KlugMed today')}</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-lg shadow-md p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">{t('auth.name')}</label>
              <Input
                name="name"
                placeholder={t('auth.yourFullName')}
                icon={User}
                register={register}
                error={errors.name?.message}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">{t('auth.email')}</label>
              <Input
                name="email"
                type="email"
                placeholder={t('auth.emailPlaceholder')}
                icon={Mail}
                register={register}
                error={errors.email?.message}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">{t('auth.phone', 'Phone')} ({t('auth.optional', 'Optional')})</label>
              <div className="flex items-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus-within:border-brand.blueLight focus-within:ring-2 focus-within:ring-brand.blueLight/30 transition-all">
                <span className="text-gray-500 font-medium select-none">+91</span>
                <input
                  type="tel"
                  placeholder={t('auth.phonePlaceholder')}
                  maxLength={10}
                  className="ml-2 flex-1 border-none bg-transparent text-sm outline-none placeholder-gray-400 text-gray-900"
                  {...register('phone')}
                />
              </div>
              <p className="text-xs text-gray-400">10-digit number without country code</p>
              {errors.phone?.message && (
                <p className="text-xs text-red-600 font-medium">{errors.phone?.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">{t('auth.password')}</label>
              <Input
                name="password"
                type="password"
                placeholder="••••••••"
                icon={Lock}
                register={register}
                error={errors.password?.message}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">{t('auth.confirmPassword', 'Confirm Password')}</label>
              <Input
                name="confirmPassword"
                type="password"
                placeholder="••••••••"
                icon={Lock}
                register={register}
                error={errors.confirmPassword?.message}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">{t('auth.iAmA', 'I am a')}</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'user', icon: User, label: t('auth.patient') },
                  { value: 'pharmacist', icon: Stethoscope, label: t('auth.pharmacist') },
                ].map((r) => (
                  <label
                    key={r.value}
                    className={`relative flex cursor-pointer items-center gap-2 rounded-lg border-2 p-3 transition-all ${
                      selectedRole === r.value
                        ? 'border-brand.green bg-brand.green/10 shadow-sm'
                        : 'border-gray-200 bg-white hover:border-brand.green hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      value={r.value}
                      {...register('role')}
                      className="cursor-pointer accent-brand.green"
                    />
                    <r.icon className={`h-4 w-4 ${selectedRole === r.value ? 'text-brand.green' : 'text-gray-400'}`} />
                    <span className={`text-sm font-semibold ${selectedRole === r.value ? 'text-gray-900' : 'text-gray-600'}`}>{r.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              fullWidth
              className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-semibold mt-2"
            >
              {t('auth.signup')}
            </Button>
          </form>

          {/* Sign In Link */}
          <p className="text-center text-sm text-gray-600 mt-6 border-t border-gray-200 pt-6">
            {t('auth.hasAccount')}{' '}
            <Link to="/login" className="font-semibold text-brand.blue hover:text-brand.blueLight transition-colors">
              {t('auth.login')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}


