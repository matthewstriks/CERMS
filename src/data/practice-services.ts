/** Live factories are unchanged unless the isolated training entry installs a resolver. */
let resolver: ((name: string, args: unknown[]) => unknown) | null = null
export function installPracticeServices(resolve: NonNullable<typeof resolver>) {
  if (resolver) throw Error('Practice services are already installed.')
  resolver = resolve
}
export const isPracticeSession = () => resolver !== null
export function practiceService(name: string, args: unknown[]): unknown {
  return resolver?.(name, args)
}
