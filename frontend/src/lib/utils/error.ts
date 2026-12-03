/**
 * Extracts a concise human-readable message from Axios / DRF validation errors.
 */
export function extractApiErrorMessage(err: unknown, fallback: string): string {
  const responseData = (err as { response?: { data?: unknown } } | null)?.response?.data;
  if (responseData && typeof responseData === 'object') {
    const record = responseData as Record<string, unknown>;
    if (typeof record.detail === 'string' && record.detail.trim()) {
      return record.detail;
    }
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error;
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }
    for (const value of Object.values(record)) {
      if (typeof value === 'string' && value.trim()) {
        return value;
      }
      if (Array.isArray(value) && typeof value[0] === 'string' && value[0].trim()) {
        return value[0];
      }
    }
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}
