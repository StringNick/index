/// <reference types="vite/client" />

declare module 'virtual:hashed' {
  const names: Record<string, string>;
  export default names;
}
