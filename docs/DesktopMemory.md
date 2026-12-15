# Desktop memory headroom

[简体中文](DesktopMemory.zh-CN.md)

The Shell estimates headroom from available / total RAM in the existing ten-second
metrics snapshot. This is not a stall detector or an OOM policy. The service
continues sampling normally; the Shell neither changes the system nor kills apps.

| Mode | Enter | Launcher retention after close | Notification prefetch | Dock auto-rotation |
| --- | --- | --- | --- | --- |
| Normal | Default | 3 s | Existing buffer | 30 s |
| Low | ≤12% | 750 ms | At most one viewport or 600 px, whichever is smaller | 60 s |
| Critical | ≤5% | Next timer tick | None | Paused |

Critical takes priority. Exit critical at 9%, and low at 18%. Missing or invalid
memory data and disconnects restore normal behavior. Manual navigation, notification
records, open launcher contents and compositor effects are not changed. Faster
reclamation trades off against the cost of reopening or scrolling.

## Idle work

Hiding the activity card stops its periodic snapshot reads. Foreground tracking
continues, including the report after reconnect. A visible card refreshes on
show and reconnect through the same timer. The desktop clock uses minute
precision for calendar rollover while the face is absent or the timer page is
selected. The Dock detail clock only runs on the visible time page.

## Acceptance (dedicated VM or hosted CI only)

Run `kos-shell.desktop-idle` for visibility, reconnect and icon opacity.
Check the timer page, clock popup and date rollover in the graphical session.

Run `tools/run-tests.sh --all` in a dedicated graphical VM. The logic test
`kos-shell.desktop-metrics` covers thresholds, recovery and chart filtering.
With a fixture data socket, vary available RAM through 30%, 10%, 4%, 8%, 10%,
20%, then disconnect and reconnect. Check the table, immediate snapshot on
reconnect, chart durations, rapid launcher reopen, notification scrolling and
manual switching on both Dock orientations. Switch bottom → left → bottom
with music playing. Verify that only the current carousel is instantiated, the
editor stays anchored, hover magnification still displaces the slot, and hiding
all cards releases the slot contents. Check that only a visible full-size clock
updates every second and compact clocks still update at minute boundaries. Use identical resolution, app set and effects for
baseline and candidate. Compare five-minute idle Shell PSS and CPU, then repeat
50 open/close cycles and compare again after a minute at rest. Check for growth,
jank and lost interactions. Record measurements separately; passing logic tests
does not establish lower RSS or rule out GPU hangs.
