import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  draftCareerStory,
  extractCareerFromText,
  extractJobGraph,
  extractQuickWin,
  generateTailoredResume,
  proposeNarrativeArcs,
} from './src/server/gemini.ts';
import type { CareerGraph, JobGraph } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

function formatApiError(err: unknown): { status: number; message: string } {
  let msg = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(msg) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      msg = parsed.error.message;
    }
  } catch {
    // plain string error
  }

  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 400, message: msg };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return {
      status: 503,
      message: 'The AI service is temporarily busy. Please try again in a few seconds.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini API quota reached. Please wait a moment or check your key in Settings > Secrets.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key permission error. Please check your key in Settings > Secrets.',
    };
  }
  return { status: 500, message: msg || 'Unexpected server error.' };
}

app.post('/api/career/extract', async (req, res) => {
  try {
    const { rawText } = req.body as { rawText?: string };
    if (!rawText || rawText.trim().length < 20) {
      res.status(400).json({ error: 'Please provide at least a short description of your experience.' });
      return;
    }
    const result = await extractCareerFromText(rawText.trim());
    res.json(result);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/career/quick-win', async (req, res) => {
  try {
    const { winText, career, gapSkillContext } = req.body as {
      winText?: string;
      career?: CareerGraph;
      gapSkillContext?: { skillId: string; skillName: string; jobPhrase: string };
    };
    if (!winText || winText.trim().length < 8) {
      res.status(400).json({ error: 'Please describe your win in a sentence or two.' });
      return;
    }
    if (!career) {
      res.status(400).json({ error: 'Career graph context is required.' });
      return;
    }
    const result = await extractQuickWin(winText.trim(), career, gapSkillContext);
    res.json(result);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/job/extract', async (req, res) => {
  try {
    const { rawDescription } = req.body as { rawDescription?: string };
    if (!rawDescription || rawDescription.trim().length < 30) {
      res.status(400).json({ error: 'Please paste a full job description.' });
      return;
    }
    const result = await extractJobGraph(rawDescription.trim());
    res.json(result);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/resume/arcs', async (req, res) => {
  try {
    const { career, job } = req.body as { career?: CareerGraph; job?: JobGraph };
    if (!career || !job) {
      res.status(400).json({ error: 'Both career graph and job graph are required.' });
      return;
    }
    const result = await proposeNarrativeArcs(career, job);
    res.json(result);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/resume/generate', async (req, res) => {
  try {
    const { career, job, narrativeArc, arcRationale, includeCoverLetter } = req.body as {
      career?: CareerGraph;
      job?: JobGraph;
      narrativeArc?: string;
      arcRationale?: string;
      includeCoverLetter?: boolean;
    };
    if (!career || !job || !narrativeArc) {
      res.status(400).json({ error: 'Career graph, job graph, and narrative arc are required.' });
      return;
    }
    const result = await generateTailoredResume(
      career,
      job,
      narrativeArc,
      arcRationale ?? '',
      Boolean(includeCoverLetter)
    );
    res.json(result);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/career/story', async (req, res) => {
  try {
    const { career } = req.body as { career?: CareerGraph };
    if (!career) {
      res.status(400).json({ error: 'Career graph is required.' });
      return;
    }
    const result = await draftCareerStory(career);
    res.json(result);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer();
