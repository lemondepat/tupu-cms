// Lazy chunk. Only the fixed lesson videos are remuxed, with no re-encoding of their pictures.
import {
  MP4,
  MP3,
  WAVE,
  Input,
  BufferSource,
  AudioBufferSource,
  EncodedVideoPacketSource,
  EncodedPacketSink,
  Output,
  BufferTarget,
  Mp4OutputFormat,
  canEncodeAudio,
} from 'mediabunny';
import { hz } from './voice-audio';

export async function checkVoice(data: ArrayBuffer) {
  const input = new Input({ formats: [MP3, WAVE], source: new BufferSource(data) });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || (await track.getNumberOfChannels()) > 2) throw Error('track');
    const seconds = await track.computeDuration();
    if (!seconds || seconds > 15.05) throw Error('duration');
  } finally {
    input.dispose();
  }
}
export async function makeAd(url: string, mix: AudioBuffer, signal: AbortSignal) {
  if (!(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: hz, bitrate: 160000 })))
    throw Error('AAC');
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('video');
  const input = new Input({ formats: [MP4], source: new BufferSource(await response.arrayBuffer()) });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  try {
    const track = await input.getPrimaryVideoTrack();
    const config = await track?.getDecoderConfig();
    if (!track || !config || (await track.getCodec()) !== 'avc') throw Error('codec');
    const picture = new EncodedVideoPacketSource('avc');
    const sound = new AudioBufferSource({ codec: 'aac', bitrate: 160000 });
    output.addVideoTrack(picture);
    output.addAudioTrack(sound);
    await output.start();
    let first = true;
    for await (const packet of new EncodedPacketSink(track).packets()) {
      signal.throwIfAborted();
      await picture.add(packet, first ? { decoderConfig: config } : undefined);
      first = false;
    }
    picture.close();
    await sound.add(mix);
    sound.close();
    await output.finalize();
    if (!target.buffer) throw Error('output');
    return new Blob([target.buffer], { type: 'video/mp4' });
  } catch (e) {
    if (output.state === 'started') await output.cancel().catch(() => {});
    throw e;
  } finally {
    input.dispose();
  }
}
