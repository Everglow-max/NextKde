import QtQuick
import Quickshell
import qs.desktop.modules.common
import qs.desktop.modules.platform
import qs.desktop.modules.dock
import qs.desktop.modules.wallpaper
import "."

Scope {
    id: test
    readonly property var usage: ActivityUsageService
    property int step: 0
    property var originalBuffer
    property string originalSource

    function check(condition, description) {
        if (!condition) throw new Error(description)
    }

    FloatingWindow {
        visible: true
        implicitWidth: 64
        implicitHeight: 64
        WallpaperImageLayer {
            id: wallpaper
            anchors.fill: parent
            source: icon.source
            transition: "none"
        }
        AppIcon {
            id: icon
            anchors.fill: parent
            source: "data:image/svg+xml;utf8," + encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="red"/></svg>')
            opacityMultiplier: 0.94
        }
    }

    Timer {
        interval: 150
        running: true
        repeat: true
        onTriggered: {
            if (test.step === 0) {
                if (!wallpaper.ready || icon.imageStatus !== Image.Ready) return
                test.originalBuffer = wallpaper.currentImage
                test.originalSource = wallpaper.currentImage.source.toString()
                // Queue a second decode and return before its completion event.
                wallpaper.source = icon.source.replace("red", "blue")
                wallpaper.requestSource()
                test.check(wallpaper.nextImage.source.toString() !== "", "second decode not requested")
                wallpaper.source = icon.source
                wallpaper.requestSource()
                test.check(wallpaper.currentImage === test.originalBuffer && wallpaper.nextImage.source.toString() === "",
                    "cancelled wallpaper retained a second buffer")
                test.check(!test.usage.refreshTimer.running && DataClient.reads === 0, "hidden card polled")
                test.check(!icon.needsEffect && !icon.useLayers && icon.imageStatus === Image.Ready, "direct icon missing")
                const direct = icon.children[0].item
                test.check(Math.abs(direct.opacity - 0.94) < 0.001, "direct opacity ignored")
                icon.opacityMultiplier = 0.5
                test.check(icon.children[0].item === direct && Math.abs(direct.opacity - 0.5) < 0.001, "opacity reloaded icon")
                icon.saturation = 0
                test.check(icon.needsEffect, "grayscale bypassed shader")
                icon.saturation = 1
                icon.tintEnabled = 1
                test.check(icon.needsEffect, "tint bypassed shader")
                icon.tintEnabled = 0
                icon.recolorEnabled = true
                test.check(icon.needsEffect, "tray ink bypassed shader")
                icon.recolorEnabled = false
                WindowService.revision++
                AppearanceConfigService.hidden = false
            } else if (test.step === 1) {
                test.check(wallpaper.currentImage === test.originalBuffer
                    && wallpaper.currentImage.status === Image.Ready
                    && wallpaper.currentImage.source.toString() === test.originalSource
                    && wallpaper.nextImage.source.toString() === "",
                    "stale decode replaced current wallpaper")
                test.check(DataClient.reports === 1, "hidden card lost focus tracking")
                test.check(test.usage.ready && test.usage.refreshTimer.running && DataClient.reads === 1, "show did not catch up once")
                test.check(icon.imageStatus === Image.Ready && !icon.needsEffect, "direct icon not restored")
                DataClient.socket.connected = false
                DataClient.transportChanged(false)
            } else if (test.step === 2) {
                test.check(!test.usage.refreshTimer.running, "offline poll")
                DataClient.socket.connected = true
                DataClient.transportChanged(true)
            } else if (test.step === 3) {
                test.check(DataClient.reads === 2 && DataClient.reports === 2, "reconnect duplicated or lost work")
                test.check(test.usage.todayApps()[0].seconds === 2, "stale snapshot")
                AppearanceConfigService.hidden = true
                DataClient.socket.connected = false
                DataClient.transportChanged(false)
                DataClient.socket.connected = true
                DataClient.transportChanged(true)
            } else {
                test.check(!test.usage.refreshTimer.running && DataClient.reads === 2 && DataClient.reports === 3,
                    "hidden reconnect should only report foreground")
                console.log("DESKTOP_IDLE_PASS")
                Qt.quit()
            }
            test.step++
        }
    }
}
