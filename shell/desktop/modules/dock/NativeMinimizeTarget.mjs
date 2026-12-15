// KWin UUIDs, never WindowService's synthetic window-N action handles.
export function windowKey(value) {
    const id = String(value || "");
    const start = id.startsWith("{") ? 1 : 0;
    const end = id.endsWith("}") ? id.length - 1 : id.length;
    return id.slice(start, end).toLowerCase();
}

function appKey(value) {
    let name = String(value || "").trim().toLowerCase();
    if (name.endsWith(".desktop")) name = name.slice(0, -8);
    return /\s/.test(name) ? name.replace(/\s+/g, "-") : name;
}

// One short-lived index per geometry snapshot. The first matching slot wins,
// including when desktop and raw application IDs match different launchers.
export function indexTargets(entries, records) {
    const windows = new Map();
    const groups = new Map();
    const identities = new Map();
    for (let i = 0; i < entries.length; ++i) {
        const entry = entries[i];
        if (entry.target.windowId) {
            const key = windowKey(entry.target.windowId);
            if (key && !windows.has(key)) windows.set(key, entry);
        } else {
            const key = appKey(entry.target.appId);
            if (key && !groups.has(key)) groups.set(key, i);
        }
    }
    if (groups.size) {
        for (const record of records) {
            const key = windowKey(record.handleId);
            if (key && !windows.has(key) && !identities.has(key))
                identities.set(key, record.identity);
        }
    }
    return { entries, windows, groups, identities };
}

export function selectTarget(index, windowId, appIds) {
    const key = windowKey(windowId);
    const exact = index.windows.get(key);
    if (exact) return exact;
    if (!index.groups.size) return null;

    let first = index.entries.length;
    for (const app of appIds) {
        const position = index.groups.get(appKey(app));
        if (position !== undefined && position < first) first = position;
    }
    const identity = index.identities.get(key);
    if (identity && first > 0) {
        const desktop = index.groups.get(appKey(identity.desktopId));
        if (desktop !== undefined && desktop < first) first = desktop;
        if (identity.rawAppId && identity.rawAppId !== appIds[0]) {
            const raw = index.groups.get(appKey(identity.rawAppId));
            if (raw !== undefined && raw < first) first = raw;
        }
    }
    return index.entries[first] || null;
}

export function surfaceRect(target, originX, originY, surfaceWidth, surfaceHeight) {
    const values = [target.x, target.y, target.width, target.height, originX, originY];
    if (!values.every(Number.isFinite) || target.width < 1 || target.height < 1)
        return null;
    // Plasma's protocol takes integer surface-local logical coordinates.
    // Do not add output offsets twice or multiply by the output pixel scale.
    let left = Math.floor(target.x - originX);
    let top = Math.floor(target.y - originY);
    const right = Math.ceil(target.x - originX + target.width);
    const bottom = Math.ceil(target.y - originY + target.height);
    let width = right - left;
    let height = bottom - top;
    // KOS slides its auto-hidden glass beyond a permanently mapped surface.
    // Retain the icon's along-edge slot, clipping its outward extent to the
    // surface edge. In particular a left Dock must not wrap unsigned x or
    // lose its target and fall back to the cursor while hidden.
    if (Number.isFinite(surfaceWidth) && surfaceWidth >= 1) {
        left = Math.max(0, Math.min(left, Math.floor(surfaceWidth) - 1));
        width = Math.max(1, Math.min(right, Math.floor(surfaceWidth)) - left);
    }
    if (Number.isFinite(surfaceHeight) && surfaceHeight >= 1) {
        top = Math.max(0, Math.min(top, Math.floor(surfaceHeight) - 1));
        height = Math.max(1, Math.min(bottom, Math.floor(surfaceHeight)) - top);
    }
    if (left < 0 || top < 0)
        return null;
    return { x: left, y: top, width, height };
}
