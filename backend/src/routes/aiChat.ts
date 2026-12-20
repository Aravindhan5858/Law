import { Router, Request, Response } from 'express';
import axios from 'axios';
import { vectorSearchService } from '../services/vectorSearchService';

const router = Router();

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

function buildFallbackAnswer(message: string, results: any[]): string {
  if (results.length === 0) {
    return `I could not find a strong match for "${message}". Please add the key facts: what happened, who was involved, when and where it happened, and whether there were injuries or financial loss.`;
  }

  const matches = results.slice(0, 3).map((result: any, index: number) =>
    `${index + 1}. **Section ${result.section_number} - ${result.title}** (${result.act_name || 'Indian law'})\n${result.text || result.definition || result.punishment || ''}`
  );

  return `Here are the closest matches in the legal index:\n\n${matches.join('\n\n')}\n\nThis is general information, not legal advice. Share more details if you want a narrower explanation or next steps.`;
}

function getGreetingResponse(message: string): string | null {
  const normalized = message.toLowerCase().replace(/[!?.]/g, '').trim();
  const greetings = new Set([
    'hi',
    'hello',
    'hey',
    'hi there',
    'hello there',
    'good morning',
    'good afternoon',
    'good evening',
  ]);

  if (!greetings.has(normalized)) return null;

  return 'Hello! I can help you understand an Indian legal issue, identify relevant laws, or explain possible next steps. Tell me what happened, who was involved, and what result or information you need.';
}

function getKeywordMatches(message: string): any[] {
  const normalized = message.toLowerCase();
  const keywordSections: Array<{ terms: string[]; section: string }> = [
    { terms: ['murder', 'killed', 'homicide'], section: '302' },
    { terms: ['theft', 'stole', 'stolen', 'phone stolen'], section: '378' },
    { terms: ['robbery', 'robbed', 'loot'], section: '390' },
    { terms: ['assault', 'hit', 'punched', 'beaten', 'slapped'], section: '323' },
    { terms: ['threat', 'threatened', 'intimidation'], section: '506' },
    { terms: ['fraud', 'cheated', 'scam', 'deceived'], section: '420' },
    { terms: ['rape', 'sexual assault'], section: '376' },
    { terms: ['molestation', 'harassment', 'inappropriate touch'], section: '354' },
  ];

  const matches: any[] = [];
  for (const rule of keywordSections) {
    if (rule.terms.some((term) => normalized.includes(term))) {
      matches.push(...vectorSearchService.search(rule.section, 1));
    }
  }
  return matches;
}

router.post('/', async (req: Request, res: Response) => {
  const { message, history = [] } = req.body as {
    message?: unknown;
    history?: ChatHistoryItem[];
  };

  if (!message || typeof message !== 'string' || message.trim().length < 2) {
    return res.status(400).json({ error: 'A query message is required.' });
  }

  const cleanMessage = message.trim().slice(0, 2000);

  try {
    const greeting = getGreetingResponse(cleanMessage);
    if (greeting) {
      return res.json({ answer: greeting, sources: [], fallback: true });
    }

    const keywordResults = getKeywordMatches(cleanMessage);
    const semanticResults = vectorSearchService.search(cleanMessage, 3);
    const results = [...keywordResults, ...semanticResults].filter((result, index, all) =>
      all.findIndex((item) => item.section_number === result.section_number) === index
    ).slice(0, 3);
    const sources = results.map((result: any) => ({
      section: result.section_number,
      act: result.act_name || '',
      title: result.title,
      description: result.text || result.definition || '',
      punishment: result.punishment || '',
      score: result.score,
    }));

    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey) {
      try {
        const context = sources.map((source) =>
          `Section ${source.section}, ${source.title}, ${source.act}: ${source.description} Punishment: ${source.punishment}`
        ).join('\n');

        const messages = [
          {
            role: 'system',
            content: `You are NyayaDesk's legal information assistant for Indian law. Answer clearly and briefly using only the provided legal context when it is relevant. State that the information is general and advise consulting a qualified lawyer for specific cases. Do not guarantee legal outcomes.`,
          },
          ...history
            .filter((item) => item && (item.role === 'user' || item.role === 'assistant'))
            .slice(-6)
            .map((item) => ({ role: item.role, content: item.content.slice(0, 1000) })),
          { role: 'user', content: `Question: ${cleanMessage}\n\nLegal context:\n${context || 'No strong matching provisions found.'}` },
        ];

        const response = await axios.post(
          process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions',
          { model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages, temperature: 0.2, max_tokens: 500 },
          { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 15000 }
        );

        const answer = response.data?.choices?.[0]?.message?.content;
        if (typeof answer === 'string' && answer.trim()) {
          return res.json({ answer: answer.trim(), sources, fallback: false });
        }
      } catch (error) {
        console.warn('[AI Chat] External provider unavailable; using indexed search fallback:', error instanceof Error ? error.message : error);
      }
    }

    return res.json({
      answer: buildFallbackAnswer(cleanMessage, results),
      sources,
      fallback: true,
    });
  } catch (error) {
    console.error('[AI Chat Error]', error);
    return res.status(500).json({ error: 'The AI assistant could not process this query.' });
  }
});

export default router;
