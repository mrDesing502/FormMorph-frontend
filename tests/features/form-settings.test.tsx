import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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
import { formKeys, type FormDetail } from "@/features/forms/api";
import { API } from "../api/helpers";
import "../components/dom-polyfills";
import { renderAt, resetSessions, server, signIn } from "../routes/app.helpers";
import { makeForm } from "./forms.fixtures";

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const [firstField] = makeForm().draft.fields;
if (!firstField) throw new Error("fixture sin campos");
const plain = makeForm({
  draft: { fields: [firstField], settings: {} },
});
const url = `${API}/forms/${plain.id}`;
const apiError = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: "server text" } }, { status });

/** API en memoria que anota lo que recibe. */
function api(initial: FormDetail = plain) {
  const state = {
    form: initial,
    patches: [] as unknown[],
    drafts: [] as unknown[],
  };
  server.use(
    http.get(url, () => HttpResponse.json(state.form)),
    http.patch(url, async ({ request }) => {
      const body = (await request.json()) as Partial<FormDetail>;
      state.patches.push(body);
      state.form = { ...state.form, ...body };
      return HttpResponse.json(state.form);
    }),
    http.put(`${url}/draft`, async ({ request }) => {
      const body = (await request.json()) as FormDetail["draft"];
      state.drafts.push(body);
      state.form = { ...state.form, draft: body };
      return HttpResponse.json(state.form);
    }),
  );
  return state;
}

async function open(initial?: FormDetail) {
  const state = api(initial);
  signIn("editor");
  const view = renderAt(`/app/formularios/${plain.id}/ajustes`);
  const title = await screen.findByLabelText("Título");
  return { state, title, user: userEvent.setup(), ...view };
}

const save = () => screen.getByRole("button", { name: "Guardar cambios" });
const consent = () =>
  screen.getByLabelText("Texto de consentimiento (opcional)");

describe("ajustes del formulario", () => {
  it("envía solo lo que cambió, con la fecha en hora de Guatemala", async () => {
    const { state, user } = await open();
    await user.click(screen.getByLabelText("Cerrar en una fecha"));
    fireEvent.change(screen.getByLabelText("Fecha y hora de cierre"), {
      target: { value: "2030-01-15T08:00" },
    });
    await user.click(
      screen.getByLabelText("Limitar la cantidad de respuestas"),
    );
    await user.type(screen.getByLabelText("Máximo de respuestas"), "50");
    await user.click(save());
    await screen.findByText(/Cambios guardados/);
    expect(state.patches).toEqual([
      { closesAt: "2030-01-15T14:00:00.000Z", maxResponses: 50 },
    ]);
    expect(state.drafts).toEqual([]);
  });

  it("quita el cierre y el cupo con null, y avisa de una fecha pasada", async () => {
    const { state, user } = await open({
      ...plain,
      closesAt: "2020-01-01T12:00:00.000Z",
      maxResponses: 5,
    });
    expect(screen.getByText(/Esa fecha ya pasó/)).toBeInTheDocument();
    await user.click(screen.getByLabelText("Cerrar en una fecha"));
    await user.click(
      screen.getByLabelText("Limitar la cantidad de respuestas"),
    );
    await user.click(save());
    await screen.findByText(/Cambios guardados/);
    expect(state.patches).toEqual([{ closesAt: null, maxResponses: null }]);
  });

  it("valida el título y el cupo sin llamar al servidor", async () => {
    const { state, title, user } = await open();
    await user.clear(title);
    await user.click(save());
    expect(
      (await screen.findAllByText("Escribe un título.")).length,
    ).toBeGreaterThan(0);
    expect(state.patches).toEqual([]);
  });

  it("el consentimiento se guarda sobre las preguntas más recientes", async () => {
    const { state, user } = await open();
    await user.type(consent(), "Acepto.");
    // Otra persona cambió las preguntas en el editor.
    const fields = [{ ...firstField, label: "Nombre completo" }];
    state.form = { ...state.form, draft: { fields, settings: {} } };
    await user.click(save());
    await screen.findByText(/se aplica cuando publiques de nuevo\./);
    expect(state.drafts).toEqual([
      { fields, settings: { consentText: "Acepto." } },
    ]);
    expect(state.patches).toEqual([]);
  });

  it("vacío quita la clave del consentimiento", async () => {
    const { state, user } = await open({
      ...plain,
      draft: { ...plain.draft, settings: { consentText: "Viejo" } },
    });
    await user.clear(consent());
    await user.click(save());
    await screen.findByText(/Cambios guardados/);
    expect(state.drafts).toEqual([
      { fields: plain.draft.fields, settings: {} },
    ]);
  });

  it("si falla un guardado dice qué quedó y conserva lo escrito", async () => {
    const { title, user } = await open();
    server.use(http.put(`${url}/draft`, () => apiError(500, "INTERNAL_ERROR")));
    await user.clear(title);
    await user.type(title, "Nuevo");
    await user.type(consent(), "Acepto.");
    await user.click(save());
    expect(
      await screen.findByText(
        "Se guardó: título. No se guardó: texto de consentimiento.",
      ),
    ).toBeInTheDocument();
    expect(consent()).toHaveValue("Acepto.");
    expect(title).toHaveValue("Nuevo");
  });

  it("explica ANONYMOUS_SENSITIVE_FIELD y VERSION_CONFLICT", async () => {
    const { user } = await open();
    server.use(
      http.patch(url, () => apiError(400, "ANONYMOUS_SENSITIVE_FIELD")),
    );
    await user.click(screen.getByLabelText("Respuestas anónimas"));
    await user.click(save());
    expect(
      (await screen.findAllByText(/versión publicada tiene datos/)).length,
    ).toBeGreaterThan(0);
    server.use(http.patch(url, () => apiError(409, "VERSION_CONFLICT")));
    await user.click(save());
    expect(
      await screen.findByText(/Alguien publicó cambios/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Respuestas anónimas")).toBeChecked();
  });

  it("una recarga no pisa lo que se escribe", async () => {
    const { state, title, user, queryClient } = await open();
    await user.clear(title);
    await user.type(title, "Mío");
    state.form = { ...state.form, title: "Ajeno", maxResponses: 9 };
    await queryClient.invalidateQueries({
      queryKey: formKeys.detail(plain.id),
    });
    expect(await screen.findByLabelText("Máximo de respuestas")).toHaveValue(
      "9",
    );
    expect(title).toHaveValue("Mío");
  });

  it("pide confirmar antes de salir con cambios sin guardar", async () => {
    const { title, user, router } = await open();
    await user.type(title, " 2");
    void router.navigate("/app/formularios");
    const dialog = await screen.findByRole("dialog", {
      name: "Tienes cambios sin guardar",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Seguir editando" }),
    );
    expect(router.state.location.pathname).toContain("/ajustes");
    expect(title).toHaveValue(`${plain.title} 2`);
  });

  it("archiva tras confirmar y queda en solo lectura", async () => {
    const { state, title, user } = await open();
    server.use(
      http.post(`${url}/archive`, () => {
        state.form = { ...state.form, status: "archived" };
        return HttpResponse.json(state.form);
      }),
    );
    await user.click(screen.getByRole("button", { name: "Archivar" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("no lo podrás editar ni reactivar");
    await user.click(
      within(dialog).getByRole("button", { name: "Archivar formulario" }),
    );
    expect(await screen.findByText("Formulario archivado")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText("Formulario archivado").closest("[tabindex]"),
      ).toHaveFocus(),
    );
    await waitFor(() => expect(title).toBeDisabled());
    expect(
      screen.queryByRole("button", { name: "Guardar cambios" }),
    ).not.toBeInTheDocument();
  });
});
