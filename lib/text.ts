/**
 * Trim `text` down to `charLimit` characters.
 *
 * Uses code-point-aware slicing (`[...text]`) rather than `String.prototype.slice`,
 * since Korean output can contain surrogate pairs or combining marks that a
 * naive slice would cut in half.
 */
export function trimToCharLimit(text: string, charLimit: number): string {
  const characters = [...text];
  if (characters.length <= charLimit) return text;
  return characters.slice(0, charLimit).join("");
}
