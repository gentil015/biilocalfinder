'use client';

import { ServiceForm } from '@/components/service-form';
import { useI18n } from '@/components/locale-provider';
import { PageHeader } from '@/components/ui/page';

export default function NewServicePage() {
  const { translateMessage: tr } = useI18n();
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-6 sm:px-6 md:py-8">
      <PageHeader title={tr('Add a service')} description={tr('Choose what you do and set your price.')} />
      <ServiceForm />
    </main>
  );
}
