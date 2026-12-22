import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/cn';

describe('cn', () => {
  it('conserva tamaño y color de texto', () => {
    expect(cn('text-sm text-on-primary')).toBe('text-sm text-on-primary');
  });

  it.each([
    ['rounded-control rounded-card', 'rounded-card'],
    ['rounded-card rounded-block', 'rounded-block'],
    ['duration-fast duration-dialog', 'duration-dialog'],
    ['ease-soft-out ease-spring', 'ease-spring'],
    ['shadow-rest shadow-raised', 'shadow-raised'],
    ['elevation-rest elevation-floating', 'elevation-floating'],
    ['animate-fade-in animate-dialog-in', 'animate-dialog-in'],
    ['text-sm text-base', 'text-base'],
  ])('resuelve «%s»', (input, expected) => {
    expect(cn(input)).toBe(expected);
  });
});
