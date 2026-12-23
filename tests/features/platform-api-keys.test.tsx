import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { sessions } from "@/lib/session";
import { platformToken } from "../api/helpers";
import { installDomPolyfills } from "../components/dom-polyfills";
import { renderAt, resetSessions, server } from "../routes/app.helpers";

const URL_KEYS = "*/v1/platform/api-keys";
const SECRET = `fm_${"P".repeat(43)}`;
const makeKey = (over: object = {}) => ({
  id: "k1",
  name: "Operaciones",
  prefix: "fm_abcdefgh",
  scopes: ["platform:admin"],
  createdBy: "p1",
  createdAt: "2026-01-15T10:00:00.000Z",
  lastUsedAt: null,
  revokedAt: null,
  ...over,
});
const page = (items: unknown[], nextCursor: string | null = null) =>
  HttpResponse.json({ items, nextCursor });
const fail = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: "x" } }, { status });

installDomPolyfills();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

function start() {
  sessions.start("platform", platformToken());
  return { user: userEvent.setup(), ...renderAt("/plataforma/api-keys") };
}

function open(items: unknown[] = []) {
  server.use(http.get(URL_KEYS, () => page(items)));
  return start();
}

async function fillAndSend(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Crear clave" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.type(dialog.getByLabelText("Nombre"), "  Bot ");
  await user.click(
    dialog.getByRole("checkbox", { name: "Administrar la plataforma" }),
  );
  await user.click(dialog.getByRole("button", { name: "Crear clave" }));
}

describe("claves de plataforma", () => {
  it("lista con su permiso y carga más", async () => {
    server.use(
      http.get(URL_KEYS, ({ request }) =>
        new URL(request.url).searchParams.get("cursor")
          ? page([
              makeKey({
                id: "k2",
                name: "Vieja",
                revokedAt: "2026-02-01T10:00:00.000Z",
              }),
            ])
          : page([makeKey()], "c1"),
      ),
    );
    const { user } = start();
    expect(
      await screen.findByRole("heading", { name: "Operaciones" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "Permisos de Operaciones" }),
    ).toHaveTextContent("Administrar la plataforma");
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    expect(
      await screen.findByRole("heading", { name: "Vieja" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Revocada")).toBeInTheDocument();
  });

  it("vacío", async () => {
    open();
    expect(
      await screen.findByText("Todavía no hay claves"),
    ).toBeInTheDocument();
  });

  it("error con reintento", async () => {
    server.use(http.get(URL_KEYS, () => fail(403, "FORBIDDEN")));
    const { user } = start();
    expect(
      await screen.findByText("No pudimos cargar las claves"),
    ).toBeInTheDocument();
    server.use(http.get(URL_KEYS, () => page([makeKey()])));
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(
      await screen.findByRole("heading", { name: "Operaciones" }),
    ).toBeInTheDocument();
  });

  it("crea, avisa del alcance y muestra la clave una sola vez sin cachearla", async () => {
    let body: unknown;
    server.use(
      http.post(URL_KEYS, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          { id: "k2", key: SECRET, name: "Bot" },
          { status: 201 },
        );
      }),
    );
    const { user, queryClient } = open();
    await user.click(
      await screen.findByRole("button", { name: "Crear clave" }),
    );
    expect(
      await screen.findByText(/Es un permiso muy amplio/),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await fillAndSend(user);
    expect(await screen.findByDisplayValue(SECRET)).toBeInTheDocument();
    expect(body).toEqual({ name: "Bot", scopes: ["platform:admin"] });

    const cached = () =>
      JSON.stringify([
        queryClient
          .getQueryCache()
          .getAll()
          .map((query) => query.state.data),
        queryClient
          .getMutationCache()
          .getAll()
          .map((mutation) => mutation.state),
        { ...localStorage },
        { ...sessionStorage },
      ]);
    expect(cached()).not.toContain(SECRET);

    await user.click(screen.getByRole("button", { name: "Ya la guardé" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(cached()).not.toContain(SECRET);
  });

  it("si no se sabe el resultado avisa y refresca la lista", async () => {
    let lists = 0;
    server.use(
      http.get(URL_KEYS, () =>
        page(lists++ === 0 ? [] : [makeKey({ name: "Bot" })]),
      ),
      http.post(URL_KEYS, () => HttpResponse.error()),
    );
    const { user } = start();
    await fillAndSend(user);
    expect(
      await screen.findByText(/No supimos si la clave «Bot» se creó/),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(
      await screen.findByRole("heading", { name: "Bot" }),
    ).toBeInTheDocument();
  });

  it("revoca tras confirmar", async () => {
    let revoked = false;
    server.use(
      http.get(URL_KEYS, () =>
        page([
          makeKey(revoked ? { revokedAt: "2026-02-01T10:00:00.000Z" } : {}),
        ]),
      ),
      http.delete(`${URL_KEYS}/k1`, () => {
        revoked = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = start();
    await user.click(
      await screen.findByRole("button", {
        name: "Revocar la clave Operaciones",
      }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Revocar clave" }),
    );
    expect(await screen.findByText("Revocada")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Revocar la clave/ }),
    ).not.toBeInTheDocument();
  });
});
