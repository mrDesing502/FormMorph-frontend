import { Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { TextField } from '@/components/ui/text-field';
import { useCopy } from '@/components/use-copy';

export function LinkSection({ link }: { link: string }) {
  const { ref, copy } = useCopy<HTMLInputElement>();

  return (
    <section aria-labelledby="compartir-link" className="flex flex-col gap-3">
      <h2 id="compartir-link" className="text-xl">
        Link
      </h2>
      <TextField
        label="Link del formulario"
        ref={ref}
        value={link}
        readOnly
        onFocus={(event) => event.target.select()}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void copy(link, 'Link copiado.')}>
          <Copy aria-hidden="true" className="size-4" />
          Copiar link
        </Button>
        {/* `/f/:slug` es una entrada aparte: hace falta cargar la página. */}
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: 'secondary' })}
        >
          <span className="inline-flex items-center gap-2">
            <ExternalLink aria-hidden="true" className="size-4" />
            Abrir formulario
          </span>
        </a>
      </div>
    </section>
  );
}
