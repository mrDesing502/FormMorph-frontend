import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { MorphDemo } from './morph-demo';
import { FeatureSection, IndustrySection, StepsSection } from './sections';

export function Component() {
  return (
    <div className="flex flex-col gap-16 py-4">
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
        <div className="lg:pt-12">
          <h1 className="text-3xl md:text-4xl">El formulario cambia, los datos permanecen</h1>
          <p className="mt-4 max-w-prose text-lg">
            FormMorph es para organizaciones de Guatemala que hacen preguntas y necesitan cambiarlas.
            Publicas una versión nueva y las respuestas anteriores siguen ahí.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/solicitar" className={buttonVariants({ variant: 'highlight', size: 'lg' })}>
              Solicitar acceso
            </Link>
            <Link to="/login" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
              Ya tengo cuenta
            </Link>
          </div>
        </div>
        <MorphDemo />
      </div>

      <IndustrySection />
      <FeatureSection />
      <StepsSection />

      <section aria-labelledby="cierre-titulo" className="rounded-block bg-muted p-6 md:p-8">
        <h2 id="cierre-titulo" className="text-2xl">
          Empieza con tu primera pregunta
        </h2>
        <p className="mt-2 mb-4">Pide acceso para tu organización y lo revisamos.</p>
        <Link to="/solicitar" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
          Pedir acceso para mi organización
        </Link>
      </section>
    </div>
  );
}
