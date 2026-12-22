import { Circle } from 'lucide-react';
import type { DemoVersion } from './demo-versions';

const CHOICES = ['Muy bien', 'Regular', 'Mal'];
const NPS = Array.from({ length: 11 }, (_, value) => value);

/** Dibujo de cómo se ve la pregunta: no son campos, aquí no se contesta nada. */
export function QuestionPreview({ kind }: { kind: DemoVersion['kind'] }) {
  if (kind === 'text') {
    return (
      <p className="rounded-control border border-control-border px-3 py-3 text-muted-foreground">
        Escribe tu respuesta
      </p>
    );
  }
  if (kind === 'choice') {
    return (
      <ul className="flex flex-col gap-2">
        {CHOICES.map((choice) => (
          <li
            key={choice}
            className="flex items-center gap-3 rounded-control border border-control-border px-3 py-2"
          >
            <Circle aria-hidden="true" className="size-4 text-muted-foreground" />
            {choice}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div>
      <ol aria-label="Escala de 0 a 10" className="grid grid-cols-6 gap-1 sm:grid-cols-11">
        {NPS.map((value) => (
          <li
            key={value}
            className="rounded-control border border-control-border py-2 text-center text-sm font-semibold tabular-nums"
          >
            {value}
          </li>
        ))}
      </ol>
      <p className="mt-2 flex justify-between gap-4 text-xs text-muted-foreground">
        <span>Nada probable que nos recomiende</span>
        <span className="text-right">Muy probable</span>
      </p>
    </div>
  );
}
