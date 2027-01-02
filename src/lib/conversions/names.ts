export const CONVERSIONS = ['lead', 'qualified', 'purchase'] as const;
export type Conversion = (typeof CONVERSIONS)[number];
