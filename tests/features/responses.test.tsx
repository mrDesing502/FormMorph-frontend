import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { sessions } from "@/lib/session";
import { API, fakeJwt } from "../api/helpers";
import { installDomPolyfills } from "../components/dom-polyfills";
import { renderAt, resetSessions, server, signIn } from "../routes/app.helpers";
import { makeForm, makeVersion } from "./forms.fixtures";

beforeAll(() => {
  installDomPolyfills();
  server.listen({ onUnhandledFrame: "error" });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const SECRET = "secreto@ejemplo.gt";
const form = makeForm({ status: "published", currentVersion: 2 });
const listPath = `/app/formularios/${form.id}/respuestas`;
type Role = "owner" | "editor" | "viewer";

const makeResponse = (overrides: Record<string, unknown> = {}) => ({
  id: "r1",
  formId: form.id,
  version: 1,
  answers: { nombre: "Ana", resuelto: true },
  consent: {
    given: true,
    text: "Acepto el uso de mis datos.",
    version: 1,
    marketing: false,
    timestamp: "2026-01-15T16:00:00.000Z",
  },
  possibleDuplicate: false,
  submittedAt: "2026-01-15T16:00:00.000Z",
  ...overrides,
});

const failure = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: "x" } }, { status });
const page = (items: unknown[], nextCursor: string | null = null) =>
  HttpResponse.json({ items, nextCursor });

const versionTwo = makeVersion({ version: 2 });
versionTwo.fields = versionTwo.fields.map((field) =>
  field.fieldKey === "nombre" ? { ...field, label: "Nombre completo" } : field,
);

function base() {
  server.use(
    http.get(`${API}/forms/${form.id}`, () => HttpResponse.json(form)),
    http.get(`${API}/forms/${form.id}/versions`, () => page([])),
    http.get(`${API}/forms/${form.id}/versions/:v`, ({ params }) =>
      HttpResponse.json(params["v"] === "2" ? versionTwo : makeVersion()),
    ),
  );
}

function open(path: string, role: Role = "editor") {
  signIn(role);
  return { user: userEvent.setup(), ...renderAt(path) };
}

const list = (items: unknown[]) =>
  http.get(`${API}/forms/${form.id}/responses`, () => page(items));

describe("lista de respuestas", () => {
  it("usa las etiquetas de la versión de cada respuesta y marca el duplicado", async () => {
    base();
    server.use(
      list([
        makeResponse(),
        makeResponse({
          id: "r2",
          version: 2,
          possibleDuplicate: true,
          answers: { nombre: "Eva" },
        }),
      ]),
    );
    open(listPath);
    expect(await screen.findByText("Nombre completo")).toBeInTheDocument();
    expect(screen.getByText("Nombre")).toBeInTheDocument();
    expect(screen.getAllByText("Posible duplicado")).toHaveLength(1);
    expect(screen.getByText("Sí")).toBeInTheDocument();
  });

  it("si la versión falla, la fila sigue siendo útil", async () => {
    base();
    server.use(
      list([makeResponse()]),
      http.get(`${API}/forms/${form.id}/versions/:v`, () =>
        failure(400, "BAD_REQUEST"),
      ),
    );
    open(listPath);
    expect(
      await screen.findByText(/No pudimos cargar las preguntas/),
    ).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });

  it("manda los filtros de la URL a la API y distingue el vacío filtrado", async () => {
    base();
    const queries: URLSearchParams[] = [];
    server.use(
      http.get(`${API}/forms/${form.id}/responses`, ({ request }) => {
        queries.push(new URL(request.url).searchParams);
        return page([]);
      }),
    );
    const { user } = open(
      `${listPath}?version=2&desde=2026-01-01&hasta=2026-01-31`,
    );
    expect(
      await screen.findByText("Nada con estos filtros"),
    ).toBeInTheDocument();
    expect(queries[0]?.get("version")).toBe("2");
    expect(queries[0]?.get("from")).toBe("2026-01-01T06:00:00.000Z");
    expect(queries[0]?.get("to")).toBe("2026-02-01T05:59:59.999Z");
    await user.click(
      screen.getByRole("button", { name: "Ver todas las respuestas" }),
    );
    expect(
      await screen.findByText("Todavía no hay respuestas"),
    ).toBeInTheDocument();
    expect(queries.at(-1)?.has("version")).toBe(false);
  });

  it("conserva lo cargado si falla cargar más", async () => {
    base();
    server.use(
      http.get(`${API}/forms/${form.id}/responses`, ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? failure(400, "BAD_REQUEST")
          : page([makeResponse()], "c1"),
      ),
    );
    const { user } = open(listPath);
    await user.click(await screen.findByRole("button", { name: "Cargar más" }));
    expect(
      await screen.findByText(/No pudimos cargar más/),
    ).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });

  it("explica que no está publicado y el formulario que no existe", async () => {
    base();
    server.use(
      http.get(`${API}/forms/${form.id}`, () => HttpResponse.json(makeForm())),
      list([]),
    );
    const first = open(listPath);
    expect(
      await screen.findByText("Todavía no está publicado"),
    ).toBeInTheDocument();
    first.unmount();
    server.use(
      http.get(`${API}/forms/${form.id}/responses`, () =>
        failure(404, "NOT_FOUND"),
      ),
    );
    open(listPath);
    expect(
      await screen.findByText("No encontramos este formulario"),
    ).toBeInTheDocument();
  });

  it("el detalle vuelve a la lista con sus filtros", async () => {
    base();
    server.use(
      list([makeResponse()]),
      http.get(`${API}/responses/r1`, () => HttpResponse.json(makeResponse())),
    );
    const { user } = open(`${listPath}?version=1`);
    await user.click(await screen.findByRole("link", { name: /2026/ }));
    expect(
      await screen.findByRole("link", { name: "Volver a las respuestas" }),
    ).toHaveAttribute("href", `${listPath}?version=1`);
  });
});

function detail(
  role: Role = "editor",
  reveal?: () => Response | Promise<Response>,
) {
  base();
  const calls: string[] = [];
  server.use(
    http.get(`${API}/responses/r1`, ({ request }) => {
      if (!new URL(request.url).searchParams.has("reveal")) {
        return HttpResponse.json(makeResponse());
      }
      calls.push(request.url);
      return (
        reveal?.() ??
        HttpResponse.json({ ...makeResponse(), sensitive: { correo: SECRET } })
      );
    }),
  );
  return { calls, ...open("/app/respuestas/r1", role) };
}

const revealButton = () =>
  screen.findByRole("button", { name: "Revelar datos protegidos" });

async function revealData(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await revealButton());
  const dialog = within(screen.getByRole("alertdialog"));
  expect(
    dialog.getByText(/Quedará registrado quién los vio y cuándo/),
  ).toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Revelar datos" }));
}

const dump = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) =>
    storage.getItem(storage.key(i) ?? ""),
  ).join();

describe("rango de fechas invertido", () => {
  it("no consulta y pide corregir las fechas", async () => {
    base();
    let calls = 0;
    server.use(
      http.get(`${API}/forms/${form.id}/responses`, () => {
        calls += 1;
        return page([makeResponse()]);
      }),
    );
    const { queryClient } = open(`${listPath}?desde=2026-02-01&hasta=2026-01-01`);
    expect(await screen.findByText("Corrige las fechas")).toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(calls).toBe(0);
    expect(screen.queryByText("Ana")).not.toBeInTheDocument();
  });
});

describe("detalle de una respuesta", () => {
  it("muestra preguntas, sin responder, datos protegidos y consentimiento", async () => {
    detail();
    expect(await screen.findByText("Comentario")).toBeInTheDocument();
    expect(screen.getAllByText("Dato protegido")).toHaveLength(2);
    expect(screen.getAllByText("Sin responder").length).toBeGreaterThan(0);
    expect(screen.getByText("Acepto el uso de mis datos.")).toBeInTheDocument();
    expect(screen.getByText("no aceptado")).toBeInTheDocument();
  });

  it("un viewer no puede revelar", async () => {
    detail("viewer");
    expect(await screen.findByText("Comentario")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Revelar/ }),
    ).not.toBeInTheDocument();
  });

  it("revela sin dejar el dato en caché ni almacenamiento, y desaparece al salir", async () => {
    const { user, queryClient, router, calls } = detail();
    await revealData(user);
    expect(await screen.findByText(SECRET)).toBeInTheDocument();
    expect(
      screen.getByText("Se mostraron los datos protegidos."),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0] ?? "").searchParams.get("reveal")).toBe("true");

    const cached = JSON.stringify([
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => [query.queryKey, query.state.data]),
      queryClient
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state),
    ]);
    expect(cached).not.toContain(SECRET);
    expect(cached).not.toContain('sensitive":{');
    expect(dump(sessionStorage) + dump(localStorage)).not.toContain(SECRET);
    expect(router.state.location.search).toBe("");

    await act(() => router.navigate("/app/plantillas"));
    server.use(http.get(`${API}/templates`, () => page([])));
    await act(() => router.navigate("/app/respuestas/r1"));
    expect(await revealButton()).toBeInTheDocument();
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument();
    expect(calls).toHaveLength(1);
  });

  it("se oculta con el botón y al cambiar la sesión", async () => {
    const { user } = detail();
    await revealData(user);
    await user.click(
      await screen.findByRole("button", { name: "Ocultar datos protegidos" }),
    );
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument();
    expect(await revealButton()).toHaveFocus();

    await revealData(user);
    expect(await screen.findByText(SECRET)).toBeInTheDocument();
    act(() => sessions.expire("org", sessions.getToken("org") ?? ""));
    await waitFor(() =>
      expect(screen.queryByText(SECRET)).not.toBeInTheDocument(),
    );
  });

  it("se oculta cuando vence el token, sin hacer otra petición", async () => {
    const { user } = detail();
    // El mismo usuario, con un token al que le quedan pocos segundos.
    const exp = Math.floor(Date.now() / 1000) + 3;
    act(() => {
      sessions.start(
        "org",
        fakeJwt({ sub: "u1", kind: "org", orgId: "o1", role: "editor", exp }),
      );
    });
    await revealData(user);
    expect(await screen.findByText(SECRET)).toBeInTheDocument();
    await waitFor(
      () => expect(screen.queryByText(SECRET)).not.toBeInTheDocument(),
      { timeout: 4000 },
    );
  }, 10_000);

  it("maneja el 403 sin reintentar", async () => {
    const { user, calls } = detail("editor", () => failure(403, "FORBIDDEN"));
    await revealData(user);
    expect(
      await screen.findByText(/No tienes permiso para hacer esto/),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(1);
  });

  it("dice que no existe", async () => {
    server.use(
      http.get(`${API}/responses/zz`, () => failure(404, "NOT_FOUND")),
    );
    open("/app/respuestas/zz");
    expect(
      await screen.findByText("No encontramos esta respuesta"),
    ).toBeInTheDocument();
  });
});
