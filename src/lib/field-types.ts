/** Nombres, iconos y valores iniciales de los 11 tipos de pregunta. */
import {
  AlignLeft,
  Calendar,
  CircleDot,
  Gauge,
  Hash,
  Mail,
  Phone,
  SlidersHorizontal,
  SquareCheck,
  ToggleLeft,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { newFieldKey } from './field-key';
import { SCALE_MAX, SCALE_MIN, type FieldDef, type FieldType } from './form-schema';

export type FieldFamily = 'text' | 'choice' | 'scale' | 'contact';

export interface FieldTypeMeta {
  type: FieldType;
  name: string;
  description: string;
  family: FieldFamily;
  icon: LucideIcon;
}

/** Color de la franja de cada familia (design-system/MASTER.md). */
export const FIELD_FAMILIES: Record<FieldFamily, { name: string; stripeClass: string }> = {
  text: { name: 'Texto', stripeClass: 'bg-primary' },
  choice: { name: 'Opciones', stripeClass: 'bg-data' },
  scale: { name: 'Escalas y números', stripeClass: 'bg-accent' },
  contact: { name: 'Contacto', stripeClass: 'bg-warning' },
};

const meta = (
  type: FieldType,
  family: FieldFamily,
  icon: LucideIcon,
  name: string,
  description: string,
): FieldTypeMeta => ({ type, family, icon, name, description });

/** El orden es el del menú. */
export const FIELD_TYPES: Record<FieldType, FieldTypeMeta> = {
  short_text: meta('short_text', 'text', Type, 'Texto corto', 'Una respuesta de una línea.'),
  long_text: meta('long_text', 'text', AlignLeft, 'Texto largo', 'Comentarios o explicaciones.'),
  date: meta('date', 'text', Calendar, 'Fecha', 'Un día del calendario.'),
  single_choice: meta('single_choice', 'choice', CircleDot, 'Opción única', 'Elegir una opción.'),
  multi_choice: meta(
    'multi_choice',
    'choice',
    SquareCheck,
    'Opción múltiple',
    'Elegir varias opciones.',
  ),
  yes_no: meta('yes_no', 'choice', ToggleLeft, 'Sí o no', 'Una respuesta de sí o no.'),
  scale: meta('scale', 'scale', SlidersHorizontal, 'Escala', 'Calificar en un rango.'),
  nps: meta('nps', 'scale', Gauge, 'NPS', 'Del 0 al 10: qué tanto recomiendan.'),
  number: meta('number', 'scale', Hash, 'Número', 'Una cantidad.'),
  email: meta('email', 'contact', Mail, 'Correo', 'Una dirección de correo.'),
  phone: meta('phone', 'contact', Phone, 'Teléfono', 'Un número de teléfono.'),
};

export const FIELD_TYPE_NAMES = Object.keys(FIELD_TYPES) as FieldType[];

export const FIELD_GROUPS = (Object.keys(FIELD_FAMILIES) as FieldFamily[]).map((family) => ({
  family,
  label: FIELD_FAMILIES[family].name,
  types: Object.values(FIELD_TYPES).filter((item) => item.family === family),
}));

const DEFAULT_LABEL = 'Nueva pregunta';
const defaultOptions = () => ['Opción 1', 'Opción 2'];
const DEFAULT_SCALE = { min: 1, max: 5 };

type Common = Pick<
  FieldDef,
  'fieldKey' | 'label' | 'required' | 'sensitive' | 'visibleIf' | 'requiredIf'
>;

function build(common: Common, type: FieldType): FieldDef {
  switch (type) {
    case 'single_choice':
    case 'multi_choice':
      return { ...common, type, options: defaultOptions() };
    case 'scale':
      return { ...common, type, ...DEFAULT_SCALE };
    default:
      return { ...common, type };
  }
}

export function createField(type: FieldType, existingKeys: Iterable<string>): FieldDef {
  return build(
    {
      fieldKey: newFieldKey(existingKeys),
      label: DEFAULT_LABEL,
      required: false,
      sensitive: false,
    },
    type,
  );
}

const isScaleBound = (value: number | undefined): value is number =>
  value !== undefined && Number.isInteger(value) && value >= SCALE_MIN && value <= SCALE_MAX;

/** Puede dejar incompatibles las condiciones que apuntan a este campo: usar `validateFields`. */
export function changeFieldType(field: FieldDef, type: FieldType): FieldDef {
  if (field.type === type) return field;
  const { fieldKey, label, required, sensitive, visibleIf, requiredIf } = field;
  const next = build(
    {
      fieldKey,
      label,
      required,
      sensitive,
      ...(visibleIf && { visibleIf }),
      ...(requiredIf && { requiredIf }),
    },
    type,
  );

  if ('options' in field && 'options' in next) return { ...next, options: [...field.options] };
  if (field.type === 'scale' && next.type === 'number') {
    return { ...next, min: field.min, max: field.max };
  }
  if (field.type === 'number' && next.type === 'scale') {
    const { min, max } = field;
    if (isScaleBound(min) && isScaleBound(max)) return { ...next, min, max };
  }
  return next;
}
