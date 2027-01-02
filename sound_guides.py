"""Sound design recipes shared between the static pages and demo renderer."""
from dataclasses import dataclass
from urllib.parse import urlencode


@dataclass(frozen=True)
class Recipe:
    name: str
    settings: dict
    tip: str

    def fragment(self):
        keys = {'preset': 'm', 'energy': 'e', 'brightness': 'b', 'chaos': 'c',
                'duration': 'd', 'groove_template': 'template', 'variant': 'v',
                'arp_root': 'root', 'arp_scale': 'scale', 'arp_wave': 'wave'}
        return '#' + urlencode({keys.get(k, k): v for k, v in self.settings.items()})


def take(name, preset, playback, knobs, duration, tip, **options):
    energy, brightness, chaos = knobs
    settings = dict(preset=preset, playback=playback, energy=energy,
                    brightness=brightness, chaos=chaos, **options)
    if duration:
        settings['duration'] = duration
    return Recipe(name, settings, tip)


@dataclass(frozen=True)
class Guide:
    label: str
    title: str
    summary: str
    seed: int
    primary: Recipe
    variation: Recipe
    question: str
    answer: str


GUIDES = {
    'game-sound-generator': Guide(
        'Game effects', 'Free game sound effect generator',
        'Play a short sequence in GLORB and pick a hit that fits your game. Try Pinball for an impact or Clockwork for a moving gate.', 1703,
        take('Bumper rush', 'pinball', 'groove', (76, 72, 32), 4,
             'Open Pinball and press Generate. Listen for the strongest attack in the breakbeat. Save the WAV and trim around that hit in your editor, keeping its short decay.',
             bpm=120, groove_template='breakbeat'),
        take('Clockwork gate', 'clockwork', 'groove', (48, 37, 15), 3,
             'Try a slower four-beat pattern for a gate opening in stages. Line up the first tick with the first frame of movement, then set the tempo to match the animation.',
             bpm=80, groove_template='four-on-floor'),
        'How do I avoid repetition in a game?',
        'Generate three takes with the same settings. Trim each to a similar length, match their playback levels and rotate the clips in your game engine.'),
    '8-bit-sound-generator': Guide(
        '8-bit', '8-bit sound generator',
        'Start with a short arcade melody. Then try a square wave in A minor and change the key to hear how the tune shifts.', 845,
        take('Pixel sprint', 'retro', 'groove', (80, 68, 26), 3,
             'Generate a Retro pattern with four evenly spaced beats. At 160 BPM, three seconds covers eight beats. Lower the tempo to hear the individual pitch changes.',
             bpm=160, groove_template='four-on-floor'),
        take('Moonlit cartridge', 'synth', 'arp', (55, 60, 12), 4,
             'Choose Synth in Arp to control pitch. Start with A minor and a square wave. Switch to Tri to soften the edges while keeping the scale.',
             bpm=120, arp_root='A', arp_scale='minor', arp_wave='square'),
        'Is the exported WAV actually 8-bit?',
        'The name describes the chiptune sound. Standard exports 16-bit PCM, High and Studio use 24-bit PCM, and Float uses 32-bit floating point.'),
    'ambient-sound-generator': Guide(
        'Ambient', 'Ambient sound generator',
        'Try soft rain or the sound of being underwater. Use Continuous for an uneven rhythm. Press Live to hear changes as you move the controls.', 803,
        take('Rain at dusk', 'nature', 'continuous', (48, 34, 20), 8,
             'Generate the Rain variation of Nature. Raise Brightness to bring out the high patter, then turn it down to push the rain farther into the background.',
             variant='rain'),
        take('Below the pier', 'underwater', 'continuous', (33, 28, 42), 15,
             'Press Live and raise Energy gradually. When the texture feels right, press Generate to make a recording and listen through the entire file before saving.'),
        'How can I make a longer ambient loop?',
        'Render up to 120 seconds. Listen across the join in an audio editor. Overlap and crossfade the ends if the change is audible. Live export creates a fresh take and does not record your movements.'),
    'sci-fi-sound-generator': Guide(
        'Sci-fi', 'Sci-fi sound generator',
        'Make a short laser burst or a steady electrical pulse. Try each sound on its own, then layer them in a video editor.', 947,
        take('Orbital bursts', 'scifi', 'continuous', (88, 83, 64), 4,
             'Press Generate to hear a cluster of Sci-Fi effects. Save a take with a clear sweep and cut just before its attack. Leave space after it for the pitch to settle.'),
        take('Reactor pulse', 'electricity', 'groove', (65, 38, 35), 5,
             'Switch to Electricity and a sparse groove. Align one pulse with a warning light, then lower Brightness if it competes with dialogue.',
             bpm=96, groove_template='sparse'),
        'How can I build a spaceship sound from two takes?',
        'Export each recipe separately. Place the electrical pulse under the scene in your editor and use one bright burst for the launch. Reduce both levels before mixing.'),
    'ui-sound-generator': Guide(
        'Interface', 'UI sound generator',
        'Listen to seven interface sounds in order, from hover and click to a final whoosh. Download them as separate WAV files in one ZIP.', 702,
        take('Seven interface cues', 'ui-pack', 'continuous', (50, 55, 15), None,
             'Open UI Pack in Continuous, press Generate, then choose ZIP. Compare confirm and error at low volume. Pair each cue with visible feedback for people using the app on mute.'),
        take('Tap sequence', 'ui-pack', 'groove', (50, 40, 20), 4,
             'Switch to Groove to hear the sounds over a beat. Generate and choose Save for a single WAV sequence. Return to Continuous for separate files.',
             bpm=120, groove_template='four-on-floor'),
        'Why is the duration slider hidden?',
        'The seven individual cues have their own lengths. Continuous mode assembles them into a pack. Use Groove or Arp to set the length of a rendered sequence.'),
}
