/** Only same-site paths. Blocks open redirects such as //evil.example or /\evil.example. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !/^\/[^/\\]/.test(next) || /[\\\s]/.test(next)) return "/home";
  return next;
}
