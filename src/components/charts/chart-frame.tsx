import { ChartColumn, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** Alterna una gráfica con su tabla equivalente. */
export function ChartFrame({
  name,
  chart,
  table,
}: {
  /** Distingue el botón cuando hay varias gráficas en la pantalla. */
  name: string;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  const Icon = showTable ? ChartColumn : Table2;

  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      <div className="w-full min-w-0">
        {showTable ? <div className="max-h-96 overflow-y-auto">{table}</div> : chart}
      </div>
      <Button variant="ghost" size="sm" onClick={() => setShowTable(!showTable)}>
        <Icon aria-hidden="true" className="mr-2 size-4" />
        {showTable ? 'Ver gráfica' : 'Ver tabla'}
        <span className="sr-only">: {name}</span>
      </Button>
    </div>
  );
}
