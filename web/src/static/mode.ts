export const STATIC_BASE: string | null = import.meta.env.VITE_RECAPP_STATIC === "1" ? import.meta.env.BASE_URL : null;
export const STATIC_PRODUCT: string | null = STATIC_BASE !== null && import.meta.env.VITE_RECAPP_PRODUCT ? import.meta.env.VITE_RECAPP_PRODUCT : null;
