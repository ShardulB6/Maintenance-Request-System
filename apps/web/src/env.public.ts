// Alchemy supplies these at build time; local Vite uses the Varlock schema.
export const ENV = {
  VITE_SERVER_URL: import.meta.env.VITE_SERVER_URL,
};
