import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, Lock, CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { Button, Input } from '../../components/ui';
import { authService } from '../../services/auth.service';
import useAuthStore from '../../stores/authStore';

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email'),
});

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { isLoggedIn, role } = useAuthStore();
  const [submitted, setSubmitted] = useState(false);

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
    resolver: zodResolver(forgotSchema),
    defaultValues: {
      email: '',
    },
  });

  const onSubmit = async (values) => {
    try {
      await authService.forgotPassword({ email: values.email });
      setSubmitted(true);
      toast.success('Check your email for reset link.');
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        'Unable to send reset email. Please try again.';
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-brand.blue to-brand.blueLight mx-auto mb-4 shadow-lg">
            <Lock className="h-8 w-8 text-gray-900" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Forgot Password?</h1>
          <p className="text-gray-600">We'll help you reset it</p>
        </div>

        {/* Form Container */}
        <div className="bg-white rounded-lg shadow-md p-8">
          {!submitted ? (
            /* Reset Form */
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-gray-900">Email Address</label>
                <Input
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  icon={Mail}
                  register={register}
                  error={errors.email?.message}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={isSubmitting}
                fullWidth
                className="bg-gradient-to-r from-brand.blue to-brand.blueLight hover:from-brand.blueLight hover:to-brand.blue text-gray-900 font-semibold"
              >
                Send Reset Link
              </Button>

              <div className="text-center text-sm text-gray-600 border-t border-gray-200 pt-6">
                Remember your password?{' '}
                <Link to="/login" className="font-semibold text-brand.blue hover:text-brand.blueLight transition-colors">
                  Sign in
                </Link>
              </div>
            </form>
          ) : (
            /* Success Message */
            <div className="space-y-6">
              <div className="rounded-lg bg-green-50 border border-green-200 p-6 text-center space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 mx-auto">
                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Check Your Email</p>
                  <p className="text-sm text-gray-600 mt-2">
                    We've sent a password reset link to your email. Click the link to reset your password.
                  </p>
                  <p className="text-xs text-gray-500 mt-3">
                    The link will expire in 1 hour.
                  </p>
                </div>
              </div>

              <Button
                fullWidth
                onClick={() => navigate('/login')}
                className="bg-gray-200 hover:bg-gray-300 text-gray-900 font-semibold"
              >
                Back to Sign In
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

