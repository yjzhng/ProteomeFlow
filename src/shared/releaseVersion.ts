/** Compare stable and beta versions, ordering stable after every beta of the same version. */
export function isNewerRelease(a: string, b: string): boolean {
  const parse = (version: string): number[] => {
    const [core, suffix] = version.replace(/^v/, '').split('-')
    const [major = 0, minor = 0, patch = 0] = core.split('.').map((n) => parseInt(n, 10) || 0)
    const [stage, serial] = suffix?.split('.') ?? []
    const rank = !suffix ? 2 : stage === 'beta' ? 1 : 0
    return [major, minor, patch, rank, Number(serial) || 0]
  }
  const left = parse(a)
  const right = parse(b)
  const index = left.findIndex((part, i) => part !== right[i])
  return index !== -1 && left[index] > right[index]
}

export type Release = { tag: string; version: string; url: string }
export type ChannelResult = Release | null | { error: string }

export function updateSummary(current: string, stable?: ChannelResult, beta?: ChannelResult) {
  const available = (r?: ChannelResult) =>
    r && 'version' in r && isNewerRelease(r.version, current) ? r.version : null
  const standard = available(stable)
  const preview = available(beta)
  const checking = stable === undefined || beta === undefined
  const failed = (stable && 'error' in stable) || (beta && 'error' in beta)
  let summary = 'Up to date'
  if (checking) summary = 'Checking…'
  else if (standard) {
    const extra = preview && isNewerRelease(preview, standard) ? ', beta available' : ''
    summary = `Latest v${standard}${extra}, current v${current}`
  } else if (preview) summary = 'Beta available'
  else if (failed) summary = 'Couldn’t check — try again later'
  else if (!stable && !beta) summary = 'No releases available'
  return {
    checking,
    summary,
    latest: standard ?? preview,
    stableAvailable: !!standard,
    updateAvailable: !!(standard || preview)
  }
}
