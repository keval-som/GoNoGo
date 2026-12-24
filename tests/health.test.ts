import { describe, expect, it } from 'vitest';
import { getHealth } from '../packages/server/src/health';

describe('health', () => {
  it('reports application liveness without requiring external services', () => {
    expect(getHealth()).toEqual({ status: 'ok', service: 'GoNoGo' });
  });
});
