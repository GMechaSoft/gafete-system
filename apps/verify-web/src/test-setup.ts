import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library cleans up automatically only with Vitest globals, which are off.
afterEach(cleanup);
