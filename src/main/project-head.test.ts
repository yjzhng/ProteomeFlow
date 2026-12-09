/** Reading a project file's header without reading the file whole, gzipped or plain, and Fix's
 *  backup copy beside it. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { gzipSync } from 'zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Handler = (evt: unknown, ...args: unknown[]) => Promise<unknown>
const handlers: Record<string, Handler> = {}
const { showOpenDialog, showSaveDialog } = vi.hoisted(() => ({
  showOpenDialog: vi.fn(),
  showSaveDialog: vi.fn()
}))
vi.mock('electron', () => ({
  app: { getPath: () => tmpdir(), on: () => {}, whenReady: () => Promise.resolve() },
  dialog: { showOpenDialog, showSaveDialog },
  shell: {},
  ipcMain: { handle: (ch: string, fn: Handler) => void (handlers[ch] = fn) }
}))
const { readProjectHead, registerFileIo } = await import('./file-io')
registerFileIo()

const HEAD = '{"format":"omicexplorer-project","version":3,"appVersion":"0.3.6","name":"P"'
const big = (): string => `${HEAD},"pad":"${'x'.repeat(2_000_000)}"}`

let dir = ''
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'oe-head-'))))
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('project file head', () => {
  it('reads the start of a gzipped project, and of a plain one', async () => {
    writeFileSync(join(dir, 'a.proteomeflow'), gzipSync(big()))
    writeFileSync(join(dir, 'b.proteomeflow'), big())
    for (const f of ['a', 'b']) {
      const head = await readProjectHead(join(dir, `${f}.proteomeflow`))
      expect(head.startsWith(HEAD)).toBe(true)
      expect(head.length).toBe(1500)
    }
  })

  it('gives null for a file that is missing, not failing the rest', async () => {
    writeFileSync(join(dir, 'a.proteomeflow'), HEAD)
    const heads = (await handlers['proj:heads']({}, [
      join(dir, 'a.proteomeflow'),
      join(dir, 'gone.proteomeflow')
    ])) as Record<string, string | null>
    expect(heads[join(dir, 'a.proteomeflow')]).toBe(HEAD)
    expect(heads[join(dir, 'gone.proteomeflow')]).toBeNull()
  })

  it.each(['proteomeflow', 'omicexplorer'])(
    'backs up a .%s project without overwriting earlier backups',
    async (ext) => {
      const p = join(dir, `P.${ext}`)
      writeFileSync(p, 'old')
      const first = (await handlers['proj:backup']({}, p, '0.3.4')) as string
      const second = (await handlers['proj:backup']({}, p, '0.3.4')) as string
      expect(first).toBe(join(dir, `P.v0.3.4.${ext}.bak`))
      expect(second).toBe(join(dir, `P.v0.3.4.${ext} (2).bak`))
      expect(readFileSync(first, 'utf8')).toBe('old')
      expect(existsSync(p)).toBe(true)
    }
  )
})

describe('project file dialogs', () => {
  it.each([
    ['proj:open', 'proteomeflow', 'omicexplorer'],
    ['tpl:open', 'proteomeflow-template', 'omicexplorer-template']
  ])(
    'lets %s pick a legacy file alongside the current extension',
    async (channel, current, legacy) => {
      const path = join(dir, `P.${legacy}`)
      const content = JSON.stringify({
        format: channel === 'tpl:open' ? 'omicexplorer-template' : 'omicexplorer-project',
        name: 'P'
      })
      writeFileSync(path, content)
      showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths: [path] })

      await expect(handlers[channel]({})).resolves.toEqual({ path, content })
      expect(showOpenDialog).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filters: expect.arrayContaining([
            expect.objectContaining({ extensions: [current, legacy] })
          ])
        })
      )
    }
  )

  it('uses the new extension for Save As, including when given a legacy name', async () => {
    const path = join(dir, 'P')
    showSaveDialog.mockResolvedValueOnce({ canceled: false, filePath: path })

    await expect(handlers['proj:pickSavePath']({}, 'P.omicexplorer')).resolves.toBe(
      join(dir, 'P.proteomeflow')
    )
    expect(showSaveDialog).toHaveBeenLastCalledWith(
      expect.objectContaining({ defaultPath: 'P.proteomeflow' })
    )
  })

  it('copies project data when Save As changes the extension but not the basename', async () => {
    const from = join(dir, 'P_data')
    const copy = join(dir, 'P_data (2)')
    mkdirSync(from)
    writeFileSync(join(from, 'matrix.csv'), 'input')

    await expect(
      handlers['layout:applyDirOps']({}, [{ from, to: from, mode: 'copy', unique: true }])
    ).resolves.toEqual([{ from, to: copy, ok: true }])
    expect(readFileSync(join(copy, 'matrix.csv'), 'utf8')).toBe('input')
    expect(readFileSync(join(from, 'matrix.csv'), 'utf8')).toBe('input')
  })
})
