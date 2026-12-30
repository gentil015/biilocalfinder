/** Speaking again replaces what was spoken before; what the person typed stays. */
export function withSpoken(typed: string, before: string, spoken: string, max: number): string {
  const text = before && typed.includes(before) ? typed.replace(before, () => spoken) : [typed.trim(), spoken].filter(Boolean).join(' ');
  return text.slice(0, max);
}
