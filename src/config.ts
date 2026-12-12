declare const __KAAMSETU_SUPPORT_EMAIL__: string | undefined;

const rawSupportEmail =
  import.meta.env.VITE_SUPPORT_EMAIL ||
  (typeof __KAAMSETU_SUPPORT_EMAIL__ !== 'undefined' ? __KAAMSETU_SUPPORT_EMAIL__ : '');

export const SUPPORT_EMAIL = rawSupportEmail.trim() || 'support@kaamsetu.in';
