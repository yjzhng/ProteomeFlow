/** Compare app versions, including the beta and RC suffixes used by release automation. */
export function isNewerRelease(a: string, b: string): boolean {
  const parse = (version: string): number[] => {
    const [core, suffix] = version.replace(/^v/, '').split('-')
    const [major = 0, minor = 0, patch = 0] = core.split('.').map((n) => parseInt(n, 10) || 0)
    const [stage, serial] = suffix?.split('.') ?? []
    const rank = !suffix ? 3 : stage === 'rc' ? 2 : stage === 'beta' ? 1 : 0
    return [major, minor, patch, rank, Number(serial) || 0]
  }
  const left = parse(a)
  const right = parse(b)
  const index = left.findIndex((part, i) => part !== right[i])
  return index !== -1 && left[index] > right[index]
}
