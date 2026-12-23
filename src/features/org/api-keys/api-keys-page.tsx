import { useInfiniteQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CreateKeyDialog } from '@/components/api-keys/create-key-dialog';
import { KeyList } from '@/components/api-keys/key-list';
import { Alert } from '@/components/ui/alert';
import { apiKeysOptions, describeCreateError, useApiKeyActions } from './data';
import { McpGuide } from './mcp-guide';
import { ORG_SCOPE_LABELS, ORG_SCOPES } from './scopes';

export function Component() {
  const query = useInfiniteQuery(apiKeysOptions);
  const keys = query.data?.pages.flatMap((page) => page.items);
  const { create, revoke } = useApiKeyActions();

  async function revokeAndTell(id: string) {
    await revoke(id);
    toast.success('Clave revocada.');
  }

  return (
    <div className="flex w-full max-w-3xl min-w-0 flex-col gap-8">
      <section aria-label="Claves de tu organización" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl">API keys</h1>
          <CreateKeyDialog
            sessionScope="org"
            scopes={ORG_SCOPES}
            notice={
              <Alert tone="warning">
                Quien tenga la clave puede usar estos permisos sin iniciar sesión. No vence: sirve
                hasta que la revoques.
              </Alert>
            }
            onCreate={create}
            describeError={describeCreateError}
          />
        </div>
        <p className="text-muted-foreground">
          Una clave deja que un programa o asistente use FormMorph en nombre de tu organización.
        </p>
        <KeyList
          keys={keys}
          query={query}
          scopeLabels={ORG_SCOPE_LABELS}
          emptyDescription="Crea la primera con «Crear clave» para conectar un asistente."
          onRevoke={revokeAndTell}
        />
      </section>
      <McpGuide />
    </div>
  );
}
