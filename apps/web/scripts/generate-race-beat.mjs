import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// The race videos' backing beat, synthesised so there is no music to license.
// Ported from the original Pillow renderer: a kick on every beat, a bass note
// on every second beat and a short melody note on three beats in eight. The
// pattern repeats every 16 beats, so one 4-second loop covers any length.
const rate = 44100;
const beat = rate / 4;
const bass = [55, 55, 82.41, 73.42, 65.41, 65.41, 49, 49];
const melody = [440, 659, 523, 392];
const samples = new Float64Array(beat * 16);

// Seeded noise so every build writes the same file.
function noise(seed) {
  let state = seed + 1;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state + 1) / 2 ** 32;
  };
  return () =>
    Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next());
}

for (let index = 0; index < 16; index++) {
  const random = noise(index);
  for (let sample = 0; sample < beat; sample++) {
    const time = sample / rate;
    let value = 0.04 * random() * Math.exp(-90 * time);
    if (index % 2 === 0) {
      const pitch = bass[Math.floor(index / 2) % 8];
      value +=
        0.32 *
        Math.sin(2 * Math.PI * (pitch * time - 1.4 * Math.exp(-40 * time))) *
        Math.exp(-10 * time);
    }
    if ([0, 3, 6].includes(index % 8))
      value +=
        0.14 *
        Math.sin(2 * Math.PI * melody[Math.floor(index / 4) % 4] * time) *
        Math.exp(-15 * time);
    samples[index * beat + sample] = value;
  }
}

// 16-bit mono PCM WAV.
const data = Buffer.alloc(samples.length * 2);
samples.forEach((value, index) => {
  data.writeInt16LE(
    Math.round(Math.max(-1, Math.min(1, value)) * 32000),
    index * 2,
  );
});
const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVEfmt ", 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(rate, 24);
header.writeUInt32LE(rate * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(data.length, 40);

const dest = path.join(process.cwd(), "public", "remotion");
mkdirSync(dest, { recursive: true });
writeFileSync(path.join(dest, "beat.wav"), Buffer.concat([header, data]));
