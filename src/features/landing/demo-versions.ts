import { CircleDot, Gauge, Type, type LucideIcon } from 'lucide-react';

export const DEMO_QUESTION = '¿Cómo te fue en tu cita?';

export type DemoVersion = {
  number: number;
  kind: 'text' | 'choice' | 'nps';
  typeName: string;
  Icon: LucideIcon;
  /** Color de la familia de la pregunta. */
  stripe: string;
  /** Respuestas de ejemplo que llegaron con esta versión. */
  answers: string[];
};

export const DEMO_VERSIONS: [DemoVersion, DemoVersion, DemoVersion] = [
  {
    number: 1,
    kind: 'text',
    typeName: 'Texto corto',
    Icon: Type,
    stripe: 'bg-primary',
    answers: ['«Me atendieron rápido»', '«Esperé un poco»'],
  },
  {
    number: 2,
    kind: 'choice',
    typeName: 'Opción única',
    Icon: CircleDot,
    stripe: 'bg-data',
    answers: ['Muy bien'],
  },
  {
    number: 3,
    kind: 'nps',
    typeName: 'Escala 0 a 10 (NPS)',
    Icon: Gauge,
    stripe: 'bg-accent',
    answers: ['9 de 10'],
  },
];
