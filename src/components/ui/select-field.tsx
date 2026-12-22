import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Select } from 'radix-ui';
import type { ComponentProps } from 'react';
import { CONTROL_CLASS } from '@/components/ui/control-class';
import { Field, type FieldProps } from '@/components/ui/field';
import { useFieldControl } from '@/components/ui/field-context';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/cn';

export type SelectOption = { value: string; label: string; disabled?: boolean };

type TriggerProps = Omit<ComponentProps<typeof Select.Trigger>, 'id' | 'children'>;

type SelectFieldProps = Pick<FieldProps, 'label' | 'help' | 'error' | 'id'> &
  Pick<
    ComponentProps<typeof Select.Root>,
    'value' | 'defaultValue' | 'onValueChange' | 'name' | 'required' | 'disabled'
  > &
  Pick<TriggerProps, 'onBlur' | 'ref'> & {
    options: readonly SelectOption[];
    placeholder?: string;
    loading?: boolean;
  };

function Trigger({ placeholder, loading, className, ...props }: TriggerProps & {
  placeholder: string;
  loading: boolean;
}) {
  return (
    <Select.Trigger
      {...props}
      {...useFieldControl()}
      aria-busy={loading || undefined}
      className={cn(
        CONTROL_CLASS,
        'flex cursor-pointer items-center justify-between gap-2 text-left data-placeholder:text-muted-foreground',
        className,
      )}
    >
      <span className="truncate">
        {loading ? 'Cargando…' : <Select.Value placeholder={placeholder} />}
      </span>
      {loading ? <Spinner /> : <ChevronDown aria-hidden="true" className="size-4 shrink-0" />}
    </Select.Trigger>
  );
}

const SCROLL_CLASS = 'flex min-h-8 items-center justify-center';

/** Con react-hook-form se usa dentro de <Controller>. */
export function SelectField({
  label,
  help,
  error,
  id,
  options,
  placeholder = 'Elige una opción',
  loading = false,
  disabled,
  onBlur,
  ref,
  ...rootProps
}: SelectFieldProps) {
  return (
    <Field label={label} help={help} error={error} id={id}>
      <Select.Root {...rootProps} disabled={disabled || loading}>
        <Trigger ref={ref} onBlur={onBlur} placeholder={placeholder} loading={loading} />
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={4}
            className="elevation-floating z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) max-w-(--radix-select-content-available-width) overflow-hidden rounded-card border text-popover-foreground data-[state=open]:animate-menu-in"
          >
            <Select.ScrollUpButton className={SCROLL_CLASS}>
              <ChevronUp aria-hidden="true" className="size-4" />
            </Select.ScrollUpButton>
            <Select.Viewport className="p-1">
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-control px-3 select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-muted data-[state=checked]:font-semibold"
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check aria-hidden="true" className="size-4 text-primary" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
            <Select.ScrollDownButton className={SCROLL_CLASS}>
              <ChevronDown aria-hidden="true" className="size-4" />
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </Field>
  );
}
