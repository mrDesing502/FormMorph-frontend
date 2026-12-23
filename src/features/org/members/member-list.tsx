import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate } from '@/lib/dates';
import type { Member } from './api';
import { RemoveMember, type Removed } from './remove-member';
import { memberLabel, ROLES } from './roles';
import { useWide } from '@/components/use-wide';

type ListProps = {
  members: Member[];
  selfId: string | undefined;
  canManage: boolean;
  onRemoved: (removed: Removed) => void;
};

function Identity({ member, isSelf }: { member: Member; isSelf: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        <span className="min-w-0 wrap-anywhere">{memberLabel(member)}</span>
        {isSelf && <Badge tone="data">Tú</Badge>}
      </p>
      {member.name && member.email && (
        <p className="text-sm wrap-anywhere text-muted-foreground">{member.email}</p>
      )}
    </div>
  );
}

function RoleBadge({ role }: { role: Member['role'] }) {
  return <Badge icon={ROLES[role].icon}>{ROLES[role].label}</Badge>;
}

export function MemberList({ members, selfId, canManage, onRemoved }: ListProps) {
  const wide = useWide();

  if (wide) {
    return (
      <Table caption="Miembros" captionHidden className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead>Persona</TableHead>
            <TableHead className="w-40">Rol</TableHead>
            <TableHead className="w-36">Desde</TableHead>
            {canManage && <TableHead className="w-40">Acciones</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.userId}>
              <TableCell>
                <Identity member={member} isSelf={member.userId === selfId} />
              </TableCell>
              <TableCell>
                <RoleBadge role={member.role} />
              </TableCell>
              <TableCell className="tabular-nums">{formatDate(member.createdAt)}</TableCell>
              {canManage && (
                <TableCell>
                  <RemoveMember
                    member={member}
                    isSelf={member.userId === selfId}
                    onRemoved={onRemoved}
                  />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  return (
    <ul aria-label="Miembros" className="flex flex-col gap-3">
      {members.map((member) => (
        <li
          key={member.userId}
          className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border border-foreground/10 bg-card p-4"
        >
          <Identity member={member} isSelf={member.userId === selfId} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <RoleBadge role={member.role} />
            <span className="text-sm text-muted-foreground">
              Desde {formatDate(member.createdAt)}
            </span>
          </div>
          {canManage && (
            <div>
              <RemoveMember member={member} isSelf={member.userId === selfId} onRemoved={onRemoved} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
