/** "CHANGES" / "high" → "Changes" / "High", for labels stored in another case. */
export const sentenceCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
