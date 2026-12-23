import { Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { TextareaField } from '@/components/ui/text-field';
import { whatsappMessage, whatsappUrl } from './share-utils';
import { useCopy } from '@/components/use-copy';

export function WhatsappSection({ link, title }: { link: string; title: string }) {
  const [text, setText] = useState(() => whatsappMessage(title, link));
  const { ref, copy } = useCopy<HTMLTextAreaElement>();

  return (
    <section aria-labelledby="compartir-whatsapp" className="flex flex-col gap-3">
      <h2 id="compartir-whatsapp" className="text-xl">
        WhatsApp
      </h2>
      <TextareaField
        label="Mensaje"
        help="Puedes cambiarlo antes de enviarlo. No se guarda."
        ref={ref}
        rows={5}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void copy(text, 'Texto copiado.')}>
          <Copy aria-hidden="true" className="size-4" />
          Copiar texto
        </Button>
        <a
          href={whatsappUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: 'secondary' })}
        >
          <span className="inline-flex items-center gap-2">
            <MessageCircle aria-hidden="true" className="size-4" />
            Enviar por WhatsApp
          </span>
        </a>
      </div>
    </section>
  );
}
