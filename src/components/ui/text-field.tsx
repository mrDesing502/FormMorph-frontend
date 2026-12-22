import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { CONTROL_CLASS } from '@/components/ui/control-class';
import { Field, type FieldProps } from '@/components/ui/field';
import { useFieldControl } from '@/components/ui/field-context';
import { cn } from '@/lib/cn';

type Wrapper = Pick<FieldProps, 'label' | 'help' | 'error' | 'id'>;

/* Todos aceptan `{...register('campo')}` de react-hook-form: `ref` llega como prop. */

function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input {...props} {...useFieldControl()} className={cn(CONTROL_CLASS, className)} />;
}

function Textarea({ className, rows = 4, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      {...props}
      {...useFieldControl()}
      rows={rows}
      className={cn(CONTROL_CLASS, 'py-2', className)}
    />
  );
}

export function TextField({
  label,
  help,
  error,
  id,
  ...props
}: Wrapper & Omit<ComponentProps<'input'>, 'id'>) {
  return (
    <Field label={label} help={help} error={error} id={id}>
      <Input {...props} />
    </Field>
  );
}

export function TextareaField({
  label,
  help,
  error,
  id,
  ...props
}: Wrapper & Omit<ComponentProps<'textarea'>, 'id'>) {
  return (
    <Field label={label} help={help} error={error} id={id}>
      <Textarea {...props} />
    </Field>
  );
}

export function PasswordField({
  label,
  help,
  error,
  id,
  disabled,
  ...props
}: Wrapper & Omit<ComponentProps<'input'>, 'id' | 'type'>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <Field label={label} help={help} error={error} id={id}>
      <div className="flex gap-2">
        <Input
          autoComplete="current-password"
          {...props}
          disabled={disabled}
          type={visible ? 'text' : 'password'}
        />
        <Button
          size="icon"
          variant="secondary"
          disabled={disabled}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => setVisible((value) => !value)}
        >
          <Icon aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </Field>
  );
}
