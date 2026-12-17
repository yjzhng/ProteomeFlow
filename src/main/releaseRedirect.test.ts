import { updateSummary } from '../shared/releaseVersion'
import { expect, it } from 'vitest'
import { confirmRelease, newestBeta, parseReleaseRedirect } from './releaseRedirect'

const releases = 'https://github.com/yjzhng/ProteomeFlow/releases'

it('recognises a repository with only prereleases', () => {
  expect(parseReleaseRedirect(releases, releases)).toBeNull()
})

it('returns the stable release for the updater', () => {
  const url = releases + '/tag/v1.0.0'
  expect(parseReleaseRedirect(url, releases)).toEqual({ tag: 'v1.0.0', version: '1.0.0', url })
})

it.each(['https://github.com/login', releases + '/tag/v1.0.0-beta.2'])(
  'rejects unexpected redirects to %s',
  (url) => expect(() => parseReleaseRedirect(url, releases)).toThrow()
)

const entry = (tag_name: string) => ({ tag_name, draft: false, assets: [{ name: tag_name }] })

it('keeps the latest beta visible even after stable ships', () => {
  const versions = ['v1.0.0-beta.10', 'v1.0.0-beta.2', 'v0.9.0'].map(entry)
  expect(newestBeta(versions, releases)?.version).toBe('1.0.0-beta.10')
  versions.push(entry('v1.0.0-rc.1'))
  expect(newestBeta(versions, releases)?.version).toBe('1.0.0-beta.10')
  versions.push(entry('v1.0.0'))
  expect(newestBeta(versions, releases)?.version).toBe('1.0.0-beta.10')
})

it('skips drafts, unknown tags and missing platform installers', () => {
  const entries = [
    { ...entry('v3.0.0-beta.1'), draft: true },
    entry('v2.0.0-nightly.1'),
    { ...entry('v1.1.0-beta.1'), assets: [] }
  ]
  expect(newestBeta(entries, releases, (v) => 'v' + v)).toBeNull()
})

const stable = parseReleaseRedirect(releases + '/tag/v1.0.1', releases)!
const beta = newestBeta([entry('v1.0.2-beta.1')], releases)!
it('summarises both channels relative to the installed version', () => {
  expect(updateSummary('1.0.0', stable, beta).summary).toBe(
    'Latest v1.0.1, beta available, current v1.0.0'
  )
  expect(updateSummary('1.0.1', stable, beta).summary).toBe('Beta available')
  expect(updateSummary(beta.version, stable, beta).summary).toBe('Up to date')
  expect(updateSummary('1.0.0', stable, null).summary).toBe('Latest v1.0.1, current v1.0.0')
  expect(updateSummary('1.0.0', null, null).summary).toBe('No releases available')
  expect(updateSummary('1.0.0', stable, { error: 'rate limited' }).updateAvailable).toBe(true)
  expect(updateSummary('1.0.0', null, { error: 'offline' }).summary).toContain('Couldn’t check')
})
it('only accepts the exact release selected by the user', () => {
  for (const selected of [stable, beta])
    expect(confirmRelease(selected.version, selected)).toBe(selected)
  expect(() => confirmRelease(beta.version, stable)).toThrow()
  expect(() => confirmRelease(stable.version, beta)).toThrow()
  expect(() => confirmRelease('1.0.0', stable)).toThrow()
  expect(() => confirmRelease(beta.version, null)).toThrow()
})

it('distinguishes stable notifications from beta-only updates', () => {
  expect(updateSummary('1.0.0', stable, beta).stableAvailable).toBe(true)
  expect(updateSummary('1.0.0', stable, null).stableAvailable).toBe(true)
  expect(updateSummary('1.0.1', stable, beta)).toMatchObject({
    stableAvailable: false,
    updateAvailable: true,
    summary: 'Beta available'
  })
  expect(updateSummary(beta.version, stable, beta).stableAvailable).toBe(false)
})
