export function ChartTooltip({ title, value }: { title: string; value: string }) {
  return (
    <div className="elevation-floating rounded-control border px-3 py-2 text-sm">
      <p className="text-muted-foreground">{title}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}
