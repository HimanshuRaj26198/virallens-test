type ClassValue = string | false | null | undefined;

// Joins conditional class names. Variants are defined once per component, so we don't need
// a class-merging library to resolve conflicts.
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}
