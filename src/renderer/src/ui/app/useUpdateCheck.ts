import { useCallback, useEffect, useMemo, useState } from 'react'
import { updateSummary, type ChannelResult } from '../../../../shared/releaseVersion'

const REPO = 'yjzhng/ProteomeFlow'
export const REPO_URL = `https://github.com/${REPO}`
export const RELEASES_URL = `${REPO_URL}/releases`

export interface UpdateInfo {
  stable: ChannelResult | undefined
  beta: ChannelResult | undefined
  summary: string
  openAbout: () => void
  current: string
  /** null when no eligible release has been found */
  latest: string | null
  stableAvailable: boolean
  updateAvailable: boolean
  checking: boolean
  /** check again now (Settings → About → Updates) */
  check: () => void
  /** the in-app update: downloading / ready / failed, or why this copy can't update itself */
  install: InstallState
  /** download the selected release's installer */
  download: (version: string) => void
  /** quit, install it and start the new version */
  restart: () => void
}

export type InstallState = Awaited<ReturnType<typeof window.api.updateState>>

/** The main process's update state, kept current. */
function useInstallState(): InstallState {
  const [install, setInstall] = useState<InstallState>({ phase: 'idle' })
  useEffect(() => {
    const api = window.api
    if (!api?.updateState) return
    let live = true
    api.updateState().then(
      (s) => live && setInstall(s),
      () => undefined // no updater in this window (the screenshot harness)
    )
    const off = api.onUpdateState((s) => setInstall(s))
    return () => {
      live = false
      off()
    }
  }, [])
  return install
}

export function useUpdateCheck(openAbout: () => void): UpdateInfo {
  const current = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0'
  const [stable, setStable] = useState<ChannelResult>()
  const [beta, setBeta] = useState<ChannelResult>()
  const [run, setRun] = useState(0)
  useEffect(() => {
    let cancelled = false
    async function load(preview: boolean) {
      let result: ChannelResult
      try {
        result = await window.api.latestRelease(preview)
      } catch {
        result = { error: 'Check failed' }
      }
      if (!cancelled) (preview ? setBeta : setStable)(result)
    }
    void load(false)
    void load(true)
    return () => {
      cancelled = true
    }
  }, [run])
  const check = useCallback(() => {
    setStable(undefined)
    setBeta(undefined)
    setRun((n) => n + 1)
  }, [])
  const install = useInstallState()
  const download = useCallback((version: string) => void window.api.downloadUpdate(version), [])
  const restart = useCallback(() => void window.api?.installUpdate?.(), [])
  return useMemo(
    () => ({
      stable,
      beta,
      current,
      ...updateSummary(current, stable, beta),
      check,
      install,
      download,
      restart,
      openAbout
    }),
    [stable, beta, current, check, install, download, restart, openAbout]
  )
}
