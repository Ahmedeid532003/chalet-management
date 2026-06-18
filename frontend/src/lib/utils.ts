import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function stripNumberFormatting(value: number | string) {
  return String(value ?? "").replace(/,/g, "").trim();
}

export function parseFormattedNumber(value: number | string) {
  const num = parseFloat(stripNumberFormatting(value));
  return Number.isFinite(num) ? num : 0;
}

export function formatNumberInput(value: number | string) {
  const raw = stripNumberFormatting(value).replace(/[^\d.]/g, "");
  if (!raw) return "";

  const [integerPart, ...decimalParts] = raw.split(".");
  const normalizedInteger = integerPart.replace(/^0+(?=\d)/, "") || "0";
  const formattedInteger = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(normalizedInteger));

  if (!decimalParts.length) return formattedInteger;
  return `${formattedInteger}.${decimalParts.join("").slice(0, 2)}`;
}

export function formatNumber(value: number | string, options?: Intl.NumberFormatOptions) {
  const num = typeof value === "string" ? parseFormattedNumber(value) : value;
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    ...options,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatCurrency(amount: number | string) {
  return `${formatNumber(amount, {
    minimumFractionDigits: 0,
  })} ج.م`;
}

export function formatDate(date: string) {
  return new Date(date).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
