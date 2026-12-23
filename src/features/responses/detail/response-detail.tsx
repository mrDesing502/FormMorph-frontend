import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation } from "react-router";
import { z } from "zod";
import { errorMessage } from "@/api/errors";
import { formOptions, versionOptions } from "@/api/forms";
import { ErrorState } from "@/components/error-state";
import { buttonVariants } from "@/components/ui/button-variants";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { useCan } from "@/components/use-can";
import { formatDateTime } from "@/lib/dates";
import type { FormResponse } from "../api";
import { DuplicateBadge } from "../duplicate-badge";
import { AnswerList, RawAnswerList } from "./answer-list";
import { ConsentSection } from "./consent-section";
import { RevealControl } from "./reveal-control";
import { useReveal } from "./use-reveal";

// Solo una query string: el destino siempre es la lista de su formulario.
const fromList = z.object({ search: z.string().startsWith("?") });

export function ResponseDetail({ response }: { response: FormResponse }) {
  const state = fromList.safeParse(useLocation().state);
  const canReveal = useCan()("responses.reveal");
  const form = useQuery(formOptions(response.formId)).data;
  const version = useQuery(versionOptions(response.formId, response.version));
  const reveal = useReveal(response.id);
  const fields = version.data?.fields;

  function answers() {
    if (fields) {
      return (
        <>
          {canReveal && fields.some((field) => field.sensitive) && (
            <RevealControl {...reveal} />
          )}
          <AnswerList
            fields={fields}
            answers={response.answers}
            revealed={reveal.data}
          />
        </>
      );
    }
    if (!version.isError) {
      return (
        <SkeletonGroup label="Cargando preguntas…">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-16 rounded-card" />
          ))}
        </SkeletonGroup>
      );
    }
    return (
      <>
        <ErrorState
          title="No pudimos cargar las preguntas"
          description={errorMessage(version.error)}
          action={{
            onClick: () => void version.refetch(),
            loading: version.isFetching,
          }}
        />
        <RawAnswerList answers={response.answers} />
      </>
    );
  }

  return (
    <div className="flex w-full max-w-3xl min-w-0 flex-col gap-6">
      <div className="flex flex-col items-start gap-3">
        <Link
          to={{
            pathname: `/app/formularios/${encodeURIComponent(response.formId)}/respuestas`,
            search: state.success ? state.data.search : "",
          }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="mr-2 size-4" />
          Volver a las respuestas
        </Link>
        <h1 className="text-2xl">Respuesta</h1>
        {form && (
          <p className="wrap-anywhere text-muted-foreground">{form.title}</p>
        )}
        <p className="text-sm text-muted-foreground">
          Enviada el {formatDateTime(response.submittedAt)} · Versión{" "}
          {response.version}
        </p>
        {response.possibleDuplicate && (
          <div className="flex flex-col items-start gap-1">
            <DuplicateBadge />
            <p className="text-sm text-muted-foreground">
              Se envió desde el mismo dispositivo y conexión que otra en las 24
              horas anteriores. Se guardó igual: revisa si es repetida.
            </p>
          </div>
        )}
      </div>

      <section aria-labelledby="respuestas" className="flex flex-col gap-3">
        <h2 id="respuestas" className="text-lg">
          Preguntas y respuestas
        </h2>
        {answers()}
      </section>

      <ConsentSection consent={response.consent} />
    </div>
  );
}
