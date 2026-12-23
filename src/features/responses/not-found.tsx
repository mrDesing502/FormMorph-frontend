import { FileQuestion } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button-variants";

export function NotFoundState({
  title,
  titleAs,
}: {
  title: string;
  titleAs?: "h1" | "h2";
}) {
  return (
    <EmptyState
      icon={FileQuestion}
      titleAs={titleAs}
      title={title}
      description="Puede que ya se haya borrado o que la dirección esté mal escrita."
      action={
        <Link
          to="/app/formularios"
          className={buttonVariants({ variant: "secondary" })}
        >
          Ver mis formularios
        </Link>
      }
    />
  );
}
