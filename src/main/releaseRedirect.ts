import { isNewerRelease } from '../shared/releaseVersion'

/** GitHub redirects /latest to the release list when there is no stable release. */
export function parseReleaseRedirect(url: string, releases: string) {
  if (url === releases || url === releases + '/') return null
  const prefix = releases + '/tag/'
  if (!url.startsWith(prefix) || !/^v?\d+\.\d+\.\d+$/.test(url.slice(prefix.length)))
    throw new Error('Unexpected GitHub release redirect.')
  const tag = url.slice(prefix.length)
  return { tag, version: tag.replace(/^v/, ''), url }
}

interface PublishedRelease {
  tag_name: string
  draft: boolean
  assets: { name: string }[]
}

/** Release dates can be out of version order, and installers arrive after the tag. */
export function newestBeta(
  entries: PublishedRelease[],
  releases: string,
  installer?: (version: string) => string
) {
  let best: ReturnType<typeof parseReleaseRedirect> = null
  for (const { tag_name: tag, draft, assets } of entries) {
    if (draft || !/^v?\d+\.\d+\.\d+-beta\.\d+$/.test(tag)) continue
    const version = tag.replace(/^v/, '')
    if (installer && !assets.some((a) => a.name === installer(version))) continue
    if (!best || isNewerRelease(version, best.version))
      best = { tag, version, url: releases + '/tag/' + tag }
  }
  return best
}

/** Never substitute a different version if a release changes after the user clicks. */
export function confirmRelease(
  requested: string,
  result: import('../shared/releaseVersion').ChannelResult
) {
  if (result && 'error' in result) throw new Error(result.error)
  if (!result || result.version !== requested) throw new Error('The release changed. Check again.')
  return result
}
