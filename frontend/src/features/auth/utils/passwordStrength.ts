export interface PasswordCheck {
  id: 'minLength' | 'uppercase' | 'number' | 'symbol';
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  score: number;
  label: string;
  barClass: string;
  widthClass: string;
  checks: PasswordCheck[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks: PasswordCheck[] = [
    { id: 'minLength', label: '8+ characters', met: password.length >= 8 },
    { id: 'uppercase', label: 'Uppercase letter', met: /[A-Z]/.test(password) },
    { id: 'number', label: 'Number', met: /[0-9]/.test(password) },
    { id: 'symbol', label: 'Symbol', met: /[^A-Za-z0-9]/.test(password) },
  ];

  const score = checks.reduce((sum, check) => sum + (check.met ? 1 : 0), 0);

  if (score <= 1) {
    return {
      score,
      label: 'Weak',
      barClass: 'bg-error',
      widthClass: 'w-1/4',
      checks,
    };
  }
  if (score === 2) {
    return {
      score,
      label: 'Fair',
      barClass: 'bg-warning',
      widthClass: 'w-2/4',
      checks,
    };
  }
  if (score === 3) {
    return {
      score,
      label: 'Good',
      barClass: 'bg-primary',
      widthClass: 'w-3/4',
      checks,
    };
  }
  return {
    score,
    label: 'Strong password',
    barClass: 'bg-success',
    widthClass: 'w-full',
    checks,
  };
}
