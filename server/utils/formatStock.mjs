/**
 * Pure utility functions for formatting Finnhub stock data.
 *
 * Finnhub quote response keys:
 *   c  = current price
 *   h  = high of day
 *   l  = low of day
 *   o  = open price
 *   pc = previous close
 *   t  = unix timestamp
 */

/**
 * Transform a raw Finnhub quote object into a human-readable format.
 * @param {Object} raw - Raw quote from Finnhub ({ c, h, l, o, pc, t })
 * @returns {Object} Formatted quote with readable keys
 */
export function formatQuote(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  return {
    current: raw.c ?? null,
    high: raw.h ?? null,
    low: raw.l ?? null,
    open: raw.o ?? null,
    previousClose: raw.pc ?? null,
    timestamp: raw.t ?? null,
  };
}

/**
 * Calculate the dollar change and percentage change between current and previous close.
 * @param {number} current - Current price
 * @param {number} previousClose - Previous closing price
 * @returns {Object} { change, changePercent } rounded to 2 decimal places
 */
export function calculateChange(current, previousClose) {
  if (typeof current !== 'number' || typeof previousClose !== 'number') {
    return { change: 0, changePercent: 0 };
  }

  if (previousClose === 0) {
    return { change: 0, changePercent: 0 };
  }

  const change = Math.round((current - previousClose) * 100) / 100;
  const changePercent = Math.round(((current - previousClose) / previousClose) * 10000) / 100;

  return { change, changePercent };
}
