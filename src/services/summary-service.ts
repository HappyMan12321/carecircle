import 'server-only';
import { z } from 'zod';
type Summary = { source: 'deterministic' | 'ai'; facts: string; suggestions: string };
export async function dailySummary(fallback: Summary): Promise<Summary> {
  if (process.env.AI_SUMMARY_ENABLED !== 'true' || !process.env.OPENAI_API_KEY) return fallback;
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4.1-mini',
        temperature: 0,
        store: false,
        max_tokens: 150,
        messages: [
          {
            role: 'system',
            content:
              'You help coordinate everyday family responsibilities. Return JSON with one suggestions string, suggesting only discussion of responsibilities. Never provide medical, diagnosis, treatment, dosage, or emergency advice. Never infer facts. You cannot change records. Do not ask for personal data.',
          },
          { role: 'user', content: fallback.facts },
        ],
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return fallback;
    const result = await response.json();
    const content = z
      .object({ suggestions: z.string().min(1).max(600) })
      .parse(JSON.parse(result.choices?.[0]?.message?.content || '{}'));
    if (/medic|diagnos|dosage|treatment|emergency|symptom|prescri/i.test(content.suggestions))
      return fallback;
    return { ...fallback, source: 'ai', suggestions: content.suggestions };
  } catch {
    return fallback;
  }
}
