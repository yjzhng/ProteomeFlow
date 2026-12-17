import { StatusNote } from '../ui/controls/StatusNote'
import { isNewerRelease } from '../../../shared/releaseVersion'
import type { UpdateInfo } from '../ui/app/useUpdateCheck'
import { IconGitHub } from './IconGitHub'
import { styles } from './styles'

export function ReleaseVersions({ update }: { update: UpdateInfo }) {
  const { install, current } = update
  const busy = install.phase === 'downloading' || install.phase === 'ready'
  return (
    <div style={{ marginTop: 12 }}>
      {(['stable', 'beta'] as const).map((channel) => {
        const result = update[channel]
        const release = result && 'version' in result ? result : null
        const name = channel === 'stable' ? 'Stable' : 'Beta'
        const version = release?.version
        let action: React.ReactNode = null
        if (version && release) {
          if (version === current) action = 'Installed'
          else if (!isNewerRelease(version, current)) action = 'Older than installed'
          else if (busy) {
            if (install.version === version)
              action = install.phase === 'ready' ? 'Ready' : 'Downloading…'
          } else if (install.unsupported) {
            action = (
              <a href={release.url} target="_blank" rel="noreferrer" style={styles.aboutLink}>
                Download
              </a>
            )
          } else {
            action = (
              <button
                style={{ ...styles.updatePrimary, marginLeft: 0 }}
                aria-label={`Update now to ${name} v${version}`}
                onClick={() => update.download(version)}
              >
                Update now
              </button>
            )
          }
        }
        return (
          <div
            key={channel}
            style={{
              ...styles.silenceRow,
              cursor: 'default',
              marginTop: 0,
              padding: '10px 0',
              display: 'grid',
              gridTemplateColumns: '48px minmax(0,1fr) auto'
            }}
          >
            <strong>{name}</strong>
            <span
              style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 10px' }}
            >
              {release ? (
                <>
                  v{version}
                  <a
                    href={release.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`View release v${version} on GitHub`}
                    style={{
                      ...styles.aboutLink,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      textDecoration: 'none'
                    }}
                  >
                    <IconGitHub /> View release
                  </a>
                </>
              ) : result === undefined ? (
                'Checking…'
              ) : result === null ? (
                'None published'
              ) : (
                'Check failed'
              )}
            </span>
            <span>{action}</span>
          </div>
        )
      })}
    </div>
  )
}

export function UpdateStatus({ update }: { update: UpdateInfo }) {
  const { install } = update
  if (install.phase === 'downloading')
    return (
      <span style={{ ...styles.aboutUpdate, flexWrap: 'wrap' }}>
        Downloading v{install.version}…
        <span style={styles.updateBar}>
          <span style={{ ...styles.updateBarFill, width: `${install.percent ?? 0}%` }} />
        </span>
        <span style={styles.aboutMuted}>{install.percent ?? 0}%</span>
      </span>
    )
  if (install.phase === 'ready')
    return (
      <span style={styles.aboutUpdate}>
        <span style={styles.aboutDot} /> v{install.version} is ready
        <button style={styles.updatePrimary} onClick={update.restart}>
          Restart to update
        </button>
      </span>
    )
  if (!update.checking && install.phase === 'error') {
    const failed = [update.stable, update.beta].find(
      (r) => r && 'version' in r && r.version === install.version
    )
    return (
      <span style={styles.aboutMuted}>
        Update failed: {install.message}{' '}
        {failed && 'url' in failed && (
          <a href={failed.url} target="_blank" rel="noreferrer" style={styles.aboutLink}>
            Download it instead
          </a>
        )}
      </span>
    )
  }
  return (
    <span role="status" style={styles.aboutMuted}>
      {update.checking ? (
        <StatusNote kind="progress" inline style={styles.aboutMuted}>
          {update.summary}
        </StatusNote>
      ) : (
        update.summary
      )}
    </span>
  )
}

export function UpdateTag({ update }: { update: UpdateInfo }) {
  const { install } = update
  const label =
    install.phase === 'downloading'
      ? `Downloading v${install.version} · ${install.percent ?? 0}%`
      : install.phase === 'ready'
        ? `Restart to update · v${install.version}`
        : install.phase === 'error'
          ? 'Update failed · view options'
          : `Update available · v${update.latest}`
  return (
    <button
      style={{ ...styles.homeUpdateTag, ...styles.homeUpdateButton }}
      onClick={install.phase === 'ready' ? update.restart : update.openAbout}
      title={
        install.phase === 'ready'
          ? 'Quit, install the selected update and reopen'
          : 'View updates in About'
      }
    >
      {label}
    </button>
  )
}
