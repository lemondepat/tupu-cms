// Synced by scripts/sync-frames.mjs from tupu/src/lib/media/extractVideoFrames.ts.
// The classroom accepts only the bundled sample or an object URL from this browser.
import {coffeeUrl} from './frames';
import {toolbarClip} from './toolbar-model';
function withRawEdit(src:string){
  if (src !== coffeeUrl && src !== toolbarClip && !src.startsWith('blob:' + location.origin + '/')) throw Error('请在本机选择视频。');
  return src;
}

export type VideoFrameMode = 'first' | 'last' | 'key' | 'current'
export type VideoFrameFormat = 'png' | 'jpg'
export interface ExtractedVideoFrame { time: number; blob: Blob }

/** 浏览器逐次解码，最多分析 120 个小画面、输出 6 张原尺寸图片，避免长视频占满内存。 */
export async function extractVideoFrames(
  src: string,
  mode: VideoFrameMode,
  format: VideoFrameFormat,
  signal: AbortSignal,
  onProgress: (message: string) => void,
  currentTime?: number,
): Promise<ExtractedVideoFrame[]> {
  const video = document.createElement('video')
  video.crossOrigin = 'anonymous'
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const canvas = document.createElement('canvas')
  const analysis = document.createElement('canvas')
  analysis.width = 64
  analysis.height = 36
  const ctx = canvas.getContext('2d')
  const small = analysis.getContext('2d', { willReadFrequently: true })
  const check = () => signal.throwIfAborted()
  const waitFor = (event: string, action: () => void) => new Promise<void>((resolve, reject) => {
    const finish = (error?: unknown) => {
      clearTimeout(timer)
      video.removeEventListener(event, ready)
      video.removeEventListener('error', failed)
      signal.removeEventListener('abort', aborted)
      if (error) reject(error)
      else resolve()
    }
    const ready = () => finish()
    const failed = () => finish(new Error('视频读取失败，请检查视频是否可播放，外链视频需允许跨域读取'))
    const aborted = () => finish(new DOMException('已取消', 'AbortError'))
    const timer = setTimeout(() => finish(new Error('视频读取超时，请稍后重试')), 15_000)
    video.addEventListener(event, ready, { once: true })
    video.addEventListener('error', failed, { once: true })
    signal.addEventListener('abort', aborted, { once: true })
    try { check(); action() } catch (error) { finish(error) }
  })
  const seek = async (time: number) => {
    check()
    // loadeddata 已保证第 0 帧可读；跳过相同时间，避免浏览器不发 seeked 而超时。
    if (Math.abs(video.currentTime - time) < 0.000001 && video.readyState >= 2) return
    await waitFor('seeked', () => { video.currentTime = time })
  }

  try {
    if (!ctx || !small) throw new Error('当前浏览器不支持视频帧提取')
    onProgress('正在读取视频…')
    // 站内文件走 raw 同源字节，避开 OSS 重定向污染 canvas。
    await waitFor('loadeddata', () => { video.src = withRawEdit(src) as string })
    const duration = video.duration
    if (!Number.isFinite(duration) || duration <= 0 || !video.videoWidth || !video.videoHeight) {
      throw new Error('无法读取视频时长或尺寸，请使用完整的视频文件')
    }
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    // 不 seek 到 duration（浏览器可能返回结束态空画面）；取终点前的最后可解码画面。
    const end = Math.max(0, duration - Math.min(0.001, duration / 2))
    let times = [mode === 'last' ? end : 0]
    if (mode === 'current') {
      if (currentTime === undefined || !Number.isFinite(currentTime) || currentTime < 0) {
        throw new Error('请先播放或拖动视频，暂停后截取当前帧')
      }
      times = [Math.min(currentTime, end)]
    }
    if (mode === 'key') {
      const count = Math.min(120, Math.max(2, Math.ceil(duration * 2)))
      const changes: { time: number; score: number }[] = []
      let previous: Uint8ClampedArray | undefined
      for (let i = 0; i < count; i += 1) {
        const time = end * i / (count - 1)
        await seek(time)
        small.drawImage(video, 0, 0, analysis.width, analysis.height)
        const pixels = small.getImageData(0, 0, analysis.width, analysis.height).data
        let delta = 0
        if (previous) {
          for (let j = 0; j < pixels.length; j += 4) {
            delta += Math.abs(pixels[j] - previous[j]) + Math.abs(pixels[j + 1] - previous[j + 1]) + Math.abs(pixels[j + 2] - previous[j + 2])
          }
          changes.push({ time, score: delta / (analysis.width * analysis.height * 3 * 255) })
        }
        previous = pixels
        onProgress(`正在分析关键帧 ${i + 1}/${count}`)
      }
      // 按局部画面变化峰值排序，时间上分散取样；静态视频不伪造关键帧。
      const peaks = changes.filter((entry, i) => entry.score >= 0.08 &&
        entry.score >= (changes[i - 1]?.score ?? 0) && entry.score >= (changes[i + 1]?.score ?? 0))
      const picked: number[] = []
      for (const entry of peaks.sort((a, b) => b.score - a.score)) {
        if (picked.every((time) => Math.abs(time - entry.time) >= Math.max(0.5, duration / count))) picked.push(entry.time)
        if (picked.length === 6) break
      }
      if (!picked.length) throw new Error('未检测到明显的画面变化，请改用首帧或尾帧提取')
      times = picked.sort((a, b) => a - b)
    }
    const frames: ExtractedVideoFrame[] = []
    for (const [i, time] of times.entries()) {
      await seek(time)
      check()
      onProgress(`正在导出图片 ${i + 1}/${times.length}`)
      ctx.drawImage(video, 0, 0)
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error('图片导出失败，请重试')),
          format === 'jpg' ? 'image/jpeg' : 'image/png', 0.92)
      })
      check()
      frames.push({ time, blob })
    }
    return frames
  } catch (error) {
    if (error instanceof DOMException && error.name === 'SecurityError') {
      throw new Error('视频来源不允许提取画面，请将视频文件上传到画布后重试')
    }
    throw error
  } finally {
    video.pause()
    video.removeAttribute('src')
    video.load()
    canvas.width = canvas.height = analysis.width = analysis.height = 0
  }
}
