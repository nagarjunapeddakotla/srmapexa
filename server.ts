import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Simple in-memory rate limiter per IP for the AI Study Assistant
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/study-assistant', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({
        error: 'Too many study assistant requests. Please wait a minute and try again.',
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'AI Study Assistant is not configured with an API key on the server.',
      });
    }

    const { question, subject, contextMode } = req.body ?? {};
    if (typeof question !== 'string' || question.trim().length < 3 || question.trim().length > 1500) {
      return res.status(400).json({
        error: 'Please enter a study question between 3 and 1500 characters.',
      });
    }

    const safeSubject =
      typeof subject === 'string' && subject.trim().length > 0
        ? subject.trim().slice(0, 80)
        : 'General Campus Studies';

    const safeMode =
      contextMode === 'exam_prep' || contextMode === 'step_by_step' || contextMode === 'eli5'
        ? contextMode
        : 'simple';

    const modeGuidance: Record<string, string> = {
      simple: 'Give a clear, structured, student-friendly explanation with 1 concrete example.',
      eli5: 'Explain the concept in very simple intuitive terms using an everyday analogy.',
      step_by_step: 'Break down the solution or concept into numbered logical steps.',
      exam_prep: 'Summarize key definitions, formulas, and likely 5-mark exam bullet points.',
    };

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Subject: ${safeSubject}\nStudent Question: ${question.trim()}`,
      config: {
        systemInstruction: `You are the SRMAPEXA AI Study Assistant helping university students understand coursework clearly. ${modeGuidance[safeMode]} Keep your answer concise, accurate, and easy to revise. Remind the student at the end to verify critical formulas or syllabus specifics against their official faculty notes.`,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      return res.status(502).json({
        error: 'The AI Study Assistant returned an empty response. Please try rephrasing your question.',
      });
    }

    return res.json({
      answer,
      model: 'gemini-4-hydrogen',
      disclaimer: 'AI-generated explanation — verify against verified faculty notes and official syllabus.',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reach AI Study Assistant.';
    console.error('AI Study Assistant error:', message);
    return res.status(500).json({
      error: message.includes('PERMISSION_DENIED') || message.includes('API_KEY')
        ? 'API key issue detected. Please check GEMINI_API_KEY in Settings > Secrets.'
        : 'Unable to generate study explanation right now. Please try again.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SRMAPEXA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
