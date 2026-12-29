declare module 'virtual:i18n-ssr-resources' {
  const resources: Record<string, { translation: Record<string, unknown> }>;
  export default resources;
}
