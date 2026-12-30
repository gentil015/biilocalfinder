'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { messagingApi, ApiError } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';
import { useAuth } from '@/components/auth-provider';

/**
 * Opens the chat with a provider. A chat belongs to a service request, so a
 * client without an open job with this provider gets the request form first.
 */
export function MessageProviderButton({
  providerId,
  requestId,
  providerName,
  className,
  label = 'Send a message',
  showIcon = true,
  iconOnly = false,
}: {
  providerId: string;
  requestId?: string;
  providerName?: string;
  className?: string;
  label?: string;
  showIcon?: boolean;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const { translateMessage: tr } = useI18n();
  // Session from context, not localStorage: reading localStorage here caused
  // hydration mismatches on this button.
  const { user, loading } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function launch() {
    if (loading || pending) return;
    const askFirst = `/requests/new?providerId=${providerId}`;
    if (!user) {
      router.push(askFirst);
      return;
    }

    setPending(true);
    setError(null);
    try {
      const conversation = await messagingApi.startConversation(providerId, requestId);
      router.push(`/messages/${conversation.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        router.push(askFirst);
        return;
      }
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not open the conversation — please try again.',
      );
      setPending(false);
    }
  }

  const accessibleLabel = providerName ? `${tr(label)}: ${providerName}` : tr(label);

  return (
    <>
      <button
        type="button"
        onClick={launch}
        disabled={pending || loading}
        aria-label={accessibleLabel}
        className={className ?? 'btn-secondary'}
      >
        {(showIcon || iconOnly) && <MessageCircle className="h-5 w-5" aria-hidden="true" />}
        {iconOnly ? null : pending ? tr('Opening chat…') : tr(label)}
      </button>

      {error && (
        <p
          role="alert"
          className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md alert alert-error"
        >
          {error}
        </p>
      )}
    </>
  );
}
