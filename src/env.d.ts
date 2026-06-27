/// <reference types="vite/client" />

// Allow importing CSV files as raw strings (bundled into the single-file build).
declare module "*.csv?raw" {
  const content: string;
  export default content;
}
declare module "*?raw" {
  const content: string;
  export default content;
}
