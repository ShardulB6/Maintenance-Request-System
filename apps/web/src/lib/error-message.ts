export function errorMessage(cause: unknown, fallback = "Unable to save. Please try again.") {
  return cause instanceof Error ? cause.message : fallback;
}
