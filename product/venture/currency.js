// Stable scenario rate across languages, replays and classes. Never fetch a live rate.
export const FX = 1400;
export const fxNote = "USD · fixed simulation rate: 1 USD = 1,400 Korean won";
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const amounts = new Set([
  "cash",
  "burn",
  "mrr",
  "base",
  "recurring",
  "debt",
  "price",
  "pay",
  "monthly",
  "expense",
  "investment",
  "cac",
  "unitPrice",
  "monthlyRevenue",
  "marketing",
  "upfrontCost",
  "monthlyCostDelta",
  "newMonthlyRevenue",
  "monthlyBurn",
]);
export function units(lang, baseCurrency = "KRW") {
  const convert = lang === "en" && baseCurrency === "KRW";
  const currency = convert ? "USD" : baseCurrency;
  const value = (n) =>
    convert && n != null ? Math.round((n / FX) * 100) / 100 : n;
  const input = (k, n) =>
    convert && amounts.has(k) && n !== "" && n != null ? value(n) : n;
  const save = (k, n) =>
    convert && amounts.has(k) && n !== "" && n != null
      ? Math.round(Number(n) * FX)
      : n;
  const money = (n) =>
    currency === "USD"
      ? usd.format(value(n))
      : (n < 0 ? "−" : "") +
        "₩" +
        Math.round(Math.abs(n)).toLocaleString("en-US");
  return {
    currency,
    value,
    input,
    save,
    money,
    isMoney: (k) => amounts.has(k),
  };
}
