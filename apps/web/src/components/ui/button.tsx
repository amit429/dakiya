import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'ink' | 'sun' | 'outline' | 'quiet';
type Size = 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  ink: 'bg-ink text-white hover:bg-moss',
  sun: 'bg-sun text-ink hover:bg-white',
  outline: 'border border-ink bg-white text-ink hover:bg-sun-soft',
  quiet: 'text-ink underline-offset-4 hover:underline',
};

const SIZES: Record<Size, string> = {
  md: 'min-h-11 px-4 text-[15px]',
  lg: 'min-h-[58px] px-7 text-[17px]',
};

const base =
  'inline-flex items-center justify-center gap-2 rounded-md font-semibold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer';

export function buttonClass(variant: Variant = 'ink', size: Size = 'md', className?: string) {
  return cn(base, VARIANTS[variant], SIZES[size], className);
}

type ButtonProps = ComponentProps<'button'> & { variant?: Variant; size?: Size };

export function Button({ variant, size, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function LinkButton({ variant, size, className, ...props }: LinkButtonProps) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
