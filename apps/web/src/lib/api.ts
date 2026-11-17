import { ENV } from "../env.public";

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${ENV.VITE_SERVER_URL}/api${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? "Unable to connect. Please try again.");
  }
  return response.json();
}
