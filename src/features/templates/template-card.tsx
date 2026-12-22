import { Tag } from 'lucide-react';
import { useId } from 'react';
import { Badge } from '@/components/ui/badge';
import type { Template } from './api';
import { PreviewDialog } from './preview-dialog';
import type { CloneState } from './use-clone';
import { CloneErrorAlert, UseTemplateButton } from './use-template-button';

export function TemplateCard({ template, clone }: { template: Template; clone: CloneState }) {
  const { id, title, industry, description, fields } = template;
  const titleId = useId();

  return (
    <li className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border bg-card p-4">
      <h2 id={titleId} className="text-lg wrap-anywhere">
        {title}
      </h2>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge icon={Tag} className="min-w-0 wrap-anywhere">
          {industry}
        </Badge>
        <span className="tabular-nums">
          {fields.length === 1 ? '1 pregunta' : `${fields.length} preguntas`}
        </span>
      </div>
      {description && <p className="line-clamp-4 text-sm wrap-anywhere">{description}</p>}
      <CloneErrorAlert id={id} clone={clone} />
      <div className="mt-auto flex flex-wrap gap-2">
        <UseTemplateButton id={id} clone={clone} describedBy={titleId} />
        <PreviewDialog template={template} clone={clone} describedBy={titleId} />
      </div>
    </li>
  );
}
