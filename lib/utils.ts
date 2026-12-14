import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind CSS class names cleanly while resolving utility conflicts.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats integer counts consistently with US locale thousands separators.
 */
export function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}
