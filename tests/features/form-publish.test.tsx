import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { MemoryRouter } from "react-router";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createQueryClient } from "@/api/query-client";
import { PublishButton } from "@/features/forms/publish/publish-button";
import { API } from "../api/helpers";
import "../components/dom-polyfills";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

let calls = 0;
function respond(response: () => Response) {
  calls = 0;
  server.use(
    http.post(`${API}/forms/f1/publish`, async () => {
      calls += 1;
      await delay(20);
      return response();
    }),
  );
}
const ok = () => HttpResponse.json({ version: 3 }, { status: 201 });
const fail = (status: number, code: string) => () =>
  HttpResponse.json({ error: { code, message: "x" } }, { status });

async function open(beforePublish = vi.fn(() => Promise.resolve(true))) {
  const onPublished = vi.fn();
  const onError = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <PublishButton
          formId="f1"
          currentVersion={2}
          beforePublish={beforePublish}
          onPublished={onPublished}
          onError={onError}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Publicar" }));
  const dialog = within(screen.getByRole("dialog"));
  return { user, dialog, beforePublish, onPublished, onError };
}

describe("publicar", () => {
  it("confirma, guarda lo pendiente, publica una sola vez y enlaza a compartir", async () => {
    respond(ok);
    const { user, dialog, beforePublish, onPublished } = await open();
    expect(dialog.getByRole("heading")).toHaveTextContent("versión 3");
    expect(calls).toBe(0);
    await user.dblClick(dialog.getByRole("button", { name: "Publicar ahora" }));
    const link = await screen.findByRole("link", {
      name: "Compartir formulario",
    });
    expect(link).toHaveAttribute("href", "/app/formularios/f1/compartir");
    expect(calls).toBe(1);
    expect(beforePublish).toHaveBeenCalledTimes(1);
    expect(onPublished).toHaveBeenCalledWith(3);
  });

  it("no publica si no se pudo guardar", async () => {
    respond(ok);
    const { user, dialog } = await open(vi.fn(() => Promise.resolve(false)));
    await user.click(dialog.getByRole("button", { name: "Publicar ahora" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No publicamos");
    expect(calls).toBe(0);
  });

  it.each([
    ["VERSION_CONFLICT", 409, "Alguien publicó cambios"],
    ["ANONYMOUS_SENSITIVE_FIELD", 400, "datos sensibles"],
  ])("explica %s y deja reintentar", async (code, status, text) => {
    respond(fail(status, code));
    const { user, dialog, onError } = await open();
    await user.click(dialog.getByRole("button", { name: "Publicar ahora" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(onError).toHaveBeenCalledWith(code);
    expect(
      dialog.getByRole("button", { name: "Reintentar" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ir a ajustes" }) !== null).toBe(
      code === "ANONYMOUS_SENSITIVE_FIELD",
    );
  });

  it("sin preguntas en el servidor no ofrece reintentar", async () => {
    respond(fail(400, "NO_FIELDS"));
    const { user, dialog } = await open();
    await user.click(dialog.getByRole("button", { name: "Publicar ahora" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Agrega al menos una pregunta",
    );
    expect(
      dialog.queryByRole("button", { name: "Reintentar" }),
    ).not.toBeInTheDocument();
  });

  it("archivado no ofrece reintentar", async () => {
    respond(fail(409, "FORM_ARCHIVED"));
    const { user, dialog } = await open();
    await user.click(dialog.getByRole("button", { name: "Publicar ahora" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("archivado");
    expect(
      dialog.queryByRole("button", { name: "Reintentar" }),
    ).not.toBeInTheDocument();
  });

  it("un fallo de red pide revisar versiones", async () => {
    respond(() => HttpResponse.error());
    const { user, dialog, onError } = await open();
    await user.click(dialog.getByRole("button", { name: "Publicar ahora" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Versiones");
    expect(onError).toHaveBeenCalledWith("NETWORK_ERROR");
  });
});
