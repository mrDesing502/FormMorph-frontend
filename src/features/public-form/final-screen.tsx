import {
  CirclePause,
  CloudAlert,
  Lock,
  RotateCw,
  SearchX,
  UsersRound,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { ApiError, errorMessage, NetworkError } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { SentCheck } from './sent-check';

type Content = { icon?: LucideIcon; title: string; text: string; page?: string };

const CONTENT = {
  sent: { title: '¡Gracias!', text: 'Recibimos tu respuesta.', page: 'Respuesta enviada' },
  notFound: {
    icon: SearchX,
    title: 'No encontramos este formulario',
    text: 'Revisa que el link esté completo.',
  },
  closed: { icon: Lock, title: 'Este formulario ya cerró', text: 'Ya no recibe respuestas.' },
  full: {
    icon: UsersRound,
    title: 'Se llenó el cupo',
    text: 'Este formulario llegó a su máximo de respuestas.',
  },
  unavailable: {
    icon: CirclePause,
    title: 'Formulario no disponible',
    text: 'Este formulario no está disponible por ahora.',
  },
  offline: {
    icon: WifiOff,
    title: 'Sin conexión',
    text: 'No pudimos conectar. Revisa tu internet e intenta de nuevo.',
  },
  failed: { icon: CloudAlert, title: 'No pudimos abrir el formulario', text: '' },
} satisfies Record<string, Content>;

export type FinalKind = 'notFound' | 'closed' | 'full' | 'unavailable';

const BY_CODE: Record<string, FinalKind> = {
  NOT_FOUND: 'notFound',
  FORM_CLOSED: 'closed',
  LIMIT_REACHED: 'full',
  ORG_SUSPENDED: 'unavailable',
};

/** Errores que no se arreglan reintentando. */
export function finalKind(error: unknown): FinalKind | null {
  if (!(error instanceof ApiError) || !Object.hasOwn(BY_CODE, error.code)) return null;
  return BY_CODE[error.code] ?? null;
}

export function loadKind(error: unknown) {
  return finalKind(error) ?? (error instanceof NetworkError ? 'offline' : 'failed');
}

export function FinalScreen({
  kind,
  notSent = false,
  error,
  retrying,
  onRetry,
}: {
  kind: keyof typeof CONTENT;
  notSent?: boolean;
  error?: unknown;
  retrying?: boolean;
  onRetry?: () => void;
}) {
  const content: Content = CONTENT[kind];
  const { icon: Icon, title } = content;
  const textId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const page = content.page ?? title;
  const retry = kind === 'offline' || kind === 'failed' ? onRetry : undefined;

  // El foco en el título hace que el lector de pantalla anuncie el estado.
  useEffect(() => {
    document.title = `${page} · FormMorph`;
    heading.current?.focus();
  }, [page]);

  return (
    <div className="flex flex-1 animate-fade-in flex-col items-center justify-center gap-4 py-12 text-center">
      {Icon ? (
        <Icon aria-hidden="true" className="size-12 text-primary" />
      ) : (
        <SentCheck />
      )}
      <h1
        ref={heading}
        tabIndex={-1}
        aria-describedby={textId}
        className="text-2xl outline-none md:text-3xl"
      >
        {title}
      </h1>
      <div id={textId} className="flex max-w-prose flex-col gap-1 text-muted-foreground">
        <p>{content.text || errorMessage(error)}</p>
        {notSent && <p>Tu respuesta no se envió.</p>}
      </div>
      {retry && (
        <Button variant="secondary" loading={retrying} onClick={retry}>
          <RotateCw aria-hidden="true" className="size-4" />
          Reintentar
        </Button>
      )}
    </div>
  );
}
