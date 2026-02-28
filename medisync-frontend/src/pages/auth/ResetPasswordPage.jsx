import { useMemo, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Lock } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { Button, Input } from '../../components/ui';
import { authService } from '../../services/auth.service';
import useAuthStore from '../../stores/authStore';

const resetSchema = z
  .object({
    token: z.string().min(4, 'Reset token is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your password'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { isLoggedIn, role } = useAuthStore();
  const [searchParams] = useSearchParams();

  const defaultToken = useMemo(
    () => searchParams.get('token') || '',
    [searchParams],
  );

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
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: defaultToken,
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values) => {
    try {
      await authService.resetPassword({
        token: values.token,
        password: values.password,
      });
      toast.success('Password updated. Please sign in.');
      navigate('/login');
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        'Unable to reset password. Please try again.';
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark mx-auto mb-4 shadow-lg">
            <KeyRound className="h-8 w-8 text-gray-900" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Create New Password</h1>
          <p className="text-gray-600">Set a strong password for your account</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-lg shadow-md p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">Reset Token</label>
              <Input
                name="token"
                placeholder="Paste reset token from email"
                icon={KeyRound}
                register={register}
                error={errors.token?.message}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-900">New Password</label>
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
              <label className="block text-sm font-semibold text-gray-900">Confirm Password</label>
              <Input
                name="confirmPassword"
                type="password"
                placeholder="••••••••"
                icon={Lock}
                register={register}
                error={errors.confirmPassword?.message}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              fullWidth
              className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-semibold"
            >
              Update Password
            </Button>

            <div className="text-center text-sm text-gray-600 border-t border-gray-200 pt-6">
              Ready to sign in?{' '}
              <Link to="/login" className="font-semibold text-brand.green hover:text-brand.greenDark transition-colors">
                Back to login
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

