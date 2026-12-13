pragma Singleton

import QtQuick
import "DesktopMetrics.mjs" as DesktopMetrics
import qs.desktop.modules.platform

// The Bar thermal indicator, Dock temperature page and DeskCenter system card
// all consume the kos-data-service metrics snapshot through this singleton,
// so no QML surface polls /proc or /sys and their values cannot drift apart.
// The Go service owns sampling, history and sensor enumeration; this file only
// reads the atomic snapshot and reformats it for the three views.
QtObject {
    id: service

    property bool ready: false
    property real currentMilliC: -1
    property real maximum5MinuteMilliC: -1
    // Compatibility aliases for out-of-tree/older consumers. New UI should
    // use the explicit package-current and five-minute-maximum names.
    readonly property real averageMilliC: currentMilliC
    readonly property real maximumMilliC: maximum5MinuteMilliC
    property real cpuUsage: 0
    property real cpuFrequencyMhz: 0
    property real memoryUsedBytes: 0
    property real memoryTotalBytes: 0
    property real diskUsedBytes: 0
    property real diskTotalBytes: 0
    property var sensors: []
    property var memoryHistoryValues: []
    property var cpuHistoryValues: []
    property var frequencyHistoryValues: []
    property string memoryMode: "normal"
    readonly property bool lowMemory: memoryMode !== "normal"
    readonly property bool criticalMemory: memoryMode === "critical"

    // Keep the same ten-second cadence as the service sampler with a little
    // slack so the reloads never synchronize with its writes. The bar's
    // temperature readout is always visible, so there is no idle gate here —
    // only the transport gate, which stops dead-service queue churn.
    property Timer refreshTimer: Timer {
        interval: 10000
        repeat: true
        running: DataClient.socket.connected
        triggeredOnStart: true
        onTriggered: service.reload()
    }

    function reload() {
        DataClient.request("metrics.snapshot", {}, function(response) {
            if (response.ok) {
                const metrics = response.result?.metrics ?? response.result ?? {}
                currentMilliC = Number(metrics.currentMilliC
                    ?? metrics.averageMilliC ?? -1)
                maximum5MinuteMilliC = Number(metrics.maximum5MinuteMilliC
                    ?? metrics.maximumMilliC ?? -1)
                cpuUsage = Number(metrics.cpu ?? 0)
                cpuFrequencyMhz = Number(metrics.frequencyMhz ?? 0)
                memoryUsedBytes = Number(metrics.memoryUsedBytes ?? 0)
                memoryTotalBytes = Number(metrics.memoryTotalBytes ?? 0)
                diskUsedBytes = Number(metrics.diskUsedBytes ?? 0)
                diskTotalBytes = Number(metrics.diskTotalBytes ?? 0)
                sensors = Array.isArray(metrics.sensors) ? metrics.sensors : []
                memoryMode = DesktopMetrics.memoryMode(memoryMode, memoryUsedBytes, memoryTotalBytes)
                const charts = DesktopMetrics.chartValues(metrics.history, Date.now())
                memoryHistoryValues = charts.memory
                cpuHistoryValues = charts.cpu
                frequencyHistoryValues = charts.frequency
                ready = true
            } else {
                memoryMode = "normal"
                // The service has not been installed or written its first
                // snapshot yet. Keep the previous values and the callers'
                // availability fallbacks.
            }
        })
    }

    // triggeredOnStart owns both initial fetch and reconnect. A separate
    // reload in either signal would request another full history snapshot.
    property Connections dataTransport: Connections {
        target: DataClient
        function onTransportChanged(connected) {
            if (!connected)
                service.memoryMode = "normal"
        }
    }
}
