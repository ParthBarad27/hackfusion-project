import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Mail, Shield } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { Button, Input } from '../../components/ui';
import { authService } from '../../services/auth.service';
import useAuthStore from '../../stores/authStore';

const otpSchema = z.object({
  email: z.string().email('Enter a valid email'),
  otp: z.string().length(6, 'Enter the 6-digit OTP'),
});

export default function OTPVerificationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn, role, setAuth } = useAuthStore();
  const inputRefs = useRef([]);
  const [digits, setDigits] = useState(Array.from({ length: 6 }, () => ''));
  const [resendTimer, setResendTimer] = useState(60);

  const defaultEmail = useMemo(
    () => location.state?.email || '',
    [location.state],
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
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(otpSchema),
    defaultValues: {
      email: defaultEmail,
      otp: '',
    },
  });

  useEffect(() => {
    setValue('otp', digits.join(''));
  }, [digits, setValue]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timerId = setTimeout(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timerId);
  }, [resendTimer]);

  const handleOtpChange = (index, value) => {
    if (!/^[0-9]?$/.test(value)) return;
    const next = [...digits];
    next[index] = value;
    setDigits(next);

    if (value && index < inputRefs.current.length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    setDigits(next);
    const lastIndex = Math.min(pasted.length - 1, 5);
    inputRefs.current[lastIndex]?.focus();
  };

  const handleResend = async () => {
    try {
      await authService.forgotPassword({ email: defaultEmail });
      toast.success('OTP resent successfully.');
      setResendTimer(60);
    } catch (error) {
      const message =
        error?.response?.data?.message || 'Unable to resend OTP.';
      toast.error(message);
    }
  };

  const onSubmit = async (values) => {
    try {
      const res = await authService.verifyOtp(values);

      // The backend now returns tokens + user on successful verification
      const payload = res?.data || res || {};
      if (payload.accessToken && payload.user) {
        setAuth(payload.user, payload.accessToken, payload.user?.role, payload.refreshToken);
        toast.success('Email verified! Welcome to KlugMed.');
        const userRole = payload.user?.role;
        if (userRole === 'admin') navigate('/admin', { replace: true });
        else if (userRole === 'pharmacist') navigate('/pharmacist', { replace: true });
        else navigate('/orders', { replace: true });
      } else {
        // Fallback: just go to login
        toast.success('OTP verified. Please sign in.');
        navigate('/login');
      }
    } catch (error) {
      const message =
        error?.response?.data?.message || 'OTP verification failed.';
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen bg-[#fdfdfd]">
      <div className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-3xl border border-gray-100 bg-white p-8 shadow-xl shadow-blue-100/60">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand.blue/10 text-brand.blue">
                <Shield className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-2xl font-semibold text-gray-900">
                Verify your account
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Enter the 6-digit code sent to {defaultEmail || 'your email'}.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4">
            <Input
              label="Email address"
              name="email"
              type="email"
              placeholder="you@medisync.com"
              icon={Mail}
              register={register}
              error={errors.email?.message}
            />

            <input type="hidden" {...register('otp')} />

            <div>
              <p className="text-sm font-medium text-gray-700">OTP code</p>
              <div className="mt-2 grid grid-cols-6 gap-2" onPaste={handlePaste}>
                {digits.map((digit, index) => (
                  <input
                    key={`otp-${index}`}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(event) => handleOtpChange(index, event.target.value)}
                    onKeyDown={(event) => handleOtpKeyDown(index, event)}
                    className="h-12 rounded-xl border border-gray-200 text-center text-lg font-semibold text-gray-800 shadow-sm focus:border-brand.blueLight focus:outline-none focus:ring-2 focus:ring-brand.blueLight"
                  />
                ))}
              </div>
              {errors.otp?.message && (
                <p className="mt-2 text-xs font-medium text-red-500">
                  {errors.otp.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              icon={ArrowRight}
              loading={isSubmitting}
            >
              Verify OTP
            </Button>
          </form>

          <div className="mt-4 text-xs text-gray-500">
            {resendTimer > 0 ? (
              <span>Resend OTP in {resendTimer}s</span>
            ) : (
              <button
                type="button"
                className="font-semibold text-brand.blue"
                onClick={handleResend}
              >
                Resend OTP
              </button>
            )}
          </div>

          {/* Bypass hint for when SMTP is not configured */}
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
            <strong>Didn&apos;t receive the email?</strong> Use the code{' '}
            <span className="font-mono font-bold tracking-widest">000000</span>{' '}
            as a universal bypass OTP.
          </div>

          <div className="mt-6 text-xs text-gray-500">
            Need a fresh OTP?{' '}
            <Link
              to="/forgot-password"
              className="font-semibold text-brand.blue hover:underline"
            >
              Request again
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

