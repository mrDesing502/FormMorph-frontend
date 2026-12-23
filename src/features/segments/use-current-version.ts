import { useQuery } from '@tanstack/react-query';
import { formOptions, versionOptions } from '@/api/forms';

/** El formulario y su versión publicada actual (nunca el borrador). */
export function useCurrentVersion(formId: string | undefined) {
  const form = useQuery({ ...formOptions(formId ?? ''), enabled: formId !== undefined });
  const current = form.data?.currentVersion ?? 0;
  const version = useQuery({ ...versionOptions(formId ?? '', current), enabled: current > 0 });
  const failed =
    form.isError && !form.data ? form : version.isError && !version.data ? version : null;
  return { form: form.data, current, fields: version.data?.fields, failed };
}
