import { afterEach, describe, it, expect, vi } from 'vitest';
import { dailySummary } from '@/services/summary-service';
const fallback = {
  source: 'deterministic' as const,
  facts: '2 responsibilities completed today.',
  suggestions: 'Consider checking with your circle.',
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe('optional summary adapter', () => {
  it('does not contact a provider with the feature disabled', async () => {
    vi.stubEnv('AI_SUMMARY_ENABLED', 'false');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await dailySummary(fallback)).toEqual(fallback);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('falls back when the provider is unavailable', async () => {
    vi.stubEnv('AI_SUMMARY_ENABLED', 'true');
    vi.stubEnv('OPENAI_API_KEY', 'fictional-test-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await dailySummary(fallback)).toEqual(fallback);
  });
  it('keeps facts deterministic and sends only aggregate counts', async () => {
    vi.stubEnv('AI_SUMMARY_ENABLED', 'true');
    vi.stubEnv('OPENAI_API_KEY', 'fictional-test-key');
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                suggestions: 'Discuss the open responsibilities together.',
              }),
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetch);
    const result = await dailySummary(fallback);
    expect(result.facts).toBe(fallback.facts);
    expect(result.source).toBe('ai');
    const request = JSON.parse(fetch.mock.calls[0][1].body);
    expect(request.store).toBe(false);
    expect(request.messages[1].content).toBe(fallback.facts);
    expect(request.tools).toBeUndefined();
  });
  it('rejects medical advice and invalid responses', async () => {
    vi.stubEnv('AI_SUMMARY_ENABLED', 'true');
    vi.stubEnv('OPENAI_API_KEY', 'fictional-test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"suggestions":"Change medication dosage."}' } }],
        }),
      }),
    );
    expect(await dailySummary(fallback)).toEqual(fallback);
  });
});
