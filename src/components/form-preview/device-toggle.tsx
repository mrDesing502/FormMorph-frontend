import { Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type Device = 'mobile' | 'desktop';

const DEVICES = [
  { value: 'mobile', label: 'Móvil', Icon: Smartphone },
  { value: 'desktop', label: 'Escritorio', Icon: Monitor },
] as const;

export function DeviceToggle({
  device,
  onChange,
}: {
  device: Device;
  onChange: (device: Device) => void;
}) {
  return (
    <div role="group" aria-label="Tamaño de la vista previa" className="flex justify-center gap-2">
      {DEVICES.map(({ value, label, Icon }) => (
        <Button
          key={value}
          size="sm"
          variant={device === value ? 'primary' : 'secondary'}
          aria-pressed={device === value}
          onClick={() => onChange(value)}
        >
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </Button>
      ))}
    </div>
  );
}
