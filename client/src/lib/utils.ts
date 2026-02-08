/**
 * Utility functions for the Lumen client, primarily CSS class merging
 * helpers used by Shadcn/ui components.
 */
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges class names using clsx and tailwind-merge to resolve Tailwind CSS conflicts.
 * @param inputs - Class values to merge (strings, arrays, objects, conditionals).
 * @returns A single merged class name string with Tailwind conflicts resolved.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
