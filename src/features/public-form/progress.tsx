export function Progress({ index, total }: { index: number; total: number }) {
  const review = index >= total;
  const text = review ? 'Listo para enviar' : `Pregunta ${index + 1} de ${total}`;

  return (
    <div className="flex flex-col gap-2">
      <div
        role="progressbar"
        aria-label="Progreso"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(index + 1, total)}
        aria-valuetext={text}
        className="h-2 overflow-hidden rounded-control bg-muted"
      >
        <div
          className="h-full origin-left bg-primary transition-transform duration-question ease-spring"
          style={{ transform: `scaleX(${Math.min(index + 1, total) / total})` }}
        />
      </div>
      <p aria-hidden="true" className="text-sm text-muted-foreground tabular-nums">
        {text}
      </p>
    </div>
  );
}
