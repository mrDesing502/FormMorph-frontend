import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { operatorsFor, type Op } from '@/lib/conditions';
import { questionId, useBuilder } from './builder-context';
import { BROKEN_ISSUES, ruleIssue, type DraftGroup, type DraftRule } from './condition-draft';
import { withField, withOperator } from './condition-edits';
import { ISSUE_MESSAGES, operatorLabel } from './condition-labels';
import { ValueInput } from './value-inputs';
import { ValueList } from './value-list';

export function ConditionRule({
  rule,
  parent,
  position,
}: {
  rule: DraftRule;
  parent: DraftGroup;
  position: string;
}) {
  const { fields, byKey, uid, updateRule, remove } = useBuilder();
  const { id, fieldKey, op, value } = rule;
  const field = fieldKey === undefined ? undefined : byKey.get(fieldKey);
  const issue = ruleIssue(rule, byKey);
  // Lo roto se marca en el control que hay que cambiar.
  const broken = issue && BROKEN_ISSUES.has(issue) ? issue : undefined;
  const error = broken && ISSUE_MESSAGES[broken];
  const questionError = broken === 'missing_field' ? error : undefined;
  const operatorError = broken === 'bad_operator' ? error : undefined;
  const valueError = broken === 'missing_option' || broken === 'bad_value' ? error : undefined;

  const questions = [...byKey.values()].map((item) => ({
    value: item.fieldKey,
    label: item.label,
    disabled: false,
  }));
  if (fieldKey !== undefined && !field) {
    questions.push({
      value: fieldKey,
      label: `Ya no está: ${fieldKey}`,
      disabled: true,
    });
  }

  const allowed: Op[] = field ? operatorsFor(field) : [];
  const operators = (op && !allowed.includes(op) ? [...allowed, op] : allowed).map((item) => ({
    value: item,
    label: operatorLabel(field, item),
    disabled: !allowed.includes(item),
  }));

  return (
    <fieldset className="flex min-w-0 flex-col gap-2 rounded-control border p-2">
      <legend className="sr-only">Regla {position}</legend>
      <div className="flex min-w-0 items-end gap-2">
        <div className="min-w-0 flex-1">
          <SelectField
            id={questionId(uid, id)}
            label="Pregunta"
            {...(questionError && { error: questionError })}
            disabled={fields.length === 0}
            value={fieldKey ?? ''}
            options={questions}
            onValueChange={(key) => {
              const next = byKey.get(key);
              if (next) updateRule(id, (current) => withField(current, next));
            }}
          />
        </div>
        <Button
          size="icon"
          variant="ghost"
          aria-label={`Quitar regla ${position}`}
          onClick={() => remove(parent, id)}
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      </div>
      {operators.length > 0 && (
        <SelectField
          label="Comparación"
          {...(operatorError && { error: operatorError })}
          value={op ?? ''}
          options={operators}
          onValueChange={(next) => {
            const chosen = allowed.find((item) => item === next);
            if (chosen && field) {
              updateRule(id, (current) => withOperator(current, field, chosen));
            }
          }}
        />
      )}
      {field && op && op !== 'answered' && (
        // Al cambiar de pregunta se descarta lo tecleado a medias.
        <div key={`${field.fieldKey}-${op === 'in'}`} className="min-w-0">
          {op === 'in' ? (
            <ValueList
              field={field}
              error={valueError}
              items={Array.isArray(value) ? value : []}
              onChange={(items) => updateRule(id, (current) => ({ ...current, value: items }))}
            />
          ) : (
            <ValueInput
              field={field}
              label="Valor"
              error={valueError}
              value={Array.isArray(value) ? undefined : value}
              onChange={(next) => updateRule(id, (current) => ({ ...current, value: next }))}
            />
          )}
        </div>
      )}
      {issue && !broken && (
        <p className="text-sm text-muted-foreground">{ISSUE_MESSAGES[issue]}</p>
      )}
    </fieldset>
  );
}
