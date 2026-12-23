import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ORG_SCOPES } from './scopes';

export function ToolsTable() {
  return (
    <Table caption="Qué puede hacer con cada permiso">
      <TableHeader>
        <TableRow>
          <TableHead>Permiso</TableHead>
          <TableHead>Puede</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ORG_SCOPES.map((scope) => (
          <TableRow key={scope.value}>
            <TableCell>{scope.label}</TableCell>
            <TableCell>
              {scope.can}
              <span className="block text-xs wrap-anywhere text-muted-foreground">
                {scope.tools.join(', ')}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
