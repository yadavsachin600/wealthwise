export const toINR = (value, currency, rate) =>
  currency === 'USD' ? value * rate : value;

export const fmtFull = (inrValue, displayCurrency, rate) => {
  if (displayCurrency === 'USD') {
    return `$${Math.round(inrValue / rate).toLocaleString('en-US')}`;
  }
  return `₹${Math.round(inrValue).toLocaleString('en-IN')}`;
};

export const fmtShort = (inrValue, displayCurrency, rate) => {
  if (displayCurrency === 'USD') {
    const usd = inrValue / rate;
    if (usd >= 1e6) return `$${(usd / 1e6).toFixed(1)}M`;
    return `$${(usd / 1e3).toFixed(1)}K`;
  }
  const abs = Math.abs(inrValue);
  if (abs >= 1e7) return `₹${(inrValue / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `₹${(inrValue / 1e5).toFixed(1)}L`;
  return `₹${(inrValue / 1e3).toFixed(1)}K`;
};

export const toMonthly = (amount, frequency) => {
  if (frequency === 'Annual')      return amount / 12;
  if (frequency === 'Half-Yearly') return amount / 6;
  if (frequency === 'Quarterly')   return amount / 3;
  return amount;
};

export const freqLabel = (frequency) => {
  if (frequency === 'Annual')      return 'yr';
  if (frequency === 'Half-Yearly') return '6mo';
  if (frequency === 'Quarterly')   return 'qtr';
  return 'mo';
};
