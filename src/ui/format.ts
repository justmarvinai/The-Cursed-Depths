/** 65 becomes 1:05, 3700 becomes 1:01:40. */
export const clock = (seconds: number): string => {
  const two = (n: number): string => String(n).padStart(2, '0');
  const s = Math.floor(seconds);
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};
