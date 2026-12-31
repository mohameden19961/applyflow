/** Where to go after signing in. Only paths inside the app are accepted. */
export function safeNext(value: string | null) {
  return value && /^\/(?![/\\])/.test(value) ? value : '/';
}
