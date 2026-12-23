import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'relative inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-sm font-semibold transition-transform duration-fast ease-soft-out select-none not-aria-disabled:not-disabled:active:scale-98 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-progress',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary hover:not-disabled:bg-primary-hover',
        highlight: 'bg-accent text-on-accent hover:not-disabled:bg-accent-hover',
        secondary:
          'border border-control-border bg-card text-foreground hover:not-disabled:bg-muted',
        ghost: 'text-foreground hover:not-disabled:bg-muted',
        destructive: 'bg-destructive text-on-destructive hover:not-disabled:bg-destructive-hover',
      },
      size: {
        sm: 'px-3',
        md: 'px-4',
        lg: 'min-h-12 px-6 text-base',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);
