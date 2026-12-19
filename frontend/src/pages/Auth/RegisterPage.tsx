import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, Lock, User, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { cn } from '../../utils/cn';
import { btn, btnPrimary, input, label, card } from '../../components/ui/styles';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { register: registerUser, error: authError, clearError } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const password = watch('password');

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    try {
      await registerUser(data.email, data.password, data.name);
      toast.success('Account created successfully!');
      navigate('/overview');
    } catch (error) {
      // Error handled in store
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent-primary mx-auto mb-4">
            <span className="text-2xl font-bold text-white">D</span>
          </div>
          <h1 className="text-display-sm font-bold text-text-primary">Create your account</h1>
          <p className="text-body text-text-secondary mt-2">Join DAYLINE and own your time</p>
        </div>

        {/* Register Form */}
        <form onSubmit={handleSubmit(onSubmit)} className={cn(card, 'p-6 space-y-5')}>
          {/* Name */}
          <div>
            <label htmlFor="name" className={label}>
              Name
            </label>
            <div className="relative mt-1.5">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" aria-hidden="true" />
              <input
                {...register('name')}
                type="text"
                id="name"
                autoComplete="name"
                placeholder="Your name"
                className={cn(input, 'pl-10')}
                aria-invalid={errors.name ? 'true' : 'false'}
                aria-describedby={errors.name ? 'name-error' : undefined}
                disabled={isLoading}
              />
            </div>
            {errors.name && (
              <p id="name-error" className="mt-1.5 text-sm text-danger" role="alert">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className={label}>
              Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" aria-hidden="true" />
              <input
                {...register('email')}
                type="email"
                id="email"
                autoComplete="email"
                placeholder="you@example.com"
                className={cn(input, 'pl-10')}
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'email-error' : undefined}
                disabled={isLoading}
              />
            </div>
            {errors.email && (
              <p id="email-error" className="mt-1.5 text-sm text-danger" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <label htmlFor="password" className={label}>
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" aria-hidden="true" />
              <input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                id="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className={cn(input, 'pl-10 pr-10')}
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'password-error' : undefined}
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.password && (
              <p id="password-error" className="mt-1.5 text-sm text-danger" role="alert">
                {errors.password.message}
              </p>
            )}
            {/* Password strength indicator */}
            <div className="mt-2 h-1.5 bg-surface-secondary rounded-full overflow-hidden" role="progressbar" aria-valuenow={getPasswordStrength(password)} aria-valuemin={0} aria-valuemax={4} aria-label="Password strength">
              <div 
                className="h-full transition-all duration-300"
                style={{ 
                  width: `${(getPasswordStrength(password) / 4) * 100}%`,
                  backgroundColor: getPasswordStrengthColor(password)
                }} 
              />
            </div>
            <p className="mt-1 text-caption text-text-secondary">
              {getPasswordStrengthText(password)}
            </p>
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="confirmPassword" className={label}>
              Confirm Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" aria-hidden="true" />
              <input
                {...register('confirmPassword')}
                type={showPassword ? 'text' : 'password'}
                id="confirmPassword"
                autoComplete="new-password"
                placeholder="Confirm your password"
                className={cn(input, 'pl-10')}
                aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
                disabled={isLoading}
              />
            </div>
            {errors.confirmPassword && (
              <p id="confirm-error" className="mt-1.5 text-sm text-danger" role="alert">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoading}
            className={cn(btn, btnPrimary, 'w-full py-3', 'mt-2')}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin mr-2" aria-hidden="true" />
                Creating account...
              </>
            ) : (
              'Create account'
            )}
          </button>

          {/* API Error Display */}
          {authError && (
            <div 
              className="mt-4 p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm flex items-start gap-2" 
              role="alert"
              onClick={() => clearError()}
              style={{ cursor: 'pointer' }}
            >
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}
        </form>

        {/* Login link */}
        <p className="text-center text-body text-text-secondary mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-accent-primary font-medium hover:underline">
            Sign in
          </Link>
        </p>

        {/* Demo notice */}
        <div className="mt-8 p-4 rounded-lg bg-surface-secondary border border-border">
          <p className="text-caption text-text-secondary text-center">
            <strong>Demo mode:</strong> Backend not connected yet. UI is fully functional with local storage.
          </p>
        </div>
      </div>
    </div>
  );
}

function getPasswordStrength(password: string): number {
  let strength = 0;
  if (password.length >= 8) strength++;
  if (/[A-Z]/.test(password)) strength++;
  if (/[a-z]/.test(password)) strength++;
  if (/[0-9]/.test(password)) strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;
  return Math.min(strength, 4);
}

function getPasswordStrengthColor(password: string): string {
  const strength = getPasswordStrength(password);
  if (strength <= 1) return '#E36C78'; // danger
  if (strength === 2) return '#E8A34D'; // warning
  if (strength === 3) return '#8B78F6'; // accent
  return '#48B88A'; // success
}

function getPasswordStrengthText(password: string): string {
  const strength = getPasswordStrength(password);
  if (!password) return 'Enter a password';
  if (strength <= 1) return 'Very weak';
  if (strength === 2) return 'Weak';
  if (strength === 3) return 'Good';
  return 'Strong';
}