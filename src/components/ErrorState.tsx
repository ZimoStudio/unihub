import { EmptyState } from "@/components/EmptyState";

type Props = { message?: string; onRetry?: () => void };

export function ErrorState({ message, onRetry }: Props) {
  return (
    <EmptyState
      icon="cloud-offline-outline"
      title="Something went wrong"
      message={message ?? "Check your connection and try again."}
      actionLabel={onRetry ? "Try again" : undefined}
      onAction={onRetry}
    />
  );
}
