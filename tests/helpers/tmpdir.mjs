// Node helpers for tests (the tsconfig has no Node types, so keep them in JS).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const makeTmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pip-lb-'));
export const removeDir = dir => fs.rmSync(dir, { recursive: true, force: true });
