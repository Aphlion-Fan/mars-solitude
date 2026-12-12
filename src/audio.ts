let ctx: AudioContext, bed: GainNode;
export function beep(hz = 520, length = 0.09) {
  if (!ctx || ctx.state !== "running") return;
  const osc = ctx.createOscillator(),
    g = ctx.createGain();
  osc.frequency.value = hz;
  g.gain.setValueAtTime(0.035, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
  osc.connect(g).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + length);
}
export function sound(enabled: boolean, site: string) {
  if (!enabled) {
    ctx?.suspend();
    return;
  }
  ctx ??= new AudioContext();
  ctx.resume();
  bed?.disconnect();
  bed = ctx.createGain();
  bed.gain.value = 0.14;
  bed.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const phase = i / samples.length;
    samples[i] =
      (Math.random() * 2 - 1) *
      (site === "hab" ? 0.55 : 0.12 + 0.8 * Math.sin(phase * Math.PI * 2) ** 4);
  }
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter();
  filter.frequency.value = site === "comms" ? 1700 : site === "hab" ? 500 : 850;
  source.buffer = noise;
  source.loop = true;
  source.connect(filter).connect(bed);
  const hum = ctx.createOscillator(),
    gain = ctx.createGain();
  hum.frequency.value = site === "hab" ? 78 : 50;
  gain.gain.value = 0.12;
  hum.connect(gain).connect(bed);
  hum.start();
  source.start();
  return () => {
    hum.stop();
    source.stop();
  };
}

// A traction motor with a pitch that follows wheel speed.
export function motor() {
  ctx ??= new AudioContext();
  ctx.resume();
  const gain = ctx.createGain(),
    osc = ctx.createOscillator();
  // Filtered contact noise rises with wheel speed and fades at rest.
  const gravel = ctx.createBufferSource(),
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++)
    samples[i] =
      (Math.random() * 2 - 1) *
      (0.75 + 0.25 * Math.sin((i * 25 * Math.PI) / ctx.sampleRate));
  const road = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  gravel.loop = true;
  gravel.buffer = buffer;
  filter.type = "lowpass";
  road.gain.value = 0;
  gravel.connect(filter).connect(road).connect(ctx.destination);
  gravel.start();
  osc.type = "triangle";
  gain.gain.value = 0;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  return {
    update(speed: number, enabled: boolean) {
      filter.frequency.setTargetAtTime(160 + speed * 24, ctx.currentTime, 0.13);
      road.gain.setTargetAtTime(
        enabled ? speed * 0.016 : 0,
        ctx.currentTime,
        0.095,
      );
      gravel.playbackRate.setTargetAtTime(
        0.6 + speed * 0.053,
        ctx.currentTime,
        0.15,
      );
      osc.frequency.setTargetAtTime(46 + speed * 6, ctx.currentTime, 0.08);
      gain.gain.setTargetAtTime(
        enabled ? 0.04 + speed * 0.002 : 0,
        ctx.currentTime,
        0.05,
      );
    },
    close() {
      gravel.stop();
      road.disconnect();
      osc.stop();
      gain.disconnect();
    },
  };
}
