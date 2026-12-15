import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { stageIcons } from "../notification-history/stage-icons.mjs";

const dir = mkdtempSync(join(tmpdir(), "nextkde-idle-"));
const modules = join(dir, "desktop/modules");
function singleton(group, name, body) {
    const path = join(modules, group);
    mkdirSync(path, { recursive: true });
    if (!existsSync(join(path, "qmldir")))
        writeFileSync(join(path, "qmldir"), `module qs.desktop.modules.${group}\n`);
    appendFileSync(join(path, "qmldir"), `singleton ${name} 1.0 ${name}.qml\n`);
    writeFileSync(join(path, name + ".qml"), "pragma Singleton\nimport QtQuick\nQtObject {\n" + body + "\n}\n");
}

try {
    stageIcons(dir);
    copyFileSync(new URL("shell.qml", import.meta.url), join(dir, "shell.qml"));
    copyFileSync(new URL("../../shell/desktop/modules/deskcenter/ActivityUsageService.qml", import.meta.url),
        join(dir, "ActivityUsageService.qml"));
    writeFileSync(join(dir, "qmldir"), "singleton ActivityUsageService 1.0 ActivityUsageService.qml\n");
    singleton("common", "AppearanceConfigService", `
        property bool hidden: true
        function isDeskCenterWidgetHidden(id) { return id === "activity" && hidden }
    `);
    singleton("dock", "WindowService", `
        property string activeWindowId: "editor"
        property int revision: 0
        function windowById(id) { return { identity: { desktopId: id, name: id } } }
    `);
    singleton("wallpaper", "WallpaperPreviewService", `
        property bool active: false
        property int direction: 1
    `);
    singleton("wallpaper", "WallpaperService", "property real transitionSeed: 0");
    copyFileSync(new URL("../../shell/desktop/modules/wallpaper/WallpaperImageLayer.qml", import.meta.url),
        join(modules, "wallpaper/WallpaperImageLayer.qml"));
    appendFileSync(join(modules, "wallpaper/qmldir"), "WallpaperImageLayer 1.0 WallpaperImageLayer.qml\n");
    mkdirSync(join(dir, "Kos/Ui/foundation"), { recursive: true });
    copyFileSync(new URL("../../shared/qml/foundation/WallpaperCatalog.js", import.meta.url),
        join(dir, "Kos/Ui/foundation/WallpaperCatalog.js"));
    singleton("platform", "DataClient", `
        signal transportChanged(bool connected)
        property QtObject socket: QtObject { property bool connected: true }
        property int reads: 0
        property int reports: 0
        function request(operation, args, done) {
            if (operation === "activity.snapshot") {
                reads++
                done({ ok: true, result: { activity: { todayApps: { editor: { seconds: reads } } } } })
            } else if (operation === "activity.active-app" && args.appID === "editor") {
                reports++
            }
        }
    `);
    const result = spawnSync(process.argv[2] || "quickshell", ["-p", dir], {
        timeout: 8000, encoding: "utf8",
        env: { ...process.env, QT_QPA_PLATFORM: "offscreen", QT_QUICK_BACKEND: "software",
            XDG_CONFIG_HOME: join(dir, "config"), XDG_DATA_HOME: join(dir, "data") }
    });
    const log = result.stdout + result.stderr;
    assert.equal(result.status, 0, log);
    assert.doesNotMatch(log, /TypeError|ReferenceError|Binding loop|Error:|Failed to load|Cannot assign|Unable to assign/);
    assert.match(log, /DESKTOP_IDLE_PASS/);
    console.log("Snapshot demand, direct icon opacity and wallpaper cancellation passed.");
} finally {
    rmSync(dir, { recursive: true, force: true });
}
