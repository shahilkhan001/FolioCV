import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mammoth from 'mammoth';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('The AI service is not configured on this server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Authentication failed for the configured service credentials.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Request limit reached. Please wait a moment and try again.',
    };
  }
  if (raw.includes('not configured')) {
    return { status: 500, message: raw };
  }
  return {
    status: 502,
    message: raw.length > 260 ? `${raw.slice(0, 260)}...` : raw || 'Unexpected AI service error.',
  };
}

function cleanJsonText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

const app = express();
app.use(express.json({ limit: '14mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: GEMINI_MODEL });
});

const parseRequestSchema = z.object({
  fileName: z.string().max(240).optional(),
  mimeType: z.string().max(160).optional(),
  dataBase64: z.string().max(12_000_000).optional(),
  rawText: z.string().max(100_000).optional(),
});

const PARSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    basics: {
      type: 'object',
      properties: {
        fullName: { type: 'string' },
        headline: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        location: { type: 'string' },
        links: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              url: { type: 'string' },
              type: { type: 'string', enum: ['linkedin', 'github', 'portfolio', 'leetcode', 'other'] },
            },
            required: ['label', 'url', 'type'],
          },
        },
        personalDetails: {
          type: 'object',
          properties: {
            dateOfBirth: { type: 'string' },
            fatherName: { type: 'string' },
            nationality: { type: 'string' },
            languagesKnown: { type: 'string' },
            permanentAddress: { type: 'string' },
            category: { type: 'string' },
          },
        },
      },
      required: ['fullName', 'headline', 'email', 'phone', 'location', 'links'],
    },
    summary: { type: 'string' },
    skillGroups: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          items: { type: 'array', items: { type: 'string' } },
        },
        required: ['category', 'items'],
      },
    },
    experience: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          company: { type: 'string' },
          role: { type: 'string' },
          location: { type: 'string' },
          startDate: { type: 'string' },
          endDate: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
        },
        required: ['company', 'role', 'bullets'],
      },
    },
    projects: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          techStack: { type: 'string' },
          dateRange: { type: 'string' },
          linkLabel: { type: 'string' },
          linkUrl: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'bullets'],
      },
    },
    education: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          institution: { type: 'string' },
          degree: { type: 'string' },
          location: { type: 'string' },
          dateRange: { type: 'string' },
          score: { type: 'string' },
          details: { type: 'string' },
        },
        required: ['institution', 'degree'],
      },
    },
    certificates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          issuer: { type: 'string' },
          date: { type: 'string' },
          credentialUrl: { type: 'string' },
        },
        required: ['title'],
      },
    },
    achievements: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'basics',
    'summary',
    'skillGroups',
    'experience',
    'projects',
    'education',
    'certificates',
    'achievements',
  ],
};

app.post('/api/parse', async (req, res) => {
  const parsedBody = parseRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Invalid upload request payload.' });
    return;
  }

  const { fileName = '', mimeType = '', dataBase64, rawText } = parsedBody.data;
  const lowerName = fileName.toLowerCase();

  try {
    const ai = getAiClient();
    const systemInstruction =
      'You extract structured resume/CV data faithfully from user-uploaded documents. Never invent experience, dates, skills, or metrics that are absent from the source document. Use empty strings for missing scalar fields and empty arrays for missing sections. Preserve all links, CGPA/percentages, project tech stacks, and bullet points accurately.';

    let interaction;

    if (rawText && rawText.trim().length > 0) {
      interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input: `Parse the following resume text into the JSON schema:\n\n${rawText.slice(0, 60000)}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: PARSE_JSON_SCHEMA,
        },
      });
    } else if (dataBase64) {
      const cleanBase64 = dataBase64.includes(',')
        ? dataBase64.split(',')[1] || ''
        : dataBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');

      if (buffer.length === 0) {
        res.status(400).json({ error: 'Uploaded file appears to be empty.' });
        return;
      }
      if (buffer.length > 8 * 1024 * 1024) {
        res.status(413).json({ error: 'File exceeds the 8 MB upload limit.' });
        return;
      }

      const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
      const isDocx =
        mimeType ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        lowerName.endsWith('.docx');
      const isPlainText = mimeType.startsWith('text/') || lowerName.endsWith('.txt');
      const isLegacyDoc = lowerName.endsWith('.doc') && !isDocx;

      if (isPdf) {
        interaction = await ai.interactions.create({
          model: GEMINI_MODEL,
          system_instruction: systemInstruction,
          input: [
            {
              type: 'document',
              mime_type: 'application/pdf',
              data: cleanBase64,
            },
            {
              type: 'text',
              text: 'Extract every section, bullet point, link, CGPA/percentage, skill group, certificate, achievement, and personal detail (if present) from this resume PDF into the JSON schema.',
            },
          ],
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PARSE_JSON_SCHEMA,
          },
        });
      } else if (isDocx) {
        const extracted = await mammoth.extractRawText({ buffer });
        const textContent = extracted.value?.trim() || '';
        if (!textContent) {
          res.status(422).json({
            error: 'Could not read text from this .docx file. Try exporting it as a PDF and uploading again.',
          });
          return;
        }
        interaction = await ai.interactions.create({
          model: GEMINI_MODEL,
          system_instruction: systemInstruction,
          input: `Parse the following resume text extracted from ${fileName} into the JSON schema:\n\n${textContent.slice(0, 60000)}`,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PARSE_JSON_SCHEMA,
          },
        });
      } else if (isPlainText) {
        const textContent = buffer.toString('utf8').trim();
        interaction = await ai.interactions.create({
          model: GEMINI_MODEL,
          system_instruction: systemInstruction,
          input: `Parse the following plain-text resume into the JSON schema:\n\n${textContent.slice(0, 60000)}`,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PARSE_JSON_SCHEMA,
          },
        });
      } else if (isLegacyDoc) {
        // Attempt text extraction fallback for RTF/plain-text saved as .doc; otherwise guide user cleanly
        const asText = buffer.toString('utf8');
        const printableRatio =
          (asText.match(/[\x20-\x7E\r\n\t]/g)?.length || 0) / Math.max(asText.length, 1);
        if (printableRatio > 0.72 && asText.trim().length > 120) {
          interaction = await ai.interactions.create({
            model: GEMINI_MODEL,
            system_instruction: systemInstruction,
            input: `Parse the following legacy .doc resume text into the JSON schema:\n\n${asText.slice(0, 60000)}`,
            generation_config: { thinking_level: 'low' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: PARSE_JSON_SCHEMA,
            },
          });
        } else {
          res.status(415).json({
            error:
              'Legacy binary .doc files cannot be parsed directly. Please re-save it as .docx or .pdf in Word/LibreOffice, or paste the resume text below.',
          });
          return;
        }
      } else {
        res.status(415).json({
          error: 'Unsupported file type. Please upload a .pdf, .docx, or .txt resume, or paste text directly.',
        });
        return;
      }
    } else {
      res.status(400).json({ error: 'Please provide a resume file or pasted text.' });
      return;
    }

    const output = interaction.output_text;
    if (!output) {
      res.status(502).json({ error: 'AI returned an empty response while parsing the resume.' });
      return;
    }

    const structured = JSON.parse(cleanJsonText(output));
    res.json({ parsed: structured });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

const tailorRequestSchema = z.object({
  resume: z.unknown(),
  jobDescription: z.string().min(20).max(25000),
  targetRole: z.string().max(180).optional(),
});

const TAILOR_JSON_SCHEMA = {
  type: 'object',
  properties: {
    matchScore: { type: 'integer', minimum: 0, maximum: 100 },
    matchedKeywords: { type: 'array', items: { type: 'string' } },
    missingKeywords: { type: 'array', items: { type: 'string' } },
    recommendedHeadline: { type: 'string' },
    recommendedSummary: { type: 'string' },
    bulletSuggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          section: { type: 'string', enum: ['experience', 'projects'] },
          itemId: { type: 'string' },
          itemTitle: { type: 'string' },
          bulletIndex: { type: 'integer' },
          original: { type: 'string' },
          suggested: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['section', 'itemId', 'itemTitle', 'bulletIndex', 'original', 'suggested', 'reason'],
      },
    },
  },
  required: [
    'matchScore',
    'matchedKeywords',
    'missingKeywords',
    'recommendedHeadline',
    'recommendedSummary',
    'bulletSuggestions',
  ],
};

app.post('/api/tailor', async (req, res) => {
  const parsedBody = tailorRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please paste a job description of at least 20 characters.' });
    return;
  }

  try {
    const ai = getAiClient();
    const { resume, jobDescription, targetRole } = parsedBody.data;
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are a candid technical recruiter and ATS specialist. Compare the candidate resume strictly against the job description. Compute a realistic integer matchScore (0-100). Extract genuine matched and missing technical/domain keywords (max 14 each). Rewrite headline and summary concisely (max 2 sentences). Provide up to 6 targeted bulletSuggestions referencing exact itemId and 0-based bulletIndex from the resume. NEVER invent false experience, employers, tools the candidate did not use, or fabricated metrics. Only sharpen phrasing and highlight truthful alignment.',
      input: `Target Role: ${targetRole || 'Not specified'}\n\nJOB DESCRIPTION:\n${jobDescription}\n\nCANDIDATE RESUME (JSON):\n${JSON.stringify(resume).slice(0, 45000)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: TAILOR_JSON_SCHEMA,
      },
    });

    const output = interaction.output_text;
    if (!output) {
      res.status(502).json({ error: 'AI returned an empty tailoring analysis.' });
      return;
    }

    const analysis = JSON.parse(cleanJsonText(output));
    res.json({ analysis });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

const polishRequestSchema = z.object({
  bullet: z.string().min(6).max(1200),
  roleContext: z.string().max(240).optional(),
  sectionType: z.enum(['experience', 'projects', 'achievements']).optional(),
});

const POLISH_JSON_SCHEMA = {
  type: 'object',
  properties: {
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          style: { type: 'string' },
          text: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['style', 'text', 'rationale'],
      },
    },
  },
  required: ['options'],
};

app.post('/api/polish', async (req, res) => {
  const parsedBody = polishRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Enter at least a short sentence before polishing.' });
    return;
  }

  try {
    const ai = getAiClient();
    const { bullet, roleContext = '', sectionType = 'experience' } = parsedBody.data;
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You rewrite a single resume bullet point into exactly 3 strong, ATS-friendly variations: "Impact-Focused", "Concise", and "Technical". Start each with a strong past-tense action verb. Keep each under 26 words. NEVER fabricate metrics, percentages, or user counts not already present in the original line—if a metric would help, leave a clear phrasing without inventing fake numbers.',
      input: `Section: ${sectionType}\nRole/Project Context: ${roleContext || 'General Software/Tech'}\nOriginal Bullet: ${bullet}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: POLISH_JSON_SCHEMA,
      },
    });

    const output = interaction.output_text;
    if (!output) {
      res.status(502).json({ error: 'AI returned an empty bullet polish response.' });
      return;
    }

    const result = JSON.parse(cleanJsonText(output));
    res.json(result);
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

const coverLetterSchema = z.object({
  resume: z.unknown(),
  company: z.string().max(180).optional(),
  role: z.string().max(180).optional(),
  recipient: z.string().max(180).optional(),
  tone: z.enum(['professional', 'confident', 'fresher']).default('professional'),
  jobDescription: z.string().min(20).max(25000),
});

const COVER_LETTER_JSON_SCHEMA = {
  type: 'object',
  properties: {
    subject: { type: 'string' },
    greeting: { type: 'string' },
    bodyParagraphs: {
      type: 'array',
      items: { type: 'string' },
    },
    signOff: { type: 'string' },
  },
  required: ['subject', 'greeting', 'bodyParagraphs', 'signOff'],
};

app.post('/api/cover-letter', async (req, res) => {
  const parsedBody = coverLetterSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please paste a job description (at least 20 characters).' });
    return;
  }

  try {
    const ai = getAiClient();
    const { resume, company, role, recipient, tone, jobDescription } = parsedBody.data;
    const toneInstruction =
      tone === 'fresher'
        ? 'Write as an eager, capable recent graduate / fresher who emphasizes academic foundations, hands-on projects, fast learning, and genuine engineering curiosity—without sounding apologetic about limited full-time experience.'
        : tone === 'confident'
          ? 'Write with crisp executive confidence, leading with measurable outcomes and technical ownership.'
          : 'Write in a polished, warm, professional tone suitable for enterprise and product-team recruiters.';

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: `You draft tailored, recruiter-ready cover letters grounded strictly in the candidate's real resume JSON. ${toneInstruction} The user may paste plain-language instructions directly alongside the Job Description (for example: "keep it concise", "under 150 words", "highlight my React project", "mention I can join immediately"). Follow any such user instructions first (including length or paragraph count overrides); otherwise default to 3 to 4 tight paragraphs (total 220–320 words). NEVER invent employers, degrees, metrics, or technologies not present in the resume or explicitly supplied by the user. Avoid generic filler like "I am writing to express my keen interest in the role." For the "signOff" field, return ONLY the closing phrase (e.g., "Sincerely," or "Warm regards,") WITHOUT including the candidate's name.`,
      input: `Company: ${company || 'Hiring Company'}\nRole: ${role || 'Target Role'}\nRecipient: ${recipient || 'Hiring Manager'}\n\nJOB DESCRIPTION:\n${jobDescription}\n\nCANDIDATE RESUME (JSON):\n${JSON.stringify(resume).slice(0, 40000)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: COVER_LETTER_JSON_SCHEMA,
      },
    });

    const output = interaction.output_text;
    if (!output) {
      res.status(502).json({ error: 'AI returned an empty cover letter response.' });
      return;
    }

    const letter = JSON.parse(cleanJsonText(output));
    res.json({ letter });
  } catch (err) {
    const info = extractGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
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
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`FolioCV server listening on http://localhost:${port}`);
  });
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(__filename) &&
  !process.env.VERCEL;

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;