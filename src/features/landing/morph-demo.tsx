import { useState } from 'react';
import { cn } from '@/lib/cn';
import { DEMO_QUESTION, DEMO_VERSIONS, type DemoVersion } from './demo-versions';
import { QuestionPreview } from './question-preview';

// Solo opacidad, escala y posición. Con movimiento reducido, index.css deja el fundido.
const ENTER =
  'transition-[opacity,scale,translate] duration-morph ease-spring-soft starting:opacity-0';

export function MorphDemo() {
  const [current, setCurrent] = useState<DemoVersion>(DEMO_VERSIONS[0]);
  // La versión más alta ya publicada: volver atrás no borra ninguna respuesta.
  const [latest, setLatest] = useState(1);
  const saved = DEMO_VERSIONS.filter((version) => version.number <= latest).flatMap((version) =>
    version.answers.map((answer) => ({ version: version.number, answer })),
  );

  function show(version: DemoVersion) {
    setCurrent(version);
    setLatest((previous) => Math.max(previous, version.number));
  }

  return (
    <section aria-labelledby="demo-titulo" className="min-w-0 rounded-block bg-muted p-3 sm:p-6">
      <h2 id="demo-titulo" className="text-xl">
        Cambia la pregunta
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Ejemplo con datos inventados. Elige una versión y mira las respuestas.
      </p>

      <div role="group" aria-label="Versión de la pregunta" className="mt-4 grid grid-cols-3 gap-2">
        {DEMO_VERSIONS.map((version) => (
          <button
            key={version.number}
            type="button"
            aria-pressed={current === version}
            onClick={() => show(version)}
            className="flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-control-border bg-card px-2 py-2 text-center text-sm font-semibold transition-transform duration-fast active:scale-98 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
          >
            <version.Icon aria-hidden="true" className="size-4" />
            {version.typeName}
          </button>
        ))}
      </div>

      {/* La tarjeta se queda; cambian la franja y el contenido. */}
      <div className="relative mt-3 min-h-64 overflow-hidden rounded-card border p-4 pl-6 elevation-raised">
        <span
          key={current.stripe}
          aria-hidden="true"
          className={cn('absolute inset-y-0 left-0 w-2', current.stripe, ENTER)}
        />
        <div key={current.kind} className={cn('origin-top starting:scale-95', ENTER)}>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <current.Icon aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {current.typeName}, versión {current.number}
            </span>
          </p>
          <p className="mt-2 mb-4 font-display text-xl font-semibold">{DEMO_QUESTION}</p>
          <QuestionPreview kind={current.kind} />
        </div>
      </div>

      <h3 id="demo-respuestas" className="mt-4 text-lg">
        Respuestas guardadas (ejemplo)
      </h3>
      <p role="status" className="text-sm text-muted-foreground">
        {saved.length} respuestas. Ninguna se pierde al publicar otra versión.
      </p>
      <ul aria-labelledby="demo-respuestas" className="mt-2 flex min-h-40 flex-col gap-1">
        {saved.map(({ version, answer }) => (
          <li
            key={answer}
            className={cn(
              'flex items-center justify-between gap-3 rounded-control bg-card px-3 py-2 text-sm starting:translate-y-2',
              ENTER,
            )}
          >
            <span className="min-w-0">{answer}</span>
            <span className="shrink-0 text-xs text-muted-foreground">versión {version}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
