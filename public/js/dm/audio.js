import { find, uid } from "./domain.js";
import { assetInput, button, check, h, input, insertAsset, label, row, safeName, stack, title } from "./ui.js";

// Generated locally in Web Audio; no tracking, network streams or autoplay.
const ambience = [
  { id: "rain", name: "Rain", loop: true, frequency: 1600 },
  { id: "wind", name: "Wind", loop: true, frequency: 280 },
  { id: "bell", name: "Bell", tones: [392, 784, 1165], seconds: 2.5 },
  { id: "drum", name: "Drum", tones: [93, 126, 151], seconds: .65 },
];

export class Soundboard {
  constructor() {
    this.playing = new Map();
    this.volume = .35;
  }

  level(value) {
    this.volume = value;
    for (const { level } of this.playing.values()) level(value);
  }

  stop(id) {
    const track = this.playing.get(id);
    if (!track) return;
    this.playing.delete(id);
    track.stop();
  }

  silence() {
    for (const id of this.playing.keys()) this.stop(id);
  }

  async toggle(track, store, onEnd) {
    if (this.playing.has(track.id)) return this.stop(track.id);
    const done = () => {
      if (this.playing.get(track.id) !== playback) return;
      this.playing.delete(track.id);
      onEnd();
    };
    let playback;
    if (track.file) {
      const audio = new Audio(store.asset(track.file));
      audio.loop = track.loop;
      audio.volume = this.volume;
      audio.onended = done;
      await audio.play();
      playback = { stop: () => audio.pause(), level: gain => { audio.volume = gain; } };
    } else {
      const ctx = this.context ??= new AudioContext();
      await ctx.resume();
      const gain = ctx.createGain();
      gain.connect(ctx.destination);
      gain.gain.value = this.volume;
      const sources = [];
      if (track.loop) {
        const samples = ctx.createBuffer(1, ctx.sampleRate * 8, ctx.sampleRate);
        const channel = samples.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * (.42 + .12 * Math.sin(2 * Math.PI * i / channel.length));
        const source = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = track.frequency;
        source.buffer = samples;
        source.loop = true;
        source.connect(filter).connect(gain);
        source.start();
        sources.push(source);
      } else {
        const envelope = ctx.createGain();
        envelope.connect(gain);
        envelope.gain.setValueAtTime(.24, ctx.currentTime);
        envelope.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + track.seconds);
        for (const frequency of track.tones) {
          const source = ctx.createOscillator();
          source.frequency.value = frequency;
          source.connect(envelope);
          source.start();
          source.stop(ctx.currentTime + track.seconds);
          sources.push(source);
        }
        sources[0].onended = done;
      }
      playback = {
        stop: () => { for (const source of sources) source.stop(); gain.disconnect(); },
        level: value => gain.gain.setTargetAtTime(value, ctx.currentTime, .02),
      };
    }
    this.playing.set(track.id, playback);
  }
}

export function renderAudio(app) {
  const tracks = [...ambience, ...app.s.sounds];
  return stack(title("At this device", button("silence", "Stop all", "", "warn")),
    `<label>Volume<input type="range" id="volume" min="0" max="100" value="${Math.round(app.sound.volume * 100)}"></label>`,
    ...[true, false].map(loop => stack(label(loop ? "Ambience" : "Soundboard"),
      ...tracks.filter(t => !!t.loop === loop).map(t => {
        const playing = app.sound.playing.has(t.id);
        return row(button("sound", `${playing ? "Stop" : "Play"} · ${t.name}`, t.id, playing ? "selected grow" : "grow"),
          t.file ? button("sound-delete", "Remove", t.id, "small warn") : "");
      }))),
    button("sound-add", "+ Add local sound"),
    `<small>Audio plays on the DM device only. Use speakers at the table. Tracks never autoplay after opening the screen.</small>`);
}

export const audioActions = {
  async sound(app, id) {
    const track = find([...ambience, ...app.s.sounds], id);
    await app.sound.toggle(track, app.store, () => { if (app.ui.panel === "audio") app.renderDrawer(); });
    app.renderDrawer();
  },
  silence(app) { app.sound.silence(); app.renderDrawer(); },
  "sound-add"(app) {
    app.form("Add local sound", stack(input("name", "Name", "", "autofocus required"),
      assetInput("file", "Audio file · MP3, WAV or Ogg (16 MB max)", true), check("loop", "Loop as ambience")), v => {
      const file = insertAsset(app.store, v.file);
      if (!file) throw new Error("Choose an audio file.");
      app.change("Added sound", s => s.sounds.push({ id: uid(), file, name: safeName(v.name), loop: !!v.loop }));
    });
  },
  "sound-delete"(app, id) {
    app.sound.stop(id);
    app.change("Removed sound", s => { s.sounds = s.sounds.filter(t => t.id !== id); });
  },
};
