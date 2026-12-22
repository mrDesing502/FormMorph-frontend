import { FileText } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Section } from '@/routes/dev/section';

const ROWS = [
  { id: '1', name: 'Satisfacción de pacientes', answers: 128, updated: '20 dic 2026' },
  { id: '2', name: 'Clima laboral del último trimestre', answers: 42, updated: '18 dic 2026' },
];

export function DataDemo() {
  const [retrying, setRetrying] = useState(false);

  return (
    <Section title="Tabs, tabla y estados de pantalla">
      <Tabs defaultValue="table">
        <TabsList aria-label="Ejemplos de datos">
          <TabsTrigger value="table">Tabla</TabsTrigger>
          <TabsTrigger value="loading">Carga</TabsTrigger>
          <TabsTrigger value="empty">Vacío</TabsTrigger>
          <TabsTrigger value="error">Error</TabsTrigger>
          <TabsTrigger value="busy" loading>
            Actualizando
          </TabsTrigger>
          <TabsTrigger value="disabled" disabled>
            Sin permiso
          </TabsTrigger>
        </TabsList>
        <TabsContent value="table">
          <Table caption="Formularios">
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Respuestas</TableHead>
                <TableHead>Actualizado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>
                    <Badge tone="success">Publicado</Badge>
                  </TableCell>
                  <TableCell>{row.answers}</TableCell>
                  <TableCell className="whitespace-nowrap">{row.updated}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
        <TabsContent value="loading">
          <SkeletonGroup label="Cargando formularios">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-24 rounded-card" />
            <Skeleton />
          </SkeletonGroup>
        </TabsContent>
        <TabsContent value="empty">
          <EmptyState
            icon={FileText}
            title="Aún no hay formularios"
            description="Crea el primero para empezar a recibir respuestas."
            action={<Button>Crear formulario</Button>}
          />
        </TabsContent>
        <TabsContent value="error">
          <ErrorState
            title="No pudimos cargar tus formularios"
            action={{
              loading: retrying,
              onClick: () => {
                setRetrying(true);
                window.setTimeout(() => setRetrying(false), 1200);
              },
            }}
          />
        </TabsContent>
        <TabsContent value="busy">
          <SkeletonGroup>
            <Skeleton />
          </SkeletonGroup>
        </TabsContent>
      </Tabs>
    </Section>
  );
}
