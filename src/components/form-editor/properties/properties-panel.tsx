import { Link } from 'react-router';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { SelectField } from '@/components/ui/select-field';
import { TextareaField } from '@/components/ui/text-field';
import { FIELD_TYPE_NAMES, FIELD_TYPES } from '@/lib/field-types';
import { MAX_LABEL, type FieldDef, type FieldType } from '@/lib/form-schema';
import type { Bound, BoundTexts } from '../limits';
import type { EditorProblem } from '../problems';
import type { PanelUndo } from '../use-question-actions';
import { ConditionSection, type ConditionProps } from './condition-section';
import { LimitFields } from './limit-fields';
import { OptionsEditor, type OptionsEditorProps } from './options-editor';

const TYPE_OPTIONS = FIELD_TYPE_NAMES.map((type) => ({
  value: type,
  label: FIELD_TYPES[type].name,
}));

export interface PropertiesPanelProps extends ConditionProps {
  /** Identidad estable de la pregunta, aunque cambie su clave. */
  uid: string;
  /** Dónde se quita el anonimato; sin él no hay enlace. */
  settingsHref?: string | undefined;
  anonymous: boolean;
  field: FieldDef;
  fields: readonly FieldDef[];
  /** Solo los de esta pregunta. */
  problems: readonly EditorProblem[];
  readOnly: boolean;
  /** La clave todavía puede cambiar. */
  provisional: boolean;
  texts: BoundTexts | undefined;
  onChange: (field: FieldDef) => void;
  /** Al salir del texto: fija la `fieldKey` de una pregunta nueva. */
  onCommitLabel: () => void;
  onChangeType: (type: FieldType) => void;
  onLimit: (bound: Bound, text: string) => void;
  onOptions: OptionsEditorProps['onChange'];
  onRemoveOption: OptionsEditorProps['onRemove'];
  undo: PanelUndo | null;
}

function UndoNotice({ undo }: { undo: PanelUndo }) {
  // Pegado abajo: se ve aunque su sitio quede fuera del panel.
  return (
    <div className="sticky bottom-0 z-10">
      <Alert tone="warning" title={undo.title}>
        {undo.description && <p>{undo.description}</p>}
        <Button variant="secondary" size="sm" className="mt-2" onClick={undo.undo}>
          Deshacer
        </Button>
      </Alert>
    </div>
  );
}

export function PropertiesPanel(props: PropertiesPanelProps) {
  const { field, problems, readOnly, onChange, settingsHref } = props;
  const error = problems.find((problem) => problem.path === 'label')?.message;
  // Si ya estaba marcada, se puede desmarcar.
  const blocked = props.anonymous && !field.sensitive;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <TextareaField
        label="Texto de la pregunta"
        rows={3}
        maxLength={MAX_LABEL}
        value={field.label}
        readOnly={readOnly}
        error={error}
        onChange={(event) => onChange({ ...field, label: event.target.value })}
        onBlur={props.onCommitLabel}
      />
      <SelectField
        label="Tipo de pregunta"
        options={TYPE_OPTIONS}
        value={field.type}
        disabled={readOnly}
        onValueChange={(value) => {
          const type = FIELD_TYPE_NAMES.find((item) => item === value);
          if (type) props.onChangeType(type);
        }}
      />
      {props.undo?.kind === 'type' && <UndoNotice undo={props.undo} />}
      {'options' in field && (
        <OptionsEditor
          options={field.options}
          readOnly={readOnly}
          onChange={props.onOptions}
          onRemove={props.onRemoveOption}
        />
      )}
      {props.undo?.kind === 'option' && <UndoNotice undo={props.undo} />}
      {(field.type === 'number' || field.type === 'scale') && (
        <LimitFields field={field} texts={props.texts} readOnly={readOnly} onChange={props.onLimit} />
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <CheckboxField
          label="Obligatoria"
          checked={field.required}
          disabled={readOnly}
          onChange={(event) => onChange({ ...field, required: event.target.checked })}
        />
        <CheckboxField
          label="Dato sensible"
          checked={field.sensitive}
          disabled={readOnly || blocked}
          help={
            readOnly
              ? undefined
              : blocked
              ? 'No disponible: un formulario anónimo no admite datos sensibles.'
              : 'Se guarda cifrado y no sale en los análisis. Antes de enviar se pide consentimiento.'
          }
          onChange={(event) => onChange({ ...field, sensitive: event.target.checked })}
        />
        {props.anonymous && !readOnly && settingsHref && (
          <Link
            to={settingsHref}
            className="inline-flex min-h-11 items-center self-start rounded-control px-2 text-sm font-semibold underline underline-offset-4"
          >
            Cambiar en ajustes
          </Link>
        )}
      </div>
      <div className="min-w-0 text-sm text-muted-foreground">
        <p className="wrap-anywhere">
          Clave: <code>{field.fieldKey}</code>
        </p>
        {!readOnly && (
          <p>
            Nombra la columna al exportar.{' '}
            {props.provisional
              ? 'Se fija la primera vez que escribes el texto.'
              : 'No cambia al editar la pregunta.'}
          </p>
        )}
      </div>
      <ConditionSection
        uid={props.uid}
        field={field}
        fields={props.fields}
        readOnly={readOnly}
        memory={props.memory}
        onCondition={props.onCondition}
        onMemory={props.onMemory}
      />
    </div>
  );
}
