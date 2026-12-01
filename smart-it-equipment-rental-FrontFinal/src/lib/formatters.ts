/**
 * @file formatters.ts
 * @description Utility functions for formatting values in the analytics dashboard.
 */

/**
 * Formats a number as currency (€) with fr-FR locale.
 */
export const formatCurrency = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0,00 DT';
  return `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} DT`;
};

/**
 * Formats a number as a percentage.
 */
export const formatPct = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0,0 %';
  return new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100);
};

/**
 * Formats a number of days.
 */
export const formatDays = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0 j';
  return `${Math.round(value)} j`;
};

/**
 * Formats a number of hours.
 */
export const formatHours = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0 h';
  return `${Math.round(value)} h`;
};
