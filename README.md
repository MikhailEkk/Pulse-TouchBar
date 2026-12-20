# Pulse · Touch Bar

A temperature-sensitive heartbeat for the MacBook Pro Control Strip. Tap the waveform to see CPU load, estimated RAM usage, CPU temperature and live download/upload rates. Tap any reading to collapse the panel.

![Pulse in the Control Strip](pulse.png)

![Expanded system monitor](monitor.png)

## Build and run

Tested on an Intel MacBook Pro (MacBookPro15,1) running macOS 15.3.2. Requires a Touch Bar, the system Ruby with Fiddle, and macOS JavaScript for Automation. No BetterTouchTool or Xcode required on the tested system.

Download and unzip the source, then run these commands from the project folder.

```sh
sh build.sh
open Pulse.app
```

The build script creates an ad hoc signed Pulse.app in this folder. Quit an existing copy before rebuilding. Set the Touch Bar to show the Control Strip. The menu bar waveform also toggles the panel and offers Quit. The current menu and units are in Russian.

For optional login startup, move Pulse.app to Applications and add it to Open at Login in System Settings. To uninstall, quit Pulse, remove its login entry and move the app to Trash.

## Indicator

| CPU temperature | Waveform |
| --- | --- |
| Below 75 °C | Green |
| 75–84 °C | Yellow |
| 85–94 °C | Orange |
| 95 °C and above | Red |
| Sensor unavailable | Gray |

These are display thresholds. Pulse reads the SMC without changing fan speeds or thermal settings.

## How it works

- Collapsed, Pulse.js reads the Intel SMC approximately every five seconds.
- Expanded, monitor.sh samples CPU ticks and network counters over one second, starting a sample roughly every two seconds. Run `sh monitor.sh` to test a single sample.
- RAM usage is an estimate based on anonymous, wired, compressed and purgeable pages. Network rates measure the default interface in Mbit/s, which may be a VPN. No speed test or telemetry is sent.
- The Touch Bar integration uses private macOS APIs. Availability may change with macOS updates. Intel sensor keys are hardware-specific. Apple Silicon has not been tested.
