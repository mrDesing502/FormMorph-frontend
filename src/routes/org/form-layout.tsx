import { Outlet } from 'react-router';
import { FormTabs } from '@/components/navigation/form-tabs';

export function Component() {
  return (
    <>
      <FormTabs />
      <Outlet />
    </>
  );
}
