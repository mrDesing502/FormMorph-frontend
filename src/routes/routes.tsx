import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import type { Capability } from '@/lib/permissions';
import { NotFound } from '@/routes/not-found';
import { RequireCapability } from '@/routes/require-capability';
import { RootLayout } from '@/routes/root-layout';
import { RouteError } from '@/routes/route-error';

const Loading = () => (
  <p role="status" className="p-4">
    Cargando…
  </p>
);

/** Pantalla que se descarga al entrar, con la misma guarda que las demás. */
function lazyPage(
  path: string,
  title: string,
  load: () => Promise<{ Component: ComponentType }>,
  capability: Capability,
): RouteObject {
  return {
    path,
    handle: { title },
    lazy: async () => {
      const { Component } = await load();
      return {
        Component: () => (
          <RequireCapability capability={capability}>
            <Component />
          </RequireCapability>
        ),
      };
    },
  };
}

/** Un fallo en una pantalla no tumba la estructura que la rodea. */
const guarded = (children: RouteObject[]): RouteObject[] => [
  { ErrorBoundary: RouteError, children },
];

// Solo en desarrollo: en el build la condición es falsa y nada de esto se empaqueta.
function devRoutes(): RouteObject[] {
  if (!import.meta.env.DEV) return [];
  const Gallery = lazy(() => import('@/routes/dev/gallery'));
  const SessionPage = lazy(() => import('@/routes/dev/session-page'));
  return [
    {
      path: '/dev/componentes',
      handle: { title: 'Componentes' },
      element: (
        <Suspense fallback={<Loading />}>
          <Gallery />
        </Suspense>
      ),
    },
    {
      path: '/dev/sesion',
      handle: { title: 'Sesión de prueba' },
      element: (
        <Suspense fallback={<Loading />}>
          <SessionPage />
        </Suspense>
      ),
    },
  ];
}

/** Cada área se descarga aparte. El formulario público tiene su propia entrada en `main.tsx`. */
export const routes: RouteObject[] = [
  {
    Component: RootLayout,
    ErrorBoundary: RouteError,
    HydrateFallback: Loading,
    children: [
      {
        lazy: () => import('@/routes/public/layout'),
        children: guarded([
          {
            path: '/',
            handle: { title: 'FormMorph' },
            lazy: () => import('@/features/landing/landing-page'),
          },
          {
            path: '/solicitar',
            handle: { title: 'Solicitar acceso' },
            lazy: () => import('@/features/auth/org-request-page'),
          },
          {
            path: '/login',
            handle: { title: 'Entrar' },
            lazy: () => import('@/features/auth/org-login-page'),
          },
          {
            path: '/invites/:token',
            handle: { title: 'Invitación' },
            lazy: () => import('@/features/auth/invite-page'),
          },
          {
            path: '/plataforma/login',
            handle: { title: 'Entrar a la plataforma' },
            lazy: () => import('@/features/auth/platform-login-page'),
          },
          { path: '*', handle: { title: 'Página no encontrada' }, element: <NotFound /> },
        ]),
      },
      {
        path: '/app',
        lazy: () => import('@/routes/org/layout'),
        children: guarded([
          {
            index: true,
            handle: { title: 'Inicio' },
            lazy: () => import('@/features/home/home-page'),
          },
          lazyPage(
            'formularios',
            'Formularios',
            () => import('@/features/forms/list-page'),
            'forms.read',
          ),
          {
            path: 'formularios/:id',
            lazy: () => import('@/routes/org/form-layout'),
            children: [
              // Todos los roles pueden ver las versiones.
              { index: true, element: <Navigate to="versiones" replace /> },
              lazyPage(
                'editar',
                'Editar formulario',
                () => import('@/features/forms/editor/editor-page'),
                'forms.write',
              ),
              lazyPage(
                'versiones',
                'Versiones',
                () => import('@/features/forms/versions/versions-page'),
                'forms.read',
              ),
              lazyPage(
                'analisis',
                'Análisis',
                () => import('@/features/analytics/analysis-page'),
                'analytics.read',
              ),
              lazyPage(
                'respuestas',
                'Respuestas',
                () => import('@/features/responses/list-page'),
                'responses.read',
              ),
              lazyPage(
                'compartir',
                'Compartir',
                () => import('@/features/forms/share/share-page'),
                'forms.read',
              ),
              lazyPage(
                'ajustes',
                'Ajustes del formulario',
                () => import('@/features/forms/settings/settings-page'),
                'forms.write',
              ),
            ],
          },
          lazyPage(
            'respuestas/:id',
            'Respuesta',
            () => import('@/features/responses/detail-page'),
            'responses.read',
          ),
          lazyPage(
            'plantillas',
            'Plantillas',
            () => import('@/features/templates/templates-page'),
            'templates.read',
          ),
          lazyPage(
            'segmentos',
            'Segmentos',
            () => import('@/features/segments/segments-page'),
            'segments.read',
          ),
          lazyPage(
            'miembros',
            'Miembros',
            () => import('@/features/org/members/members-page'),
            'members.read',
          ),
          lazyPage(
            'api-keys',
            'API keys',
            () => import('@/features/org/api-keys/api-keys-page'),
            'apikeys.manage',
          ),
          lazyPage(
            'ajustes',
            'Ajustes',
            () => import('@/features/org/settings/settings-page'),
            'org.read',
          ),
        ]),
      },
      {
        path: '/plataforma',
        lazy: () => import('@/routes/platform/layout'),
        children: guarded([
          {
            index: true,
            handle: { title: 'Panel' },
            lazy: () => import('@/features/platform/overview/overview-page'),
          },
          {
            path: 'organizaciones',
            handle: { title: 'Organizaciones' },
            lazy: () => import('@/features/platform/orgs/orgs-page'),
          },
          {
            path: 'plantillas',
            handle: { title: 'Plantillas' },
            lazy: () => import('@/features/platform/templates/templates-page'),
          },
          {
            path: 'plantillas/nueva',
            handle: { title: 'Nueva plantilla' },
            lazy: () => import('@/features/platform/templates/new-template-page'),
          },
          {
            path: 'plantillas/:id',
            handle: { title: 'Editar plantilla' },
            lazy: () => import('@/features/platform/templates/edit-template-page'),
          },
          {
            path: 'api-keys',
            handle: { title: 'API keys' },
            lazy: () => import('@/features/platform/api-keys/api-keys-page'),
          },
        ]),
      },
      ...devRoutes(),
    ],
  },
];
