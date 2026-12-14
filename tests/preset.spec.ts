import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { entryListProblem } from '@deepseek-ai/dsh-agent-preset-registry'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

interface Entry {
  id?: string
  name: string
  group?: boolean
  isolate?: Record<string, boolean>
  config?: unknown
}

const loadPatch = (path: string): Entry[] => {
  const raw = parseYaml(readFileSync(join(repoRoot, path), 'utf8')) as Array<{ insert: Entry[] }>
  expect(Array.isArray(raw)).toBe(true)
  return raw.flatMap((operation) => operation.insert)
}

describe('root patch', () => {
  it('inserts exactly one host row addressed by bare package name', () => {
    const rows = loadPatch('cordis.patch.yml')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: 'novel-write-engine', name: 'dsh-novel-write-engine' })
  })

  it('declares the host range up to the verified line and no further', () => {
    const manifest = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
      name: string
      version: string
      engines: { node: string; dsh: string }
    }
    // 0.2.20 release review: this assertion pinned the literal `0.2.19`, so
    // every release had to edit a test to ship — and a release that forgot it
    // failed the suite for a reason that has nothing to do with the preset. The
    // invariant is "a real package version", not "the version I saw last time".
    expect(manifest.name).toBe('dsh-novel-write-engine')
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/)
    // 0.2.21: the upper bound moved from `<0.3.0-0` to `<0.4.0-0` after the
    // 0.3.0 line was verified on a real host (docs/0.2.21-dsh-compat.md). The
    // invariant this test protects is unchanged: the range stops before the
    // first line nobody has run, so a host refuses the install instead of the
    // plugin failing at runtime. Verifying 0.4 means changing this line again.
    expect(manifest.engines).toEqual({
      node: '>=24.9.0',
      dsh: '>=0.2.1-rc.2 <0.4.0-0',
    })
  })

  it('declares both patch files in the manifest', () => {
    const manifest = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
      dsh: { bundle: { patch: string[] }; client: { platform: string } }
      files: string[]
    }
    expect(manifest.dsh.bundle.patch).toEqual([
      './cordis.patch.yml',
      './presets/novel-write-engine.patch.yml',
    ])
    expect(manifest.dsh.client.platform).toBe('web')
    for (const required of ['lib', 'rulepacks', 'briefs', 'skills', 'presets', 'cordis.patch.yml']) {
      expect(manifest.files, required).toContain(required)
    }
    expect(manifest.files).not.toContain('locale')
  })
})

describe('preset patch', () => {
  const rows = loadPatch('presets/novel-write-engine.patch.yml')

  it('registers one preset row with a stable identity', () => {
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: 'preset-novel-write-engine', name: '@deepseek-ai/dsh-agent-preset' })
    const config = rows[0]!.config as { id: string; name: string; order: number; plugins: Entry[] }
    expect(config.id).toBe('novel-write-engine')
    expect(config.name).toBe('网文工坊')
    expect(config.order).toBe(20)
    expect(config.plugins.length).toBeGreaterThanOrEqual(8)
    expect(entryListProblem(config.plugins)).toBeUndefined()
  })

  it('gives every nested row an id and keeps them unique', () => {
    const config = rows[0]!.config as { plugins: Entry[] }
    const ids = config.plugins.map((entry) => entry.id)
    expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)

    const nested = config.plugins.flatMap((entry) => (entry.group === true ? (entry.config as Entry[]) : []))
    expect(nested.length).toBeGreaterThan(0)
    for (const entry of nested) {
      expect(entry.id, entry.name).toBeTruthy()
      expect(entry.name.length).toBeGreaterThan(0)
    }
    for (const group of config.plugins.filter((entry) => entry.group === true)) {
      expect(group.name).toBe('cordis:group')
      expect(group.isolate).toBeDefined()
    }
  })

  it('keeps the delegation control tools in the preset', () => {
    const config = rows[0]!.config as { plugins: Entry[] }
    const delegation = config.plugins.find((entry) => entry.id === 'delegation')!
    const nested = delegation.config as Entry[]
    expect(nested.some((entry) => entry.id === 'tool-subagent-control')).toBe(true)
  })

  it('does not hand the novel session any filesystem-like capability', () => {
    const config = rows[0]!.config as { plugins: Entry[] }
    const names = JSON.stringify(config.plugins)
    for (const forbidden of [
      'tool-bash',
      'tool-pwsh',
      'tool-fs',
      'tool-fs-search',
      'tool-jobs',
      'tool-schedule',
      'tool-goal',
      'plan-mode',
      'plugin-manager',
      'workflow-ptc',
      'agent-instructions',
    ]) {
      expect(names, forbidden).not.toContain(forbidden)
    }
  })

  it('supplies every required plugin config, including the todo concurrency choice', () => {
    const config = rows[0]!.config as {
      plugins: Array<{ id: string; config?: Record<string, unknown> }>
    }
    const todo = config.plugins.find((entry) => entry.id === 'tool-todo')
    expect(todo?.config).toEqual({ allowParallelInProgress: false })
  })

  it('ships the persona text in the preset, not in code', () => {
    const config = rows[0]!.config as { plugins: Array<{ id: string; config?: { prefix?: string } }> }
    const persona = config.plugins.find((entry) => entry.id === 'persona')
    expect(persona?.config?.prefix).toContain('主笔')
    expect(persona?.config?.prefix).toContain('novel_status')
    expect(persona?.config?.prefix).toContain('novel_archive')
  })

  it('teaches strict JSON, serial writes and recovery in the persona', () => {
    const config = rows[0]!.config as { plugins: Entry[] }
    const persona = config.plugins.find((entry) => entry.id === 'persona')!
    const prefix = String((persona.config as { prefix?: string }).prefix ?? '')
    expect(prefix).toContain('严格 JSON')
    expect(prefix).toContain('一次只提交一个')
    expect(prefix).toContain('参数解析失败')
    expect(prefix).toContain('归档只带 state_delta')
    expect(prefix).not.toContain('也可以是 JSON 字符串')
  })
})
