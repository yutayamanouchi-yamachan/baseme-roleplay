/**
 * 音声処理ユーティリティ
 */

export interface AudioRecorderOptions {
  sampleRate?: number;
  channelCount?: number;
  onDataAvailable?: (data: Float32Array) => void;
  onError?: (error: Error) => void;
}

export interface MicrophoneSupportResult {
  supported: boolean;
  /**
   * supported=false の場合に、ユーザーに表示してよい説明文
   */
  message?: string;
}

/**
 * マイク入力が利用可能か（ブラウザ環境/セキュアコンテキスト/getUserMedia対応）を判定
 *
 * - `http://localhost` は通常 secure context として扱われます
 * - `http://0.0.0.0` や LAN IP の `http://192.168...` は secure context にならず、
 *   `navigator.mediaDevices` が未定義になることがあります
 */
export function getMicrophoneSupport(): MicrophoneSupportResult {
  const win = (globalThis as any).window as Window | undefined;
  const nav = (globalThis as any).navigator as Navigator | undefined;

  if (!win || !nav) {
    return {
      supported: false,
      message: 'この機能はブラウザでのみ利用できます。',
    };
  }

  if (typeof win.isSecureContext === 'boolean' && win.isSecureContext === false) {
    return {
      supported: false,
      message:
        'このURLではマイクが使えません。HTTPS または http://localhost:3000 で開いてください。',
    };
  }

  const mediaDevices = (nav as any).mediaDevices as MediaDevices | undefined;
  const getUserMedia = mediaDevices?.getUserMedia;
  if (typeof getUserMedia !== 'function') {
    return {
      supported: false,
      message: 'このブラウザではマイク入力に対応していません（getUserMedia が利用できません）。',
    };
  }

  return { supported: true };
}

export function assertMicrophoneSupport(): void {
  const res = getMicrophoneSupport();
  if (!res.supported) {
    throw new Error(res.message || 'マイク入力が利用できません。');
  }
}

/**
 * getUserMedia まわりの例外を、ユーザー向けの日本語メッセージに正規化
 */
export function normalizeMicrophoneError(error: unknown): Error {
  const e = error as any;
  const name = typeof e?.name === 'string' ? (e.name as string) : '';
  const message = typeof e?.message === 'string' ? (e.message as string) : '';

  // DOMException などの代表的なケース
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return new Error('マイクの使用が許可されませんでした。ブラウザの権限設定を確認してください。');
    case 'NotFoundError':
      return new Error('マイクが見つかりませんでした。マイクが接続されているか確認してください。');
    case 'NotReadableError':
      return new Error('マイクにアクセスできませんでした。他のアプリが使用している可能性があります。');
    case 'SecurityError':
      return new Error(
        'このURLではマイクが使えません。HTTPS または http://localhost:3000 で開いてください。'
      );
    case 'AbortError':
      return new Error('マイク取得が中断されました。もう一度お試しください。');
  }

  // 既にユーザー向けメッセージの場合はそのまま
  if (error instanceof Error && typeof error.message === 'string' && error.message.length > 0) {
    // ただし、`navigator.mediaDevices` が undefined のまま呼んだ場合の生TypeErrorだけは置換
    if (/getUserMedia/i.test(error.message)) {
      const support = getMicrophoneSupport();
      return new Error(support.message || 'この環境ではマイク入力が利用できません。');
    }
    return error;
  }

  if (typeof message === 'string' && message.length > 0) {
    if (/getUserMedia/i.test(message)) {
      const support = getMicrophoneSupport();
      return new Error(support.message || 'この環境ではマイク入力が利用できません。');
    }
    return new Error(message);
  }

  return new Error('マイクの利用でエラーが発生しました。');
}

export class AudioRecorder {
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private isRecording = false;
  private options: AudioRecorderOptions;

  constructor(options: AudioRecorderOptions = {}) {
    this.options = {
      sampleRate: 16000,
      channelCount: 1,
      ...options,
    };
  }

  /**
   * マイクからの録音を開始
   */
  async start(): Promise<void> {
    try {
      // getUserMedia が存在しない環境での生TypeErrorを防ぐ
      assertMicrophoneSupport();

      const nav = (globalThis as any).navigator as Navigator | undefined;
      const mediaDevices = nav?.mediaDevices;
      if (!mediaDevices?.getUserMedia) {
        throw new Error('このブラウザではマイク入力に対応していません（getUserMedia が利用できません）。');
      }

      this.stream = await mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.options.sampleRate,
          channelCount: this.options.channelCount,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      const AudioCtx =
        ((globalThis as any).AudioContext as typeof AudioContext | undefined) ||
        ((globalThis as any).webkitAudioContext as typeof AudioContext | undefined);
      if (!AudioCtx) {
        throw new Error('このブラウザでは音声処理（AudioContext）に対応していません。');
      }

      this.audioContext = new AudioCtx({ sampleRate: this.options.sampleRate });

      this.source = this.audioContext.createMediaStreamSource(this.stream);

      // Prefer AudioWorklet (ScriptProcessorNode is deprecated)
      const bufferSize = 4096;
      const ctx = this.audioContext!;
      const source = this.source!;
      const canUseWorklet =
        typeof (ctx as any).audioWorklet?.addModule === 'function' &&
        typeof (globalThis as any).AudioWorkletNode === 'function';

      let workletStarted = false;
      if (canUseWorklet) {
        try {
          // Served from Next.js `public/` directory.
          await ctx.audioWorklet.addModule('/worklets/pcm-recorder-processor.js');

          const node = new (globalThis as any).AudioWorkletNode(ctx, 'pcm-recorder-processor', {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            channelCount: this.options.channelCount,
            channelCountMode: 'explicit',
            outputChannelCount: [this.options.channelCount],
          }) as AudioWorkletNode;

          node.port.onmessage = (event: MessageEvent) => {
            if (!this.isRecording || !this.options.onDataAvailable) return;
            const data = event.data;
            if (data instanceof Float32Array) {
              this.options.onDataAvailable(data);
            }
          };

          this.workletNode = node;
          source.connect(node);
          node.connect(ctx.destination);
          workletStarted = true;
        } catch {
          // Fall back to ScriptProcessorNode for older environments.
          this.workletNode = null;
          workletStarted = false;
        }
      }

      if (!workletStarted) {
        // ScriptProcessorNode（非推奨だが互換性のため使用）
        this.processor = ctx.createScriptProcessor(
          bufferSize,
          this.options.channelCount,
          this.options.channelCount
        );

        this.processor.onaudioprocess = (event) => {
          if (this.isRecording && this.options.onDataAvailable) {
            const inputData = event.inputBuffer.getChannelData(0);
            this.options.onDataAvailable(new Float32Array(inputData));
          }
        };

        source.connect(this.processor);
        this.processor.connect(ctx.destination);
      }
      
      this.isRecording = true;
    } catch (error) {
      const normalized = normalizeMicrophoneError(error);
      if (this.options.onError) {
        this.options.onError(normalized);
      }
      throw normalized;
    }
  }

  /**
   * 録音を停止
   */
  stop(): void {
    this.isRecording = false;

    if (this.processor) {
      this.processor.onaudioprocess = null;
      this.processor.disconnect();
      this.processor = null;
    }

    if (this.workletNode) {
      try {
        this.workletNode.port.onmessage = null;
      } catch {
        // ignore
      }
      try {
        this.workletNode.disconnect();
      } catch {
        // ignore
      }
      this.workletNode = null;
    }

    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }

  /**
   * 録音中かどうか
   */
  getIsRecording(): boolean {
    return this.isRecording;
  }
}

/**
 * Float32Array を PCM16 形式に変換
 */
export function float32ToPCM16(float32Array: Float32Array): Int16Array {
  const pcm16 = new Int16Array(float32Array.length);
  
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  
  return pcm16;
}

/**
 * PCM16 を Float32Array に変換
 */
export function pcm16ToFloat32(pcm16: Int16Array): Float32Array {
  const float32 = new Float32Array(pcm16.length);
  
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / (pcm16[i] < 0 ? 0x8000 : 0x7fff);
  }
  
  return float32;
}

/**
 * 音声を再生
 */
export async function playAudio(
  audioData: ArrayBuffer,
  sampleRate: number = 24000
): Promise<void> {
  const audioContext = new AudioContext({ sampleRate });
  
  try {
    const audioBuffer = await audioContext.decodeAudioData(audioData);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    source.start();
    
    return new Promise((resolve) => {
      source.onended = () => {
        audioContext.close();
        resolve();
      };
    });
  } catch {
    // PCM16 データとして処理
    const pcm16 = new Int16Array(audioData);
    const float32 = pcm16ToFloat32(pcm16);
    
    const audioBuffer = audioContext.createBuffer(1, float32.length, sampleRate);
    audioBuffer.getChannelData(0).set(float32);
    
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    source.start();
    
    return new Promise((resolve) => {
      source.onended = () => {
        audioContext.close();
        resolve();
      };
    });
  }
}

