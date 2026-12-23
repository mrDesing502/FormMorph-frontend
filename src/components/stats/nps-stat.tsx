import { Frown, Meh, Smile } from 'lucide-react';
import { BarList, type BarItem } from '@/components/charts/bar-list';
import { formatNps } from '@/components/stats/format';
import type { NpsStat } from '@/lib/stats';

/**
 * Coral y ámbar casi no se distinguen con deuteranopía o protanopía: los pasivos llevan rayas,
 * y cada grupo tiene su icono y su nombre.
 */
const STRIPES = 'bg-chart-4 texture-stripes';

export function NpsStatView({ name, stat }: { name: string; stat: NpsStat }) {
  if (stat.nps === null) return <p className="text-muted-foreground">Sin respuestas</p>;

  const items: BarItem[] = [
    { label: 'Detractores (0 a 6)', count: stat.detractors, icon: Frown, barClass: 'bg-chart-3' },
    { label: 'Pasivos (7 y 8)', count: stat.passives, icon: Meh, barClass: STRIPES },
    { label: 'Promotores (9 y 10)', count: stat.promoters, icon: Smile, barClass: 'bg-chart-1' },
  ];

  return (
    <>
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="font-display text-3xl tabular-nums">{formatNps(stat.nps)}</span>
        <span className="text-sm text-muted-foreground">índice NPS, de -100 a +100</span>
      </p>
      <BarList
        name={name}
        column="Grupo"
        items={items}
        whole={stat.detractors + stat.passives + stat.promoters}
      />
    </>
  );
}
