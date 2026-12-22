import { Headset, Megaphone, Stethoscope, UsersRound, type LucideIcon } from 'lucide-react';

type Industry = { name: string; Icon: LucideIcon; use: string; example: string };

const INDUSTRIES: Industry[] = [
  {
    name: 'Clínicas',
    Icon: Stethoscope,
    use: 'Fichas de ingreso y seguimiento. Los datos sensibles se guardan cifrados.',
    example: '¿Tienes alguna alergia? (dato sensible)',
  },
  {
    name: 'Agencias',
    Icon: Megaphone,
    use: 'Formularios para tus clientes, por link o QR. El permiso de marketing va aparte.',
    example: '¿Cómo te enteraste de nosotros? (opción única)',
  },
  {
    name: 'Soporte',
    Icon: Headset,
    use: 'Mide la atención y compara versiones cuando cambies las preguntas.',
    example: '¿Qué tan probable es que nos recomiendes? (0 a 10)',
  },
  {
    name: 'Recursos humanos',
    Icon: UsersRound,
    use: 'Encuestas anónimas para tu personal, cuando necesitas respuestas francas.',
    example: '¿Qué cambiarías de tu semana de trabajo? (texto largo)',
  },
];

const FEATURES = [
  {
    title: 'Al armar',
    items: [
      '11 tipos: texto corto y largo, correo, teléfono, fecha, número, sí o no, opción única, opción múltiple, escala y NPS.',
      'Preguntas que aparecen o se vuelven obligatorias según lo que ya se contestó.',
      'Versiones nuevas sin perder las respuestas anteriores, y comparación entre ellas.',
    ],
  },
  {
    title: 'Al compartir',
    items: [
      'Un link y un código QR.',
      'Quien responde no necesita crear una cuenta.',
      'Formularios anónimos cuando no quieres saber quién contestó.',
    ],
  },
  {
    title: 'Al cuidar los datos',
    items: [
      'Los datos sensibles se cifran.',
      'Cada persona de tu equipo tiene un rol.',
      'El consentimiento de datos y el de marketing se piden por separado.',
    ],
  },
];

const STEPS = [
  { title: 'Solicitas acceso', text: 'Nos cuentas de tu organización.' },
  { title: 'Revisamos tu solicitud', text: 'El equipo de la plataforma la aprueba o la rechaza.' },
  { title: 'Entras', text: 'Si se aprueba, recibes una invitación para crear tu acceso.' },
];

export function IndustrySection() {
  return (
    <section aria-labelledby="casos-titulo">
      <h2 id="casos-titulo" className="text-2xl">
        Para lo que pregunta tu equipo
      </h2>
      <ul className="mt-4 divide-y border-y">
        {INDUSTRIES.map(({ name, Icon, use, example }) => (
          <li key={name} className="grid gap-2 py-6 md:grid-cols-3 md:gap-8">
            <h3 className="flex items-center gap-3 text-xl">
              <Icon aria-hidden="true" className="size-6 shrink-0 text-primary" />
              {name}
            </h3>
            <div className="md:col-span-2">
              <p className="max-w-prose">{use}</p>
              <p className="mt-1 text-sm text-muted-foreground">Por ejemplo: {example}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FeatureSection() {
  return (
    <section aria-labelledby="incluye-titulo" className="rounded-block border p-4 elevation-rest md:p-8">
      <h2 id="incluye-titulo" className="text-2xl">
        Lo que puedes hacer
      </h2>
      <div className="mt-6 grid gap-8 md:grid-cols-3">
        {FEATURES.map(({ title, items }) => (
          <div key={title}>
            <h3 className="text-lg">{title}</h3>
            <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-sm marker:text-primary">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function StepsSection() {
  return (
    <section aria-labelledby="entrar-titulo">
      <h2 id="entrar-titulo" className="text-2xl">
        Cómo entras
      </h2>
      <ol className="mt-4 grid gap-6 md:grid-cols-3">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="border-t-2 border-primary pt-3">
            <h3 className="text-lg">
              <span className="tabular-nums">{index + 1}.</span> {title}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
