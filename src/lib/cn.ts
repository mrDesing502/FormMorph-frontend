import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** Los nombres propios de tokens.css, para que tailwind-merge sepa qué clases chocan. */
const twMerge = extendTailwindMerge<'elevation'>({
  extend: {
    theme: {
      radius: ['control', 'card', 'block'],
      shadow: ['rest', 'raised', 'floating'],
      ease: ['soft-out', 'spring', 'spring-soft'],
      animate: [
        'fade-in',
        'fade-out',
        'menu-in',
        'menu-out',
        'dialog-in',
        'dialog-out',
        'sheet-up-in',
        'sheet-up-out',
        'sheet-right-in',
        'sheet-right-out',
      ],
    },
    classGroups: {
      duration: [{ duration: ['fast', 'menu', 'menu-exit', 'dialog', 'question', 'morph'] }],
      elevation: [{ elevation: ['rest', 'raised', 'floating'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
