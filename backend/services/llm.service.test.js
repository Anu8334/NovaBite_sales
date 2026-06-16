import test from 'node:test';
import assert from 'node:assert';
import { cleanSQL } from './llm.service.js';

test('cleanSQL - should strip markdown block wrapper with sql indicator', () => {
  const input = "```sql\nSELECT * FROM sales;\n```";
  const expected = "SELECT * FROM sales";
  assert.strictEqual(cleanSQL(input), expected);
});

test('cleanSQL - should strip markdown block wrapper without sql indicator', () => {
  const input = "```\nSELECT * FROM sales;\n```";
  const expected = "SELECT * FROM sales";
  assert.strictEqual(cleanSQL(input), expected);
});

test('cleanSQL - should strip trailing semicolon and whitespaces', () => {
  const input = "SELECT * FROM sales;   ";
  const expected = "SELECT * FROM sales";
  assert.strictEqual(cleanSQL(input), expected);
});

test('cleanSQL - should handle empty or null input values', () => {
  assert.strictEqual(cleanSQL(null), '');
  assert.strictEqual(cleanSQL(undefined), '');
  assert.strictEqual(cleanSQL(''), '');
});
