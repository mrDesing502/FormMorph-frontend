import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createQueryClient } from "@/api/query-client";
import { CompareSection } from "@/features/analytics/compare/compare-section";
import type { FieldDef } from "@/lib/form-schema";
import { installDomPolyfills } from "../components/dom-polyfills";
import { makeForm, makeVersion } from "./forms.fixtures";

const FORM = "a".repeat(24);
const HIDDEN = "Oculto por privacidad";
const ABSENT = "No estaba en esta versión";
const base = {
  fieldKey: "canal",
  label: "Canal",
  required: false,
  sensitive: false,
};
const choice = (options: string[], label = "Canal"): FieldDef => ({
  ...base,
  label,
  type: "single_choice",
  options,
});

const server = setupServer();
installDomPolyfills();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

let asked: string[] = [];

interface Result {
  version: number;
  total: number;
  stat: object | null;
  suppressed?: true;
}

function api({
  fields,
  results = [],
  anonymous = false,
}: {
  fields: Record<number, FieldDef[]>;
  results?: Result[];
  anonymous?: boolean;
}) {
  asked = [];
  server.use(
    http.get(`*/v1/forms/${FORM}`, () =>
      HttpResponse.json(makeForm({ anonymous })),
    ),
    http.get(`*/v1/forms/${FORM}/versions`, () =>
      HttpResponse.json({
        items: Object.keys(fields).map((v) => ({
          id: `v${v}`,
          version: Number(v),
          publishedAt: "2026-01-15T10:00:00.000Z",
          publishedBy: "u1",
        })),
        nextCursor: null,
      }),
    ),
    http.get(`*/v1/forms/${FORM}/versions/:v`, ({ params }) => {
      const version = Number(params.v);
      return HttpResponse.json(
        makeVersion({ version, fields: fields[version] ?? [] }),
      );
    }),
    http.get(`*/v1/forms/${FORM}/stats/compare`, ({ request }) => {
      const versions = new URL(request.url).searchParams.get("versions") ?? "";
      asked.push(versions);
      return HttpResponse.json({
        fieldKey: "canal",
        versions: versions
          .split(",")
          .map(Number)
          .map(
            (v) =>
              results.find((item) => item.version === v) ?? {
                version: v,
                total: 10,
                stat: null,
              },
          ),
      });
    }),
  );
}

function open(search = "") {
  const router = createMemoryRouter(
    [{ path: "/", element: <CompareSection formId={FORM} /> }],
    {
      initialEntries: [`/${search}`],
    },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router };
}

const cellsOf = async (row: string) => {
  const header = await screen.findByRole("rowheader", { name: row });
  return within(header.closest("tr") as HTMLElement)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
};

const many = (count: number) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, i) => [i + 1, [choice(["Web"])]]),
  );

describe("Comparar versiones", () => {
  it("propone las dos más recientes y une las opciones; la nueva no es 0 en la vieja", async () => {
    api({
      fields: {
        1: [choice(["Web"])],
        2: [choice(["Web"])],
        3: [choice(["Web", "constructor"])],
      },
      results: [
        { version: 2, total: 10, stat: { counts: { Web: 10 } } },
        { version: 3, total: 10, stat: { counts: { Web: 5, constructor: 5 } } },
      ],
    });
    open();
    expect(await cellsOf("constructor")).toEqual([ABSENT, "50 %5 respuestas"]);
    expect(await cellsOf("Web")).toEqual([
      "100 %10 respuestas",
      "50 %5 respuestas",
    ]);
    expect(asked).toEqual(["2,3"]);
  });

  it("al llegar a 10 deshabilita el resto y lo explica", async () => {
    api({ fields: many(12) });
    const { user } = open("?comparar=1,2,3,4,5,6,7,8,9");
    await user.click(
      await screen.findByRole("checkbox", { name: "Versión 10" }),
    );
    expect(screen.getByRole("checkbox", { name: "Versión 11" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Versión 10" })).toBeEnabled();
    expect(
      screen.getByText(/desmarca una para elegir otra/),
    ).toBeInTheDocument();
  });

  it("en anónimo distingue la pregunta ausente de la oculta y nunca pinta 0", async () => {
    const other: FieldDef = {
      ...base,
      fieldKey: "otra",
      label: "Otra",
      type: "nps",
    };
    api({
      anonymous: true,
      fields: {
        1: [other],
        2: [{ ...base, type: "number" }],
        3: [{ ...base, type: "number" }],
        4: [{ ...base, type: "number" }],
      },
      results: [
        { version: 2, total: 12, stat: null },
        { version: 3, total: 0, stat: null, suppressed: true },
        { version: 4, total: 8, stat: { avg: 3.5, distribution: [] } },
      ],
    });
    open("?comparar=1,2,3,4&pregunta=canal");
    expect(await cellsOf("Promedio")).toEqual([ABSENT, HIDDEN, HIDDEN, "3.5"]);
    expect(await cellsOf("Respuestas de la versión")).toEqual([
      "10",
      "12",
      HIDDEN,
      "8",
    ]);
  });

  it("en anónimo una opción ausente de los conteos está oculta", async () => {
    api({
      anonymous: true,
      fields: { 1: [choice(["toString"])], 2: [choice(["toString"])] },
      results: [
        { version: 1, total: 8, stat: { counts: {} } },
        { version: 2, total: 8, stat: { counts: { toString: 8 } } },
      ],
    });
    open();
    expect(await cellsOf("toString")).toEqual([HIDDEN, "100 %8 respuestas"]);
  });

  it("en un formulario normal una versión sin respuestas no muestra 0 %", async () => {
    const text: FieldDef = { ...base, type: "short_text" };
    api({
      fields: { 1: [text], 2: [text] },
      results: [
        { version: 1, total: 10, stat: { answeredRate: 0.5 } },
        { version: 2, total: 0, stat: { answeredRate: 0 } },
      ],
    });
    open();
    expect(await cellsOf("Tasa de respuesta")).toEqual(["50 %", "Sin respuestas"]);
  });

  it.each([{ counts: { Web: 0 } }, null])(
    "una opción de una versión sin respuestas dice «Sin respuestas» (%o)",
    async (stat) => {
      api({
        fields: { 1: [choice(["Web"])], 2: [choice(["Web"])] },
        results: [
          { version: 1, total: 10, stat: { counts: { Web: 10 } } },
          { version: 2, total: 0, stat },
        ],
      });
      open();
      expect(await cellsOf("Web")).toEqual(["100 %10 respuestas", "Sin respuestas"]);
    },
  );

  it("no mezcla tipos distintos", async () => {
    api({
      fields: { 1: [{ ...base, type: "short_text" }], 2: [choice(["Web"])] },
      results: [
        { version: 1, total: 10, stat: { answeredRate: 0.5 } },
        { version: 2, total: 10, stat: { counts: { Web: 10 } } },
      ],
    });
    open();
    expect(await cellsOf("Tasa de respuesta")).toEqual(["50 %"]);
    expect(screen.getAllByRole("table")).toHaveLength(2);
    expect(screen.getByText("La pregunta cambió de tipo")).toBeInTheDocument();
  });

  it("descarta lo inválido de la URL sin tocar los filtros de la página", async () => {
    api({ fields: many(3) });
    const { user, router } = open(
      "?version=2&desde=2026-01-01&comparar=1,1,99,x,2&pregunta=nada",
    );
    await waitFor(() => expect(asked).toEqual(["1,2"]));
    expect(
      screen.getByText(/Parte del enlace no era válida/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Versión 3" }));
    await waitFor(() => expect(asked).toContain("1,2,3"));
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get("comparar")).toBe("1,2,3");
    expect([params.get("version"), params.get("desde")]).toEqual([
      "2",
      "2026-01-01",
    ]);
  });

  it("no acepta más de 10 versiones por URL", async () => {
    api({ fields: many(12) });
    open("?comparar=1,2,3,4,5,6,7,8,9,10,11,12");
    await waitFor(() => expect(asked).toEqual(["1,2,3,4,5,6,7,8,9,10"]));
  });

  it("con una sola versión explica que hace falta otra", async () => {
    api({ fields: many(1) });
    open();
    expect(
      await screen.findByText("Hace falta otra versión"),
    ).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it.each(["FIELD_NOT_FOUND", "VERSION_NOT_FOUND"])(
    "muestra el error %s",
    async (code) => {
      api({ fields: many(2) });
      server.use(
        http.get(`*/v1/forms/${FORM}/stats/compare`, () =>
          HttpResponse.json({ error: { code, message: "x" } }, { status: 404 }),
        ),
      );
      open();
      expect(await screen.findByRole("alert")).toHaveTextContent(
        /No encontramos/,
      );
    },
  );
});
