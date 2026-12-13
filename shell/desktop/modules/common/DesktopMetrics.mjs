// Headroom is (MemTotal - used) / MemTotal, not a measurement of stalls.
// Use separate recovery thresholds so a single boundary doesn't cause churn.
export function memoryMode(previous, used, total) {
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(used)
            || used < 0 || used > total)
        return "normal"
    const available = (total - used) / total
    if (available <= 0.05 || (previous === "critical" && available < 0.09))
        return "critical"
    if (available <= 0.12 || (previous !== "normal" && available < 0.18))
        return "low"
    return "normal"
}

// Charts only consume values. Avoid building three arrays of {time, value}
// objects and mapping those into another three arrays every ten seconds.
export function chartValues(history, now) {
    const values = { memory: [], cpu: [], frequency: [] }
    const cutoff = now - 3600000
    if (!Array.isArray(history))
        return values
    for (const sample of history) {
        const at = Number(sample?.at)
        if (!Number.isFinite(at) || at < cutoff || at > now)
            continue
        const memory = Number(sample.memory)
        const cpu = Number(sample.cpu)
        const frequency = Number(sample.frequencyMhz)
        if (memory >= 0 && memory <= 1)
            values.memory.push(memory)
        if (cpu >= 0 && cpu <= 1)
            values.cpu.push(cpu)
        if (Number.isFinite(frequency) && frequency >= 0)
            values.frequency.push(frequency)
    }
    return values
}
