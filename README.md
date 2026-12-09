# SampleRealm: Modulate

A 3-oscillator wavetable synthesizer with deep modulation

## Features

### Oscillators
- 3 independent wavetable oscillators, each with its own enable, gain, and pitch
- 21 waveforms — Sine, Saw, Square, Triangle, Pulse 25%, Pulse 10%, Formant Sine, Formant Vowel, Bitcrushed Ramp, FM Operator, Feedback FM, Wavefolded Sine, Fractal Pulse, Double Saw, Resonant Saw, Prime Cluster, Odd Harmonic Cluster, Log Square, Asymmetric Rectified Sine, Interleaved Saw Pulse, and Trapezoid
- A/B morphing — pick any two waveforms per oscillator and sweep continuously between them
- Coarse (±36 semitones) and fine (±99 cents) pitch per oscillator, plus a global coarse pitch
- Glide up to 2 seconds, as a fixed time or per octave, and legato with one voice
- Unison up to 7 voices with adjustable detune and stereo spread
- Selectable polyphony, 1 to 8 voices
- Real-time waveform visualization

### Noise
- Switchable white or pink noise generator
- Independent level control

### Filter & Distortion
- Multi-mode filter — Lowpass, Highpass, Bandpass, Notch
- Selectable 12 dB/oct or 24 dB/oct slope, Butterworth-aligned across a two-stage cascade
- Pre-filter drive, 2× oversampled to suppress aliasing
- Live filter-response display

### Modulation
- 4 LFOs with freely drawable curves and adjustable tension
- 5 starting shapes per LFO — Sine, Triangle, Ramp Up, Ramp Down, Square
- Per-note trigger or free-running mode
- Tempo sync across 15 divisions, from 1/16 to 4 bars, including triplets and dotted values
- Free-run rate from 0.01 to 20 Hz
- 4 assignable ADSR envelopes
- Modulation routing manager to assign sources to destinations
- Envelope and LFO playhead visualization

### Presets
- Factory and user presets, stepped through with the arrows or picked from a list
- Save, rename and delete user presets; a * shows when the sound has changed

### Output
- Master gain, −24 to +6 dB
- Stereo peak metering with clip indication

## System Requirements

- **macOS** 12 or later, Apple silicon or Intel: VST3, AU and Standalone
- **Windows** 10 or later, 64-bit: VST3 and Standalone

## Build Requirements

- CMake 3.25+
- Git
- A C++23 compiler:
  - **macOS**: Xcode or its Command Line Tools (the `xcode` preset needs the full Xcode app)
  - **Windows**: Visual Studio 2022 or later with the "Desktop development with C++" workload
- Node 24+, which builds the editor into the plugin (`npm ci` the first time)
- **Windows**: Microsoft's WebView2 package, installed once per machine from Windows PowerShell:
  ```powershell
  Register-PackageSource -provider NuGet -name nugetRepository -location https://www.nuget.org/api/v2
  Install-Package Microsoft.Web.WebView2 -Scope CurrentUser -RequiredVersion 1.0.3485.44 -Source nugetRepository
  ```

## Commands

Every command is the same on macOS and Windows, except the rows marked **macOS** or **Windows**.

| Task | Command |
|---|---|
| Build (Debug) | `cmake --workflow --preset debug` |
| Build (Release) | `cmake --workflow --preset release` |
| Run the unit tests | `cmake --workflow --preset unit` |
| Run the unit tests and pluginval | `cmake --workflow --preset test` |
| Run the unit tests against a Release build | `cmake --workflow --preset unit-release` |
| Run all tests against a Release build | `cmake --workflow --preset test-release` |
| Launch the Standalone app (Debug) | `cmake --build --preset run` |
| Install the plugin: **macOS** | Automatic on every Debug build |
| Install the plugin: **Windows** | `cmake --build --preset install-windows`, from an administrator prompt |
| Open in an IDE: **macOS** | `cmake --preset xcode`, then open `build-xcode/Modulate.xcodeproj` |
| Open in an IDE: **Windows** | Open `build-debug\Modulate.sln` in Visual Studio after a Debug build |

`run` and `install-windows` use the Debug build, so run `cmake --workflow --preset debug` first.
`cmake --list-presets=all` lists every preset for your platform.

## Debugging in Xcode

Generate and open the project with the `xcode` preset (see [Commands](#commands)), then:

1. Select your plugin target from the scheme dropdown
2. Go to **Product → Scheme → Edit Scheme**
3. Click **Run** on the left sidebar
4. Under **Executable**, choose **Other** and pick a host such as AudioPluginHost
5. Press **Cmd+R** to build and run, then load Modulate in the host

## Unit Tests

Catch2 tests live in `Tests/`. They drive the processor directly to check parameter ranges and
defaults, bus layouts, state save/restore, and that the output stays finite across block sizes and
settings. Run them with the `unit` workflow, or `test` to include pluginval (see
[Commands](#commands)). Set `-DENABLE_UNIT_TESTS=OFF` to skip them.

- `ParameterSnapshotTests.cpp` and `fixtures/session-0.0.1.xml` hold what saved sessions depend on.
  Once a version ships, they don't change.
- `fixtures/golden.json` holds renders of eleven patches, including every filter mode and slope with
  and without drive, which `ui/test/engine.test.ts` checks too.
  Re-record them only for an intended change of sound: `build-debug/Modulate_Tests "[.write-golden]"`.

## Validating the Plugin

[pluginval](https://github.com/Tracktion/pluginval) loads the built plugin as a host would and
tests it for stability. It is built from source on demand, so there is nothing to install.

```bash
cmake --build --preset debug --target validate     # Debug
cmake --build --preset release --target validate   # Release: validate this before shipping
```

Logs land in `build-debug/pluginval-logs/` or `build-release/pluginval-logs/`. Strictness defaults
to 10; use `-DPLUGINVAL_STRICTNESS=5` (range 1–10) for a faster run, or `-DENABLE_PLUGINVAL=OFF` to
skip pluginval entirely.

The AU test validates the installed component in `~/Library/Audio/Plug-Ins/Components`, since macOS
resolves Audio Units through its registry rather than by path. A Debug build is installed there. A Release build
is installed only when `PLUGIN_COPY_RELEASE=ON` is in the environment as it is configured, as CI sets on macOS.
Without it a Release build has no AU test, `validate` included.
Steinberg's VST3
conformance validator is off by default, as it pulls ~300MB of SDK for one extra test; enable it
with `-DPLUGINVAL_VST3_VALIDATOR=ON`.

## Editor and Web Demo

The plugin's editor is `ui/src/ModulateEditor.tsx`: React, shown by the plugin in a WebView and by the
web demo. Serve the demo to work on it; a plugin build embeds it. The demo needs Emscripten
(`brew install emscripten`).

| Task | Command |
|---|---|
| Build and test the demo (engine and UI tests) | `cd wasm && cmake --workflow --preset wasm` |
| Serve the demo with live reload at http://localhost:8099 | `cd ui && npm run serve` |
| Typecheck and test the UI on their own | `cd ui && npm run typecheck && npm test` |

- SampleRealm-Modules is pinned in `ui/package.json`, for the C++ side too. Run `npm install` in `ui/` after changing it.
- **... → Low power UI** halves how often the displays redraw. It is kept per machine, not per preset.
- `Source/dsp/` and `Source/shared/` build for wasm: `juce_core`, `juce_audio_basics` and `juce_dsp` only.
- Upload `wasm/build-wasm/SampleRealm-Modulate-<version>/` to the asset bucket's `demos/`.
  [`wasm.yml`](.github/workflows/wasm.yml) builds the same folder on GitHub as an artifact of that name.
- The wasm build patches JUCE (`cmake/patches/juce-wasm.patch` in SampleRealm-Modules) until JUCE fixes its wasm support.

## Licensing

The presets choose: a Debug build has no licence check, and a Release build is licensed as it ships.
`PLUGIN_LICENSING` in `CMakeLists.txt` is what they set, to `none` or `moonbase`; a build made without a preset is
licensed. On macOS a Debug build is copied into the plug-in folders; [Validating the Plugin](#validating-the-plugin) says when a Release
build is.

- With `moonbase`, [Moonbase](https://moonbase.sh)'s JUCE module and screens are built in. The account's address and
  public key and the product's id, from Moonbase's dashboard, go at the top of `Source/MoonbaseLicence.cpp`. None is
  a secret. Were one empty the panel would say which, and the plugin would be silent. The API key never goes in the
  plugin.
- `PLUGIN_OFFLINE_PAGE` in `CMakeLists.txt` is the web page the panel names for offline activation, where a machine
  file is swapped for a licence file.
- `PLUGIN_IS_FREE` in `CMakeLists.txt` is `TRUE`: the panel says the plugin is free and offers no trial. A free
  plugin still needs activating.
- Without a licence the output fades to silence and Moonbase's panel shows in place of the editor. With one,
  "Licence" in the "..." menu shows it.
- The output plays while Moonbase first reads the stored licence, so a licensed plugin never starts silent.
- The panel's button opens the activation page in the browser, which activates a licence or starts the trial. The
  plugin asks for the trial itself only when Moonbase refuses its stored licence, as when the computer was removed
  from it, and only on a computer where a trial has already run: it then goes back to what is left of that trial.
- A licence lasts 14 days without Moonbase being reached. A loaded plugin checks it online at most once a day, as
  Moonbase bills each check, so a removed computer or an ended trial can take a day to lock.
- The unit tests run licensed and never ask Moonbase. pluginval runs unlicensed.

## CI

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) builds the Release plugin on macOS and Windows
and runs the unit tests and pluginval. The plugin is unlicensed there, so for pluginval the editor's page loads
behind Moonbase's panel and the synth runs with its output silenced. A Debug build isn't made. It runs
on every push to `main`, or by hand from
**Actions → CI → Run workflow** or with `gh workflow run ci.yml`.

Each run keeps the Release build's unsigned plugins under **Artifacts** for 30 days: `Modulate-macOS.tar.gz` (VST3
and AU) and `Modulate-Windows.tar.gz` (VST3).

[`.github/workflows/wasm.yml`](.github/workflows/wasm.yml) builds and tests the web demo, and keeps
the demo folder as an artifact of the same name. It runs on every push to `main`, or with
`gh workflow run wasm.yml`.