# Modulate

A wavetable synth with three oscillators, noise, a filter with drive, four LFOs and four envelopes.
The LFOs and envelopes can move most knobs.

Drag a knob or a number up or down, or scroll over it. Click its name to type a value, and double-click it
to reset it. A knob shows its value in place of its name while you point at it. Hold Cmd (Ctrl on Windows)
while dragging for fine control.

The picture at the top is the sound: one cycle of the oscillators together, after the filter, with the last
three seconds of it behind. Low power UI in the ... menu keeps it still.

## Oscillators

- The dot beside a section's name turns it on.
- Each oscillator morphs between the wavetables in the two menus below its display.
- Semi moves it up to three octaves either way. Fine moves it in cents.

## Noise

White or pink noise, mixed in at its level when switched on.

## Filter

Lowpass, highpass, bandpass or notch, at 12 or 24 dB per octave. Cutoff and resonance shape it, and the
display shows the response. Drive saturates the sound before the filter.

## Voice

- Voices is how many notes can play at once.
- Unison stacks copies of each note. Detune spreads their pitch and spread their stereo position.
- Pitch moves every oscillator in semitones. Glide slides to a note played while another is held.
- Per slide, every glide takes the time set. Per octave, that's the time for an octave, so smaller steps
  slide faster.
- With one voice, notes played legato slide without restarting, and letting go returns to the key still held.

## LFOs

- Click an LFO's small curve to edit it.
- Each LFO draws its own shape. Drag a point to move it, and double-click to add or remove one.
- Tension bends the lines between the points. Shape starts again from a ready-made curve.
- In Trigger mode an LFO restarts with each note. In Sync mode it runs freely.
- Rate is in Hz. With tempo sync on, the rate is a note length at the host's tempo instead, and can't
  be modulated. In Sync mode it then keeps time with the host's beats while the host plays.

## Envelopes

Each envelope has attack, decay, sustain and release. Click its small curve to edit it. The display shows the
shape and where the playing note has reached. Envelope 1 is also the volume.

Drag the small dot on the attack, decay or release up or down to bend that stage. Double-click the dot
to straighten it again.

## Modulation

- Drag an LFO's or envelope's small curve onto a knob or a number to modulate it. The control shows which
  source moves it, and the dots or number beside a source's name count the controls it moves.
- The arc round a modulated knob is how far it moves. Drag the arc up or down to change it. On a number, drag
  the source's name on its top edge.
- Point at a source to light up what it moves.
- Right-click a control to clear it.

## Presets

- The arrows step through the presets, and the name opens the full list.
- A * after the name means the sound has changed since the preset was loaded.
- Save overwrites the current user preset. For a factory preset it asks for a name.
- The ... menu has Init Preset, Save As, Rename and Delete. In the plugin it also has Show Preset Folder.
- In the plugin, Check for updates in the ... menu looks for a newer version once a day. When there is one it shows in
  the menu: choose it to read what's new and get the installer.
- Factory presets can't be renamed, deleted or overwritten.

## Master

The knob at the top right sets the output level. The meter beside it shows the output peak, and the light
on top turns on when it goes over 0 dB.
