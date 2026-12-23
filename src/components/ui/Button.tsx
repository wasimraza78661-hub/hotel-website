import React from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'gold' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-wide transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#C8A46B]/50 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' &&
          'bg-[#14261E] text-[#FDFBF7] hover:bg-[#1D3B2F] shadow-sm',
        variant === 'gold' &&
          'bg-[#C8A46B] text-[#0E1714] hover:bg-[#DFC496] shadow-sm font-semibold',
        variant === 'secondary' &&
          'bg-[#F4EFE6] text-[#14261E] hover:bg-[#E8DFD1] border border-[#E8DFD1]',
        variant === 'outline' &&
          'border border-[#14261E]/25 bg-transparent text-[#14261E] hover:border-[#C8A46B] hover:text-[#14261E]',
        variant === 'ghost' &&
          'bg-transparent text-[#1C201E] hover:bg-[#F4EFE6]',
        variant === 'danger' &&
          'bg-red-700 text-white hover:bg-red-800',
        size === 'sm' && 'px-3.5 py-1.5 text-xs',
        size === 'md' && 'px-5 py-2.5 text-sm',
        size === 'lg' && 'px-7 py-3.5 text-sm',
        className
      )}
      {...props}
    />
  );
}
