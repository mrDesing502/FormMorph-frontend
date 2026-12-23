import { Link, useNavigate } from 'react-router';
import type { SessionScope } from '@/api/endpoints';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { sessions, type Role } from '@/lib/session';
import { HOME_PATH } from '@/routes/destination';

/** JWT sin firma válida, creado en el navegador: el backend lo rechaza. */
function fakeToken(claims: Record<string, unknown>): string {
  const part = (value: unknown) =>
    btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  return `${part({ alg: 'HS256' })}.${part({ ...claims, exp: 4102444800 })}.sin-firma`;
}

const ROLES: Role[] = ['owner', 'editor', 'viewer'];
const LINK_CLASS = 'inline-flex min-h-11 items-center font-semibold underline';

export default function SessionPage() {
  const navigate = useNavigate();

  function enter(scope: SessionScope, claims: Record<string, unknown>) {
    sessions.start(scope, fakeToken({ ...claims, kind: scope }));
    void navigate(HOME_PATH[scope]);
  }

  function expire(scope: SessionScope) {
    const token = sessions.getToken(scope);
    if (!token) return;
    sessions.expire(scope, token);
    void navigate(HOME_PATH[scope]);
  }

  return (
    <main id="contenido" tabIndex={-1} className="mx-auto flex max-w-xl flex-col gap-8 p-4 md:p-8">
      <header className="flex flex-col items-start gap-2">
        <h1 className="text-2xl">Sesión de prueba</h1>
        <p className="text-muted-foreground">
          Solo en desarrollo. Sirve para revisar la navegación; la API rechaza estas sesiones.
        </p>
      </header>
      <section className="flex flex-col items-start gap-3">
        <h2 className="text-lg">Entrar como</h2>
        <div className="flex flex-wrap gap-2">
          {ROLES.map((role) => (
            <Button key={role} onClick={() => enter('org', { sub: `dev-${role}`, orgId: 'dev', role })}>
              {role}
            </Button>
          ))}
          <Button variant="secondary" onClick={() => enter('platform', { sub: 'dev-admin' })}>
            superadmin
          </Button>
        </div>
      </section>
      <section className="flex flex-col items-start gap-3">
        <h2 className="text-lg">Simular vencimiento</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => expire('org')}>
            Vencer organización
          </Button>
          <Button variant="secondary" onClick={() => expire('platform')}>
            Vencer plataforma
          </Button>
        </div>
      </section>
      <Link to="/dev/componentes" className={LINK_CLASS}>
        Galería de componentes
      </Link>
      <ThemeToggle />
    </main>
  );
}
