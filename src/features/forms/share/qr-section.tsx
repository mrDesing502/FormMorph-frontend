import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import QRCode from 'qrcode';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { qrFileName } from './share-utils';

// Sin colores propios: negro sobre blanco en cualquier tema, para que se pueda escanear.
const OPTIONS = { errorCorrectionLevel: 'M', margin: 4, width: 1200 } as const;

async function makeQr(link: string) {
  const [png, svg] = await Promise.all([
    QRCode.toDataURL(link, OPTIONS),
    QRCode.toString(link, { ...OPTIONS, type: 'svg' }),
  ]);
  return { png, svg };
}

function download(href: string, fileName: string) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = fileName;
  anchor.click();
}

export function QrSection({ link, title }: { link: string; title: string }) {
  // Se genera en el navegador: el link no sale a ningún servicio.
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['share-qr', link],
    queryFn: () => makeQr(link),
    staleTime: Infinity,
    retry: false,
    networkMode: 'always',
  });

  function downloadSvg(svg: string) {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    download(url, qrFileName(title, 'svg'));
    // Se libera después de que el navegador inicie la descarga.
    setTimeout(() => URL.revokeObjectURL(url));
  }

  return (
    <section aria-labelledby="compartir-qr" className="flex flex-col gap-3">
      <h2 id="compartir-qr" className="text-xl">
        Código QR
      </h2>
      {data ? (
        <>
          <img
            src={data.png}
            alt={`Código QR que abre el formulario «${title}»`}
            width={256}
            height={256}
            className="aspect-square h-auto w-full max-w-64 rounded-control border"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => download(data.png, qrFileName(title, 'png'))}>
              <Download aria-hidden="true" className="size-4" />
              Descargar PNG
            </Button>
            <Button variant="secondary" onClick={() => downloadSvg(data.svg)}>
              <Download aria-hidden="true" className="size-4" />
              Descargar SVG
            </Button>
          </div>
        </>
      ) : isError ? (
        <ErrorState
          title="No pudimos crear el código QR"
          description="Puedes compartir el link mientras tanto."
          action={{ onClick: () => void refetch(), loading: isFetching }}
        />
      ) : (
        <SkeletonGroup label="Creando código QR…">
          <Skeleton className="aspect-square w-full max-w-64" />
        </SkeletonGroup>
      )}
    </section>
  );
}
