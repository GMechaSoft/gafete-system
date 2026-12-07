// Variables Vite inlines into the bundle (vite/client declares import.meta.env).
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
}
