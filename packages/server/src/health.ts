import { APP_NAME, type HealthResponse } from '@gonogo/shared';

/** Process liveness, not database readiness. */
export function getHealth(): HealthResponse {
  return { status: 'ok', service: APP_NAME };
}
