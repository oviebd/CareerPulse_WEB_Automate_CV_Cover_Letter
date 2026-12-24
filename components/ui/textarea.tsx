import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  maxLength?: number;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, maxLength, id, value, ...props }, ref) => {
    const inputId = id ?? props.name;
    const len =
      typeof value === 'string' ? value.length : undefined;
    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={inputId}
            className="cp-label"
          >
            {label}
          </label>
        ) : null}
        <textarea
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          maxLength={maxLength}
          value={value}
          className={cn(
            'cp-field min-h-[120px]',
            className
          )}
          onInput={(e) => {
            const el = e.currentTarget;
            el.style.height = 'auto';
            el.style.height = `${Math.max(el.scrollHeight, 120)}px`;
            props.onInput?.(e);
          }}
          {...props}
        />
        <div className="mt-1 flex justify-between gap-2">
          {error ? (
            <p className="cp-bad pl-1 text-sm">{error}</p>
          ) : (
            <span />
          )}
          {maxLength != null && len !== undefined ? (
            <span className="text-xs text-[var(--color-muted)]">
              {len}/{maxLength}
            </span>
          ) : null}
        </div>
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';
