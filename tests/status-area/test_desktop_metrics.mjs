import assert from 'node:assert/strict'
import { chartValues, memoryMode } from '../../shell/desktop/modules/common/DesktopMetrics.mjs'

// Drive both boundaries in both directions, including pressure oscillations.
let mode = 'normal'
for (const [available, expected] of [
    [30, 'normal'], [13, 'normal'], [12, 'low'], [13, 'low'],
    [5, 'critical'], [8, 'critical'], [9, 'low'], [17, 'low'],
    [18, 'normal'], [0, 'critical'], [100, 'normal'],
]) {
    mode = memoryMode(mode, 100 - available, 100)
    assert.equal(mode, expected, `available: ${available}%`)
}
for (const [used, total] of [[0, 0], [-1, 1], [2, 1], [NaN, 1], [1, Infinity]])
    assert.equal(memoryMode('critical', used, total), 'normal')

const now = 8000000
const empty = { cpu: [], memory: [], frequency: [] }
assert.deepEqual(chartValues(null, now), empty)
assert.deepEqual(chartValues([
    null, { at: now - 3600001, cpu: 0.5 }, { at: now + 1, memory: 0.5 },
    { at: now - 3600000, cpu: 0, memory: 1, frequencyMhz: 4200 },
    { at: now, cpu: 2, memory: 0.3, frequencyMhz: -1 },
    { at: now, cpu: 0.7, memory: -1, frequencyMhz: Infinity },
], now), { memory: [1, 0.3], cpu: [0, 0.7], frequency: [4200] })
const samples = Array.from({ length: 360 }, (_, i) => ({ at: now - i * 10000, cpu: 0.2 }))
assert.equal(chartValues(samples, now).cpu.length, 360)
assert.deepEqual(chartValues(samples, now + 3600001), empty)
