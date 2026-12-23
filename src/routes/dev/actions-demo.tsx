import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Row, Section } from '@/routes/dev/section';

const VARIANTS = [
  ['primary', 'Principal'],
  ['highlight', 'Destacado'],
  ['secondary', 'Secundario'],
  ['ghost', 'Discreto'],
  ['destructive', 'Destructivo'],
] as const;

export function ActionsDemo() {
  const [loading, setLoading] = useState(false);

  function simulate() {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 1500);
  }

  return (
    <>
      <Section title="Botones">
        {VARIANTS.map(([variant, label]) => (
          <Row key={variant}>
            <Button variant={variant}>{label}</Button>
            <Button variant={variant} disabled>
              Deshabilitado
            </Button>
            <Button variant={variant} loading>
              Guardando
            </Button>
          </Row>
        ))}
        <Row>
          <Button size="sm" variant="secondary">
            Pequeño
          </Button>
          <Button size="lg">
            <Plus aria-hidden="true" className="size-5" />
            Grande
          </Button>
          <Button size="icon" variant="ghost" aria-label="Borrar pregunta">
            <Trash2 aria-hidden="true" className="size-5" />
          </Button>
          <Button loading={loading} onClick={simulate}>
            Probar carga
          </Button>
        </Row>
      </Section>

      <Section title="Avisos y estados">
        <Alert title="Información">Los cambios se guardan como borrador.</Alert>
        <Alert tone="success">Formulario publicado.</Alert>
        <Alert tone="warning">Tu sesión vence pronto.</Alert>
        <Alert tone="error">No pudimos guardar. Inténtalo de nuevo.</Alert>
        <Row>
          <Badge>Borrador</Badge>
          <Badge tone="success">Publicado</Badge>
          <Badge tone="warning">Pendiente</Badge>
          <Badge tone="error">Rechazado</Badge>
          <Badge tone="data">Plataforma</Badge>
        </Row>
        <Row>
          <Button variant="secondary" onClick={() => toast.success('Cambios guardados')}>
            Aviso de éxito
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              toast.error('No pudimos guardar', {
                description: 'Revisa tu conexión.',
                action: { label: 'Reintentar', onClick: () => toast('Reintentando…') },
              })
            }
          >
            Aviso de error
          </Button>
        </Row>
      </Section>
    </>
  );
}
