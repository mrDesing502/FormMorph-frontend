import { CopyField } from '@/components/copy-field';
import { Alert } from '@/components/ui/alert';
import { env } from '@/config/env';
import { CodeField } from './code-field';
import { ToolsTable } from './tools-table';

/** Marcador: la guía nunca lleva una clave real. */
const PLACEHOLDER = 'TU_API_KEY';

/** `/mcp` cuelga del origen de la API, fuera de `/v1`. */
const mcpUrl = new URL('/mcp', env.VITE_API_URL).href;

const command = [
  `claude mcp add --transport http formmorph ${mcpUrl} \\`,
  `  --header "Authorization: Bearer ${PLACEHOLDER}"`,
].join('\n');

const config = JSON.stringify(
  {
    mcpServers: {
      formmorph: {
        type: 'http',
        url: mcpUrl,
        headers: { Authorization: `Bearer ${PLACEHOLDER}` },
      },
    },
  },
  null,
  2,
);

export function McpGuide() {
  return (
    <section aria-labelledby="guia-mcp" className="flex min-w-0 flex-col gap-4">
      <h2 id="guia-mcp" className="text-xl">
        Conecta un asistente
      </h2>
      <p>
        Con MCP, un asistente de inteligencia artificial puede trabajar con tus formularios. Las
        claves solo sirven para esta conexión.
      </p>
      <ol className="list-decimal pl-5">
        <li>Crea una clave y cópiala.</li>
        <li>Copia una de las dos configuraciones de abajo.</li>
        <li>
          Cambia <code>{PLACEHOLDER}</code> por tu clave, solo en tu equipo.
        </li>
      </ol>
      <Alert tone="warning">
        No pegues tu clave en repositorios, chats ni capturas. El comando de terminal la deja en su
        historial: no lo uses en un equipo compartido. Si se filtra, revócala.
      </Alert>
      <CopyField
        label="Dirección del servidor MCP"
        value={mcpUrl}
        actionLabel="Copiar dirección"
        doneMessage="Dirección copiada."
      />
      <CodeField
        label="Claude Code (en la terminal)"
        code={command}
        actionLabel="Copiar comando"
        doneMessage="Comando copiado."
      />
      <CodeField
        label="Otros programas (archivo JSON)"
        code={config}
        actionLabel="Copiar JSON"
        doneMessage="Configuración copiada."
      />
      <ToolsTable />
    </section>
  );
}
