import { useInfiniteQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CreateKeyDialog } from "@/components/api-keys/create-key-dialog";
import { KeyList } from "@/components/api-keys/key-list";
import { Alert } from "@/components/ui/alert";
import {
  describeCreateError,
  platformApiKeysOptions,
  usePlatformApiKeyActions,
} from "./data";
import { PLATFORM_SCOPE_LABELS, PLATFORM_SCOPES } from "./scopes";

export function Component() {
  const query = useInfiniteQuery(platformApiKeysOptions);
  const keys = query.data?.pages.flatMap((page) => page.items);
  const { create, revoke } = usePlatformApiKeyActions();

  async function revokeAndTell(id: string) {
    await revoke(id);
    toast.success("Clave revocada.");
  }

  return (
    <section
      aria-label="Claves de la plataforma"
      className="flex w-full max-w-3xl min-w-0 flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">API keys</h1>
        <CreateKeyDialog
          sessionScope="platform"
          scopes={PLATFORM_SCOPES}
          notice={
            <Alert tone="warning">
              Es un permiso muy amplio: quien tenga la clave puede aprobar y
              suspender organizaciones sin iniciar sesión, y recibir los enlaces
              de activación. No vence: sirve hasta que la revoques.
            </Alert>
          }
          onCreate={create}
          describeError={describeCreateError}
        />
      </div>
      <p className="text-muted-foreground">
        Una clave deja que un programa o asistente administre FormMorph por MCP.
      </p>
      <KeyList
        keys={keys}
        query={query}
        scopeLabels={PLATFORM_SCOPE_LABELS}
        emptyDescription="Crea la primera con «Crear clave» para conectar un asistente."
        onRevoke={revokeAndTell}
      />
    </section>
  );
}
