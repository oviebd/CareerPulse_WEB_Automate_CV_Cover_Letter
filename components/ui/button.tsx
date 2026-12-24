import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const kinds = {
  primary: 'blue',
  secondary: undefined,
  ghost: 'plain',
  danger: 'danger',
} as const;

const sizes = { sm: 'small', md: undefined, lg: 'big' } as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof kinds;
  size?: keyof typeof sizes;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = 'primary', size = 'md', loading, disabled, icon, children, ...props },
    ref
  ) => (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      data-kind={kinds[variant]}
      data-size={sizes[size]}
      className={cn('cp-btn', className)}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </button>
  )
);
Button.displayName = 'Button';
