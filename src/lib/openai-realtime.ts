'use client';

import { WAKE_RESPONSE_PROMPT } from './wakeWord';

export type ConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'recovering'
  | 'error';

export type RealtimeCallbacks = {
  onReady?: (session: RealtimeSession) => void;
  onResponse?: (event: RealtimeEvent) => void;
  onToolCall?: (event: RealtimeEvent) => void;
  onTranscript?: (event: RealtimeEvent) => void;
  onConnectionStateChange?: (state: ConnectionState) => void;
  onPeerStateChange?: (state: {
    iceConnectionState?: string;
    signalingState?: string;
  }) => void;
  onAudioActivity?: (active: boolean) => void;
  onLocalStreamAvailable?: (stream: MediaStream) => void;
  onPermissionDenied?: (error: DOMException) => void;
  onError?: (error: Error) => void;
  onLatency?: (latencyMs: number) => void;
};

export type RealtimeSession = {
  id: string;
  client_secret?: { value: string };
  model: string;
  expires_at?: string;
  [key: string]: unknown;
};

export type RealtimeEvent = {
  type: string;
  [key: string]: unknown;
};

export type ConnectOptions = {
  audioDeviceId?: string;
  sessionEndpoint?: string;
  externalStream?: MediaStream | null;
  scenarioId?: string;
  personaId?: string;
  /**
   * 営業側ペルソナ（カスタム入力）。AI（顧客）が応答する際の前提として使う。
   */
  salesPersona?: string;
  meetingId?: string;
  voice?: string;
};

export type SendTextOptions = {
  instructions: string;
  modalities?: Array<'text' | 'audio'>;
};

export type ToolResultContent = {
  type: 'output_text';
  text: string;
};

export class RealtimeClient {
  private peerConnection?: RTCPeerConnection;
  private dataChannel?: RTCDataChannel;
  private localStream?: MediaStream;
  private remoteAudioElement?: HTMLAudioElement;
  private lastLatency?: number;
  private latencyTimer?: ReturnType<typeof setInterval>;
  private heartbeatTimer?: ReturnType<typeof setInterval>;
  private pendingHeartbeat?: { id: string; sentAt: number } | null = null;
  private state: ConnectionState = 'idle';
  private session?: RealtimeSession;
  private clientSecret?: string;
  private callbacks: RealtimeCallbacks;
  private isMuted = false;
  private pendingEvents: Array<Record<string, unknown>> = [];
  private ownsLocalStream = false;
  private enableAudioOutput = false;

  constructor(callbacks: RealtimeCallbacks = {}) {
    this.callbacks = callbacks;
  }

  updateCallbacks(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks;
  }

  get connectionState() {
    return this.state;
  }

  get latency() {
    return this.lastLatency ?? null;
  }

  getLocalStream() {
    return this.localStream ?? null;
  }

  get muted() {
    return this.isMuted;
  }

  setMuted(muted: boolean) {
    // connect前に呼ばれても状態だけは保持しておき、stream作成後に反映できるようにする
    this.isMuted = muted;
    if (!this.localStream) return;
    this.localStream.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  setEnableAudioOutput(enabled: boolean) {
    this.enableAudioOutput = enabled;
    if (this.remoteAudioElement) {
      this.remoteAudioElement.muted = !enabled;
    }
  }

  toggleMute() {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  async connect(options: ConnectOptions = {}) {
    if (typeof window === 'undefined') {
      throw new Error('RealtimeClient can only be used in the browser.');
    }

    if (this.state === 'connected') {
      return this.session;
    }

    this.updateState('connecting');

    const sessionEndpoint = options.sessionEndpoint ?? '/api/realtime';
    const sessionBody: Record<string, unknown> = {};
    if (options.scenarioId) {
      sessionBody.scenarioId = options.scenarioId;
    }
    if (options.personaId) {
      sessionBody.personaId = options.personaId;
    }
    if (options.salesPersona) {
      sessionBody.salesPersona = options.salesPersona;
    }
    if (options.meetingId) {
      sessionBody.meetingId = options.meetingId;
    }
    if (options.voice) {
      sessionBody.voice = options.voice;
    }

    const sessionResponse = await fetch(sessionEndpoint, {
      method: 'POST',
      headers:
        Object.keys(sessionBody).length > 0
          ? { 'Content-Type': 'application/json' }
          : undefined,
      body: Object.keys(sessionBody).length > 0 ? JSON.stringify(sessionBody) : undefined,
    });

    if (!sessionResponse.ok) {
      const details = await sessionResponse.json().catch(() => ({}));
      const status = sessionResponse.status;
      const error = new Error(`Failed to create realtime session. (status: ${status})`);
      this.callbacks.onError?.(Object.assign(error, { details, status }));
      this.updateState('error');
      throw error;
    }

    const session = (await sessionResponse.json()) as RealtimeSession;
    const token =
      session?.client_secret?.value ||
      (session as { client_secret?: string }).client_secret;

    if (!token) {
      const error = new Error('Realtime session response is missing a client secret.');
      this.callbacks.onError?.(error);
      this.updateState('error');
      throw error;
    }

    this.session = session;
    this.clientSecret = token;

    try {
      await this.initializePeerConnection(
        session,
        token,
        options.audioDeviceId,
        options.externalStream,
      );
    } catch (error) {
      if (this.state !== 'recovering') {
        this.updateState('error');
      }
      throw error;
    }
    this.callbacks.onReady?.(session);
    this.updateState('connected');
    return session;
  }

  disconnect() {
    this.cleanupPeerConnection();
    this.resetSessionMetadata();
    this.isMuted = false;
    this.enableAudioOutput = false;
    this.updateState('idle');
  }

  sendEvent(event: Record<string, unknown>) {
    if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
      // データチャネルが準備できていない場合はキューに追加
      this.pendingEvents.push(event);
      return;
    }
    this.dataChannel.send(JSON.stringify(event));
  }

  private flushPendingEvents() {
    if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
      return;
    }
    while (this.pendingEvents.length > 0) {
      const event = this.pendingEvents.shift();
      if (event) {
        try {
          this.dataChannel.send(JSON.stringify(event));
        } catch (error) {
          // 送信に失敗した場合はキューに戻す
          this.pendingEvents.unshift(event);
          this.callbacks.onError?.(
            error instanceof Error ? error : new Error('Failed to send queued event.'),
          );
          break;
        }
      }
    }
  }

  sendText(options: SendTextOptions) {
    this.sendEvent({
      type: 'response.create',
      response: {
        modalities: options.modalities ?? ['text'],
        instructions: options.instructions,
      },
    });
  }

  updateSessionInstructions(instructions: string) {
    this.sendEvent({
      type: 'session.update',
      session: {
        instructions,
      },
    });
  }

  /**
   * ウェイクワード検出後にturn_detectionを有効化し、AIが自動応答できるようにする
   */
  enableTurnDetection() {
    this.sendEvent({
      type: 'session.update',
      session: {
        turn_detection: {
          type: 'server_vad',
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 500,
        },
      },
    });
  }

  /**
   * ウェイクワード検出後にAIに最初の応答をトリガーする
   */
  triggerWakeResponse() {
    this.sendEvent({
      type: 'response.create',
      response: {
        modalities: ['text', 'audio'],
        instructions: WAKE_RESPONSE_PROMPT,
      },
    });
  }

  /**
   * turn_detectionを無効化し、AIが自動応答しないようにする
   */
  disableTurnDetection() {
    this.sendEvent({
      type: 'session.update',
      session: {
        turn_detection: null,
      },
    });
  }

  sendToolResult(toolCallId: string, content: ToolResultContent[]) {
    this.sendEvent({
      type: 'response.create',
      response: {
        output: [
          {
            type: 'tool_result',
            tool_call_id: toolCallId,
            content,
          },
        ],
      },
    });
  }

  private async initializePeerConnection(
    session: RealtimeSession,
    token: string,
    audioDeviceId?: string,
    externalStream?: MediaStream | null,
  ) {
    const peerConnection = this.createPeerConnection();
    this.peerConnection = peerConnection;
    this.setupDataChannel(peerConnection);

    this.remoteAudioElement = this.createRemoteAudioElement();
    peerConnection.ontrack = (event) => {
      if (!this.remoteAudioElement) return;
      const [stream] = event.streams;
      this.remoteAudioElement.srcObject = stream;
    };

    try {
      if (externalStream) {
        this.localStream = externalStream;
        this.ownsLocalStream = false;
        this.callbacks.onLocalStreamAvailable?.(this.localStream);
      } else {
        this.localStream = await this.createLocalStream(audioDeviceId);
        this.ownsLocalStream = true;
        this.callbacks.onLocalStreamAvailable?.(this.localStream);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.callbacks.onPermissionDenied?.(error);
      }
      this.cleanupPeerConnection();
      throw error;
    }

    // UI都合で初期はミュート（track.enabled=false）にしたいケースが多いので、
    // connect直後に必ず明示的に状態反映できるよう、現在のisMutedを適用する。
    this.setMuted(this.isMuted);

    this.localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, this.localStream as MediaStream);
    });

    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    const sdpResponse = await fetch(
      `https://api.openai.com/v1/realtime?model=${encodeURIComponent(session.model)}`,
      {
        method: 'POST',
        body: offer.sdp ?? '',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/sdp',
          'OpenAI-Beta': 'realtime=v1',
        },
      },
    );

    if (!sdpResponse.ok) {
      const details = await sdpResponse.text().catch(() => '');
      const error = new Error('Realtime WebRTC negotiation failed.');
      this.callbacks.onError?.(Object.assign(error, { details }));
      this.cleanupPeerConnection();
      throw error;
    }

    const answer = {
      type: 'answer' as const,
      sdp: await sdpResponse.text(),
    };

    await peerConnection.setRemoteDescription(answer);
  }

  private createPeerConnection() {
    const peerConnection = new RTCPeerConnection();

    peerConnection.onconnectionstatechange = () => {
      const pcState = peerConnection.connectionState;
      if (pcState === 'connected') {
        this.startLatencyWatcher();
      }
      if (pcState === 'failed' || pcState === 'disconnected') {
        this.handlePeerFailure(`Peer connection ${pcState}`);
      }
      this.callbacks.onPeerStateChange?.({
        iceConnectionState: peerConnection.iceConnectionState,
        signalingState: peerConnection.signalingState,
      });
    };

    peerConnection.oniceconnectionstatechange = () => {
      const iceState = peerConnection.iceConnectionState;
      if (iceState === 'failed' || iceState === 'disconnected') {
        this.handlePeerFailure(`ICE connection ${iceState}`);
      }
      this.callbacks.onPeerStateChange?.({
        iceConnectionState: iceState,
      });
    };

    peerConnection.onsignalingstatechange = () => {
      this.callbacks.onPeerStateChange?.({
        signalingState: peerConnection.signalingState,
      });
    };

    return peerConnection;
  }

  private setupDataChannel(peerConnection: RTCPeerConnection) {
    this.dataChannel = peerConnection.createDataChannel('oai-events');
    this.dataChannel.onopen = () => {
      this.pendingHeartbeat = null;
      this.startHeartbeat();
      // データチャネルが開いたら、キューに溜まったイベントを送信
      this.flushPendingEvents();
    };
    this.dataChannel.onclose = () => {
      this.stopHeartbeat();
    };
    this.dataChannel.onmessage = (event) => this.handleDataChannelMessage(event);
    this.dataChannel.onerror = (event) => {
      const error = new Error('Realtime data channel error');
      this.callbacks.onError?.(Object.assign(error, { event }));
    };
  }

  private createRemoteAudioElement() {
    if (this.remoteAudioElement) {
      this.remoteAudioElement.srcObject = null;
      this.remoteAudioElement.remove();
    }
    const element = document.createElement('audio');
    element.autoplay = true;
    // playsInline はモバイルでのインライン再生用（型定義は存在しないがブラウザでは機能する）
    (element as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    element.dataset.role = 'realtime-output';
    // ユーザー操作（タップ）までは音声出力を無効化（autoplay対策）
    element.muted = !this.enableAudioOutput;
    element.onplaying = () => {
      this.callbacks.onAudioActivity?.(true);
    };
    element.onpause = () => {
      this.callbacks.onAudioActivity?.(false);
    };
    document.body.appendChild(element);
    return element;
  }

  private async createLocalStream(audioDeviceId?: string) {
    const audio: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };
    if (audioDeviceId) {
      audio.deviceId = { exact: audioDeviceId };
    }
    return navigator.mediaDevices.getUserMedia({ audio });
  }

  private cleanupPeerConnection(options: { stopLocalStream?: boolean } = {}) {
    this.stopLatencyWatcher();
    this.stopHeartbeat();
    this.pendingHeartbeat = null;
    // キューに溜まったイベントをクリア
    this.pendingEvents = [];

    if (this.dataChannel) {
      try {
        this.dataChannel.onmessage = null;
        this.dataChannel.onopen = null;
        this.dataChannel.onclose = null;
        this.dataChannel.close();
      } catch {
        /* noop */
      }
    }
    this.dataChannel = undefined;

    if (this.peerConnection) {
      try {
        this.peerConnection.onconnectionstatechange = null;
        this.peerConnection.oniceconnectionstatechange = null;
        this.peerConnection.onsignalingstatechange = null;
        this.peerConnection.ontrack = null;
        this.peerConnection.close();
      } catch {
        /* noop */
      }
    }
    this.peerConnection = undefined;

    if (options.stopLocalStream !== false && this.localStream && this.ownsLocalStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
    }
    this.localStream = undefined;
    this.ownsLocalStream = false;

    if (this.remoteAudioElement) {
      this.remoteAudioElement.srcObject = null;
      this.remoteAudioElement.remove();
      this.remoteAudioElement = undefined;
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
        return;
      }
      const pingId = this.createPingId();
      const sentAt = Date.now();
      this.pendingHeartbeat = { id: pingId, sentAt };
      try {
        this.dataChannel.send(
          JSON.stringify({
            type: 'client.latency_ping',
            ping_id: pingId,
            sent_at: sentAt,
          }),
        );
      } catch {
        this.pendingHeartbeat = null;
      }
    }, 10_000);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = undefined;
    }
    this.pendingHeartbeat = null;
  }

  private createPingId() {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
    return Math.random().toString(36).slice(2);
  }

  private handlePeerFailure(reason: string) {
    if (this.state === 'recovering' || this.state === 'idle') {
      return;
    }
    const error = new Error(reason);
    this.callbacks.onError?.(error);
    const wasConnected = this.state === 'connected';
    this.cleanupPeerConnection();
    this.resetSessionMetadata();
    this.isMuted = false;
    this.updateState(wasConnected ? 'recovering' : 'error');
  }

  private resetSessionMetadata() {
    this.session = undefined;
    this.clientSecret = undefined;
    this.ownsLocalStream = false;
  }

  private processHeartbeatMessage(payload: RealtimeEvent) {
    if (!payload?.type) return false;
    const type = payload.type;
    if (typeof type === 'string' && (type.includes('latency_pong') || type === 'pong')) {
      const record = payload as Record<string, unknown>;
      const pingId = record.ping_id;
      const sentAt =
        (record.sent_at as number | undefined) ??
        (record.client_timestamp as number | undefined);
      if (this.pendingHeartbeat && typeof pingId === 'string' && pingId === this.pendingHeartbeat.id) {
        const latency =
          typeof sentAt === 'number'
            ? Math.max(0, Date.now() - sentAt)
            : Math.max(0, Date.now() - this.pendingHeartbeat.sentAt);
        this.lastLatency = latency;
        this.callbacks.onLatency?.(latency);
        this.pendingHeartbeat = null;
      }
      return true;
    }
    return false;
  }

  private shouldDispatchToolCall(payload: RealtimeEvent): boolean {
    const record = payload as Record<string, unknown>;
    const type = record['type'];
    if (typeof type === 'string') {
      // Realtimeのfunction callingは tool_call 以外にも function_call / function_call_arguments.* で流れることがある
      if (type.includes('tool_call')) return true;
      if (type.includes('function_call')) return true;
      if (type.includes('function_call_arguments')) return true;
      // output_item 系イベントにfunction_callが含まれることがあるため、保険で拾う
      if (type.includes('output_item')) return true;
    }
    // 形式差分があっても parseToolCall 側で判定できるよう、構造的な兆候でも拾う
    if ('output_item' in record) return true;
    if ('item' in record) return true;
    if ('data' in record) return true;
    if ('tool_call_id' in record) return true;
    if ('call_id' in record) return true;
    return false;
  }

  private shouldDispatchTranscript(payload: RealtimeEvent): boolean {
    const record = payload as Record<string, unknown>;
    const type = record['type'];
    if (typeof type === 'string') {
      // assistant / user transcripts
      if (type.includes('transcript')) return true;
      if (type.includes('transcription')) return true;
    }
    // Some events carry transcript text as a field or inside delta (conversation.updated)
    if ('transcript' in record) return true;
    if ('transcription' in record) return true;
    const delta = record['delta'];
    if (delta && typeof delta === 'object') {
      const deltaRecord = delta as Record<string, unknown>;
      if (typeof deltaRecord.transcript === 'string' && deltaRecord.transcript.length > 0) return true;
      if (typeof deltaRecord.transcription === 'string' && deltaRecord.transcription.length > 0)
        return true;
    }
    return false;
  }

  private handleDataChannelMessage(event: MessageEvent<string>) {
    try {
      const payload = JSON.parse(event.data) as RealtimeEvent;
      if (this.processHeartbeatMessage(payload)) {
        return;
      }
      this.callbacks.onResponse?.(payload);

      if (this.shouldDispatchToolCall(payload)) {
        this.callbacks.onToolCall?.(payload);
      }

      if (this.shouldDispatchTranscript(payload)) {
        this.callbacks.onTranscript?.(payload);
      }
    } catch (error) {
      this.callbacks.onError?.(
        error instanceof Error ? error : new Error('Failed to parse realtime event.'),
      );
    }
  }

  private startLatencyWatcher() {
    this.stopLatencyWatcher();
    this.latencyTimer = setInterval(async () => {
      if (!this.peerConnection) return;
      const stats = await this.peerConnection.getStats().catch(() => undefined);
      if (!stats) return;
      stats.forEach((report) => {
        if (
          report.type === 'candidate-pair' &&
          (report as RTCIceCandidatePairStats).state === 'succeeded' &&
          typeof (report as RTCIceCandidatePairStats).currentRoundTripTime === 'number'
        ) {
          this.lastLatency = ((report as RTCIceCandidatePairStats).currentRoundTripTime ?? 0) * 1000;
          if (this.lastLatency) {
            this.callbacks.onLatency?.(this.lastLatency);
          }
        }
      });
    }, 4000);
  }

  private stopLatencyWatcher() {
    if (this.latencyTimer) {
      clearInterval(this.latencyTimer);
      this.latencyTimer = undefined;
    }
    this.lastLatency = undefined;
  }

  private updateState(next: ConnectionState) {
    this.state = next;
    this.callbacks.onConnectionStateChange?.(next);
  }
}

