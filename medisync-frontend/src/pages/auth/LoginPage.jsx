import { useMemo, useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Mail, Pill } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Input } from '../../components/ui';
import useAuthStore from '../../stores/authStore';
import { authService } from '../../services/auth.service';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { setAuth, isLoggedIn, role } = useAuthStore();
  const [formError, setFormError] = useState('');

  // Redirect if already logged in
  useEffect(() => {
    if (isLoggedIn) {
      if (role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (role === 'pharmacist') {
        navigate('/pharmacist', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    }
  }, [isLoggedIn, role, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const redirectPath = useMemo(() => {
    const from = location.state?.from?.pathname;
    return from || null;
  }, [location.state]);

  const onSubmit = async (values) => {
    try {
      setFormError('');
      const result = await authService.signin(values);
      setAuth(result.user, result.accessToken, result.role, result.refreshToken);

      toast.success('Welcome back to KlugMed.');

      if (redirectPath) {
        navigate(redirectPath, { replace: true });
        return;
      }

      if (result.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (result.role === 'pharmacist') {
        navigate('/pharmacist', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        'Unable to sign in. Please check your details.';
      toast.error(message);
      setFormError(message);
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">KlugMed</h1>
          <p className="text-gray-600">{t('auth.loginSubtitle', 'Sign in to your account')}</p>
        </div>

        {/* Error Message */}
        {formError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-3">
            <span className="text-sm text-red-700">{formError}</span>
          </div>
        )}

        {/* Form */}
        <div className="bg-white rounded-lg shadow-md p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">{t('auth.email')}</label>
              <Input
                name="email"
                type="email"
                placeholder="you@example.com"
                icon={Mail}
                register={register}
                error={errors.email?.message}
              />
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

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  className="h-4 w-4 rounded border-gray-300 text-brand.green focus:ring-brand.green cursor-pointer" 
                />
                <span className="text-sm text-gray-700">{t('auth.rememberMe', 'Remember me')}</span>
              </label>
              <Link to="/forgot-password" className="text-sm font-semibold text-brand.blue hover:text-brand.blueLight transition-colors">
                {t('auth.forgotPassword')}
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              fullWidth
              className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-semibold"
            >
              {t('auth.login')}
            </Button>
          </form>

          {/* Signup Link */}
          <p className="text-center text-sm text-gray-600 mt-6 border-t border-gray-200 pt-6">
            {t('auth.noAccount')}{' '}
            <Link to="/signup" className="font-semibold text-brand.blue hover:text-brand.blueLight transition-colors">
              {t('nav.signup')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}


