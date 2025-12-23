import http from 'http';
import next from 'next';
import { parse } from 'url';
import path from 'path';
import { fileURLToPath } from 'url';

// Load .env*. This mirrors Next.js behavior when running `next dev`.
import { loadEnvConfig } from '@next/env';

// Reuse Next.js bundled `ws` (so we don't need an extra dependency).
// This is the same `ws` package, bundled under Next for internal use.
import wsPkg from 'next/dist/compiled/ws';

import prismaPkg from '@prisma/client';

const WebSocket = wsPkg;
const { WebSocketServer } = wsPkg;
const { PrismaClient } = prismaPkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

loadEnvConfig(__dirname);

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = Number.parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port, dir: __dirname });
const handle = app.getRequestHandler();

const prisma = new PrismaClient({
  log: dev ? ['warn', 'error'] : ['error'],
});

function safeJsonParse(str) {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

function wsSendJson(ws, obj) {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(obj));
}

function wsSendError(ws, message) {
  wsSendJson(ws, { type: 'error', message });
}

function normalizeAudioBuffer(data) {
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }
  // ws can pass a string if binary=false; guard anyway.
  return null;
}

function getPathname(req) {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    return url.pathname;
  } catch {
    return null;
  }
}

function buildOpenAIRealtimeUrl(model) {
  const m = encodeURIComponent(model);
  return `wss://api.openai.com/v1/realtime?model=${m}`;
}

function buildSessionUpdateEvent({ instructions, voice, inputSampleRate }) {
  return {
    type: 'session.update',
    session: {
      type: 'realtime',
      instructions,
      // We want audio output + transcript deltas (response.output_audio_transcript.*)
      output_modalities: ['audio'],
      audio: {
        input: {
          format: { type: 'audio/pcm', rate: inputSampleRate },
          // VAD is enabled by default; set explicitly for clarity.
          turn_detection: { type: 'semantic_vad' },
        },
        output: {
          format: { type: 'audio/pcm' },
          voice,
        },
      },
    },
  };
}

async function main() {
  await app.prepare();

  const server = http.createServer((req, res) => {
    const parsedUrl = parse(req.url ?? '/', true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const pathname = getPathname(req);
    if (pathname !== '/api/realtime') {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (clientWs) => {
    let openaiWs = null;
    let sessionId = null;
    let currentAssistantTranscript = '';

    const pendingAudioChunksBase64 = [];
    const pendingTextInputs = [];

    const closeAll = (reason) => {
      try {
        if (clientWs.readyState === WebSocket.OPEN) {
          wsSendError(clientWs, reason);
        }
      } catch {
        // ignore
      }

      try {
        if (openaiWs && openaiWs.readyState === WebSocket.OPEN) {
          openaiWs.close(1000, 'client closed');
        } else if (openaiWs) {
          openaiWs.close();
        }
      } catch {
        // ignore
      }

      try {
        clientWs.close();
      } catch {
        // ignore
      }
    };

    const flushPendingToOpenAI = () => {
      if (!openaiWs || openaiWs.readyState !== WebSocket.OPEN) return;

      while (pendingAudioChunksBase64.length > 0) {
        const audio = pendingAudioChunksBase64.shift();
        openaiWs.send(JSON.stringify({ type: 'input_audio_buffer.append', audio }));
      }

      while (pendingTextInputs.length > 0) {
        const text = pendingTextInputs.shift();
        openaiWs.send(
          JSON.stringify({
            type: 'conversation.item.create',
            item: {
              type: 'message',
              role: 'user',
              content: [{ type: 'input_text', text }],
            },
          })
        );
        openaiWs.send(JSON.stringify({ type: 'response.create' }));
      }
    };

    const handleOpenAIEvent = (evt) => {
      const type = evt?.type;
      if (typeof type !== 'string') return;

      // Reset transcript per response
      if (type === 'response.created') {
        currentAssistantTranscript = '';
        return;
      }

      // Audio bytes (Base64 PCM chunks)
      if (type === 'response.output_audio.delta' || type === 'response.audio.delta') {
        const delta = evt?.delta;
        if (typeof delta === 'string' && delta.length > 0 && clientWs.readyState === WebSocket.OPEN) {
          const buf = Buffer.from(delta, 'base64');
          clientWs.send(buf, { binary: true });
        }
        return;
      }

      // Assistant transcript (preferred when output is audio-only)
      if (
        type === 'response.output_audio_transcript.delta' ||
        type === 'response.audio_transcript.delta'
      ) {
        const delta = evt?.delta;
        if (typeof delta === 'string' && delta.length > 0) {
          currentAssistantTranscript += delta;
          wsSendJson(clientWs, { type: 'transcript', text: currentAssistantTranscript });
        }
        return;
      }

      // Text output (if enabled)
      if (type === 'response.output_text.delta') {
        const delta = evt?.delta;
        if (typeof delta === 'string' && delta.length > 0) {
          currentAssistantTranscript += delta;
          wsSendJson(clientWs, { type: 'transcript', text: currentAssistantTranscript });
        }
        return;
      }

      if (type === 'error') {
        const message = typeof evt?.message === 'string' ? evt.message : 'OpenAI Realtime error';
        wsSendError(clientWs, message);
      }
    };

    const connectToOpenAI = async ({ instructions, model, voice, inputSampleRate }) => {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        wsSendError(clientWs, 'OpenAI API key is not configured');
        clientWs.close();
        return;
      }

      const url = buildOpenAIRealtimeUrl(model);
      openaiWs = new WebSocket(url, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      });

      openaiWs.on('open', () => {
        // Configure session
        openaiWs.send(
          JSON.stringify(
            buildSessionUpdateEvent({
              instructions,
              voice,
              inputSampleRate,
            })
          )
        );

        // Kick off initial assistant greeting (no user input yet)
        openaiWs.send(JSON.stringify({ type: 'response.create' }));

        flushPendingToOpenAI();
      });

      openaiWs.on('message', (data) => {
        const text = data?.toString?.();
        if (typeof text !== 'string') return;
        const evt = safeJsonParse(text);
        if (!evt) return;
        handleOpenAIEvent(evt);
      });

      openaiWs.on('close', () => {
        try {
          clientWs.close();
        } catch {
          // ignore
        }
      });

      openaiWs.on('error', (err) => {
        const msg = err?.message ? `OpenAI WS error: ${err.message}` : 'OpenAI WS error';
        closeAll(msg);
      });
    };

    clientWs.on('message', async (data, isBinary) => {
      // Binary frames are microphone PCM16 chunks (16kHz, mono) from the browser.
      if (isBinary) {
        const buf = normalizeAudioBuffer(data);
        if (!buf) return;

        const base64 = buf.toString('base64');
        if (!openaiWs || openaiWs.readyState !== WebSocket.OPEN) {
          pendingAudioChunksBase64.push(base64);
          return;
        }

        openaiWs.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: base64 }));
        return;
      }

      const text = data?.toString?.();
      if (typeof text !== 'string') return;
      const msg = safeJsonParse(text);
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'session.init') {
        const config = msg.config ?? {};
        const requestedSessionId = config.sessionId;
        const scenario = config.scenario;
        const persona = config.persona;

        if (typeof requestedSessionId !== 'string' || requestedSessionId.length === 0) {
          wsSendError(clientWs, 'sessionId is required');
          clientWs.close();
          return;
        }

        sessionId = requestedSessionId;

        try {
          const session = await prisma.session.findUnique({ where: { id: sessionId } });
          if (!session) {
            wsSendError(clientWs, 'Session not found');
            clientWs.close();
            return;
          }

          // Optional validation
          if (typeof scenario === 'string' && session.scenarioId !== scenario) {
            wsSendError(clientWs, 'Scenario mismatch');
            clientWs.close();
            return;
          }
          if (typeof persona === 'string' && session.personaId !== persona) {
            wsSendError(clientWs, 'Persona mismatch');
            clientWs.close();
            return;
          }

          const model = process.env.OPENAI_REALTIME_MODEL || 'gpt-4o-realtime-preview-2024-10-01';
          const voice = process.env.OPENAI_REALTIME_VOICE || 'alloy';

          await connectToOpenAI({
            instructions: session.systemPrompt,
            model,
            voice,
            inputSampleRate: 16000,
          });
        } catch (err) {
          const m = err?.message ? `Failed to init session: ${err.message}` : 'Failed to init session';
          wsSendError(clientWs, m);
          clientWs.close();
        }

        return;
      }

      // Debug / text input
      if (msg.type === 'text') {
        const content = msg.content;
        if (typeof content !== 'string' || content.length === 0) return;

        if (!openaiWs || openaiWs.readyState !== WebSocket.OPEN) {
          pendingTextInputs.push(content);
          return;
        }

        openaiWs.send(
          JSON.stringify({
            type: 'conversation.item.create',
            item: {
              type: 'message',
              role: 'user',
              content: [{ type: 'input_text', text: content }],
            },
          })
        );
        openaiWs.send(JSON.stringify({ type: 'response.create' }));
      }
    });

    clientWs.on('close', async () => {
      try {
        if (openaiWs) openaiWs.close();
      } catch {
        // ignore
      }

      // Optionally mark session ended
      if (sessionId) {
        try {
          await prisma.session.update({
            where: { id: sessionId },
            data: { endedAt: new Date() },
          });
        } catch {
          // ignore
        }
      }
    });

    clientWs.on('error', (err) => {
      const msg = err?.message ? `Client WS error: ${err.message}` : 'Client WS error';
      closeAll(msg);
    });
  });

  server.listen(port, hostname, () => {
    // eslint-disable-next-line no-console
    console.log(`> Ready on http://${hostname}:${port}`);
    // eslint-disable-next-line no-console
    console.log(`> WS bridge listening on ws://${hostname}:${port}/api/realtime`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', err);
  process.exit(1);
});


