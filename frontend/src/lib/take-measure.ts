import {
  AUDIO_MEASURE_SECONDS,
  blackFrameRatio,
  frameSampleTimes,
  meanLuma,
  silenceWindowSize,
  silentShare
} from './take-signal'

/*
 * Reads a take in the browser only: its duration, size, black frames and silence.
 * Nothing is sent to a server. Browser-only, so it is not unit-tested by transpiling.
 */

/** Facts measured from one uploaded take. `silentRatio` is null when the audio could not be measured. */
export type TakeMeasurement = {
  durationSeconds: number
  width: number
  height: number
  blackFrameRatio: number
  silentRatio: number | null
}

/** A file the browser cannot read as video (no metadata, no frames or no video size). */
export class TakeUnreadableError extends Error {
  constructor() {
    super('The take cannot be read as video')
    this.name = 'TakeUnreadableError'
  }
}

/** Audio above this size is not decoded, so a long take does not fill memory. */
const MAX_AUDIO_DECODE_BYTES = 200 * 1024 * 1024
/** Frames are drawn at this small size; the luma of a black check does not need more. */
const FRAME_SAMPLE_WIDTH = 32
const FRAME_SAMPLE_HEIGHT = 18

/** Measures a take from an uploaded file. Rejects with TakeUnreadableError or AbortError. */
export async function measureTake(file: File, signal: AbortSignal): Promise<TakeMeasurement> {
  const url = URL.createObjectURL(file)
  try {
    const [video, silentRatio] = await Promise.all([measureVideo(url, signal), measureSilence(file, signal)])
    throwIfAborted(signal)
    return { ...video, silentRatio }
  } finally {
    URL.revokeObjectURL(url)
  }
}

type VideoMeasurement = Omit<TakeMeasurement, 'silentRatio'>

async function measureVideo(url: string, signal: AbortSignal): Promise<VideoMeasurement> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  try {
    const metadataLoaded = awaitMediaEvent(video, 'loadedmetadata', signal)
    video.src = url
    await metadataLoaded
    const { duration, videoWidth, videoHeight } = video
    if (!Number.isFinite(duration) || duration <= 0 || videoWidth === 0 || videoHeight === 0) {
      throw new TakeUnreadableError()
    }
    const lumas = await sampleFrameLumas(video, duration, signal)
    return { durationSeconds: duration, width: videoWidth, height: videoHeight, blackFrameRatio: blackFrameRatio(lumas) }
  } finally {
    video.removeAttribute('src')
    video.load()
  }
}

async function sampleFrameLumas(video: HTMLVideoElement, duration: number, signal: AbortSignal): Promise<number[]> {
  const canvas = document.createElement('canvas')
  canvas.width = FRAME_SAMPLE_WIDTH
  canvas.height = FRAME_SAMPLE_HEIGHT
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new TakeUnreadableError()

  // One video element can seek to one time at a time, so each sample waits for the previous one.
  const sampleAt = async (times: number[], lumas: number[]): Promise<number[]> => {
    const [time, ...rest] = times
    if (time === undefined) return lumas
    const seeked = awaitMediaEvent(video, 'seeked', signal)
    video.currentTime = time
    await seeked
    context.drawImage(video, 0, 0, FRAME_SAMPLE_WIDTH, FRAME_SAMPLE_HEIGHT)
    return sampleAt(rest, [...lumas, meanLuma(context.getImageData(0, 0, FRAME_SAMPLE_WIDTH, FRAME_SAMPLE_HEIGHT).data)])
  }
  return sampleAt(frameSampleTimes(duration), [])
}

/** Share of silent windows in the first AUDIO_MEASURE_SECONDS, or null when the audio is not measured. */
async function measureSilence(file: File, signal: AbortSignal): Promise<number | null> {
  // Oversize or undecodable audio is not measured: null, which the checks show as unchecked.
  if (file.size > MAX_AUDIO_DECODE_BYTES) return null
  try {
    const context = new OfflineAudioContext(1, 1, 48_000)
    const buffer = await context.decodeAudioData(await file.arrayBuffer())
    if (signal.aborted) return null
    const length = Math.min(buffer.length, Math.floor(buffer.sampleRate * AUDIO_MEASURE_SECONDS))
    return silentShare(mixToMono(buffer, length), silenceWindowSize(buffer.sampleRate))
  } catch {
    // The browser cannot tell a missing audio track from an undecodable one, so neither is a pass.
    return null
  }
}

/** The first `length` samples of all channels averaged into one channel. */
function mixToMono(buffer: AudioBuffer, length: number): Float32Array {
  const mono = new Float32Array(length)
  const channelCount = buffer.numberOfChannels
  for (let channel = 0; channel < channelCount; channel += 1) {
    const samples = buffer.getChannelData(channel)
    for (let index = 0; index < length; index += 1) {
      mono[index] += samples[index] / channelCount
    }
  }
  return mono
}

/** Resolves on the media event, rejects on its error or on abort; listeners are removed either way. */
function awaitMediaEvent(media: HTMLMediaElement, event: 'loadedmetadata' | 'seeked', signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError())
      return
    }
    const settle = (failure?: Error) => {
      media.removeEventListener(event, onReady)
      media.removeEventListener('error', onError)
      signal.removeEventListener('abort', onAbort)
      if (failure) reject(failure)
      else resolve()
    }
    const onReady = () => settle()
    const onError = () => settle(new TakeUnreadableError())
    const onAbort = () => settle(abortError())
    media.addEventListener(event, onReady)
    media.addEventListener('error', onError)
    signal.addEventListener('abort', onAbort)
  })
}

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw abortError()
}

function abortError(): DOMException {
  return new DOMException('The take measurement was aborted', 'AbortError')
}
