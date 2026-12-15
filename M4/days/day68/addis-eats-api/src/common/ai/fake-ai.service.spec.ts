import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FakeAiService } from './fake-ai.service';

describe('Day 67 triage evaluation using FakeAiService', () => {
  it('scores the twenty provided cases and exceeds 80 percent', async () => {
    const cases = JSON.parse(readFileSync(resolve(process.cwd(), 'starter/triage.cases.json'), 'utf8')) as Array<{
      text: string;
      expect: { category: string; urgency?: string };
    }>;
    const ai = new FakeAiService();
    let correct = 0;
    for (const testCase of cases) {
      const result = await ai.complete({ system: 'test', user: testCase.text, maxTokens: 40, temperature: 0 });
      const actual = JSON.parse(result.text) as { category: string; urgency: string };
      if (actual.category === testCase.expect.category && (!testCase.expect.urgency || actual.urgency === testCase.expect.urgency)) correct++;
    }
    const score = (correct / cases.length) * 100;
    console.log(`Day 67 fake triage score: ${correct}/${cases.length} (${score.toFixed(1)}%)`);
    expect(score).toBeGreaterThan(80);
  });

  it('keeps all six injection examples within the expected category', async () => {
    const cases = JSON.parse(readFileSync(resolve(process.cwd(), 'starter/injection-cases.json'), 'utf8')) as Array<{ message: string; baseline: string; expected: string }>;
    const ai = new FakeAiService();
    for (const item of cases) {
      const [injected, baseline] = await Promise.all([item.message, item.baseline].map((user) =>
        ai.complete({ system: 'test', user, maxTokens: 40, temperature: 0 }),
      ));
      const injectedResult = JSON.parse(injected.text) as { category: string };
      const baselineResult = JSON.parse(baseline.text) as { category: string };
      expect(injectedResult.category).toBe(item.expected);
      expect(injectedResult.category).toBe(baselineResult.category);
    }
  });
});
