import { Ban, CircleCheck, Clock, Link2Off, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ApiError } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button-variants';
import { sessions } from '@/lib/session';

type State = {
  icon: LucideIcon;
  title: string;
  description: string;
  login?: boolean;
  /** Cierra la sesión abierta: puede ser de otra organización y `/login` llevaría a ella. */
  freshLogin?: boolean;
};

/** Errores tras los que el enlace no sirve, al ver o al aceptar la invitación. */
const FINAL: Readonly<Record<string, State>> = {
  INVITE_EXPIRED: {
    icon: Clock,
    title: 'Tu invitación venció',
    description: 'Pide una nueva a quien te invitó.',
  },
  INVITE_INVALID: {
    icon: Link2Off,
    title: 'Esta invitación no es válida',
    description: 'El enlace no existe o ya se usó. Si ya la aceptaste, entra con tu cuenta.',
    login: true,
  },
  ORG_SUSPENDED: {
    icon: Ban,
    title: 'La organización está suspendida',
    description: 'Por ahora nadie puede unirse. Habla con quien te invitó.',
  },
  ORG_NOT_ACTIVE: {
    icon: Clock,
    title: 'La organización todavía no está activa',
    description: 'Vuelve a abrir este enlace más tarde o habla con quien te invitó.',
  },
};

export function finalState(error: unknown): State | undefined {
  return error instanceof ApiError && Object.hasOwn(FINAL, error.code)
    ? FINAL[error.code]
    : undefined;
}

export function acceptedState(orgName: string): State {
  return {
    icon: CircleCheck,
    title: `Ya eres parte de ${orgName}`,
    description: 'Entra con tu correo y contraseña.',
    login: true,
    freshLogin: true,
  };
}

/** Pantalla completa sin formulario. Toma el foco para que se anuncie el cambio. */
export function InviteEnd({ icon, title, description, login, freshLogin }: State) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), [title]);

  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      <EmptyState
        titleAs="h1"
        icon={icon}
        title={title}
        description={description}
        action={
          login && (
            <Link
              to="/login"
              onClick={() => freshLogin && sessions.clear('org')}
              className={buttonVariants()}
            >
              Entrar
            </Link>
          )
        }
      />
    </div>
  );
}
