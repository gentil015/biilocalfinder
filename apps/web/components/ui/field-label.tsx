'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/components/locale-provider';

export function FieldLabel({
  label,
  required = false,
  optional = false,
  htmlFor,
}: {
  label: ReactNode;
  required?: boolean;
  optional?: boolean;
  htmlFor?: string;
}) {
  const { t } = useI18n();
  const content = (
    <>
      {label}
      {required && (
        <span className="field-label-badge field-label-badge-required">{t('common.required')}</span>
      )}
      {optional && (
        <span className="field-label-badge field-label-badge-optional">{t('common.optional')}</span>
      )}
    </>
  );

  return htmlFor ? (
    <label htmlFor={htmlFor} className="label field-label-row">
      {content}
    </label>
  ) : (
    <span className="label field-label-row">{content}</span>
  );
}
