import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 0.2.21: the plugin's declaration to the host is part of its contract.
 *
 * DSH 0.3.0 refuses to install a plugin whose `engines.dsh` does not admit the
 * running version, so a stale upper bound is not a warning — it makes the
 * package uninstallable on npm's `latest`, with no code change of its own. The
 * 0.2.20 range ended at `<0.3.0-0` and the plugin stayed uninstallable on
 * 0.3.0-rc.2 until this release.
 *
 * These assertions are deliberately literal: verifying a new DSH line means
 * editing this file, `scripts/check-docs.mjs` and
 * `docs/0.2.21-dsh-compat.md` together, which is exactly the review the range
 * deserves.
 */
const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'package.json'), 'utf8')) as {
  version: string
  engines: Record<string, string>
  peerDependencies: Record<string, string>
  dsh: {
    bundle: { patch: string[] }
    client: { platform: string; inject: string[]; external: string[] }
  }
}

describe('0.2.21 DSH compatibility contract', () => {
  it('admits both the 0.2 and 0.3 host lines and stops before 0.4', () => {
    expect(manifest.engines.dsh).toBe('>=0.2.1-rc.2 <0.4.0-0')
    // The lower bound is what 0.2.1-rc.2 shipped against; the upper bound is the
    // first line nobody has verified. `<0.4.0-0` keeps every 0.3 prerelease in.
    expect(manifest.engines.dsh).toContain('<0.4.0-0')
    expect(manifest.engines.dsh).toContain('>=0.2.1-rc.2')
  })

  it('keeps every host package peer range open to 0.3.x without dropping 0.2.x', () => {
    for (const name of [
      '@deepseek-ai/dsh-tools',
      '@deepseek-ai/dsh-client-ui-layout',
      '@deepseek-ai/dsh-client-ui-renderer',
      '@deepseek-ai/dsh-client-ui-slots',
      '@deepseek-ai/dsh-skill',
    ]) {
      const range = manifest.peerDependencies[name] ?? ''
      expect(range, `${name} dropped 0.3.x`).toContain('^0.3.0-rc.1')
      expect(range, `${name} dropped 0.2.x`).toContain('^0.2.1-rc.1')
    }
  })

  it('still declares the client surfaces the shell must provide', () => {
    // The panel is a sidebar entry plus a main page; both slots exist in the
    // 0.2 and 0.3 shells and are the only two the plugin registers.
    expect(manifest.dsh.client.platform).toBe('web')
    expect(manifest.dsh.client.inject).toContain('@deepseek-ai/dsh-client-ui-sidebar')
    expect(manifest.dsh.client.inject).toContain('@deepseek-ai/dsh-client-ui-layout')
    expect(manifest.dsh.client.external).toEqual(['react', 'react/jsx-runtime', 'react-dom'])
  })

  it('ships the host layer and the preset layer as separate patches', () => {
    expect(manifest.dsh.bundle.patch).toEqual([
      './cordis.patch.yml',
      './presets/novel-write-engine.patch.yml',
    ])
  })
})

describe('0.2.21: the lockfile records the same host peers', () => {
  it('keeps pnpm-lock.yaml importers in step with package.json', async () => {
    // `pnpm install --frozen-lockfile` fails when a peer range changes without
    // a lockfile refresh, and that is the first step of every CI job. Widening
    // the host peers in 0.2.21 broke CI exactly this way: the run never started
    // a test, it died in install. This assertion turns the same mistake into a
    // local red instead of a dead release.
    const { parse } = await import('yaml')
    const lock = parse(readFileSync(join(import.meta.dirname, '..', 'pnpm-lock.yaml'), 'utf8')) as {
      importers: Record<string, { dependencies?: Record<string, { specifier: string }> }>
    }
    const importer = lock.importers['.']
    expect(importer).toBeDefined()
    for (const [name, range] of Object.entries(manifest.peerDependencies)) {
      const entry = importer!.dependencies?.[name]
      // Some peers are provided by the host and never installed locally; only
      // the ones the lockfile records are compared.
      if (entry === undefined) continue
      expect(`${name}: ${entry.specifier}`, `pnpm-lock.yaml is stale for ${name}`).toBe(`${name}: ${range}`)
    }
  })
})
