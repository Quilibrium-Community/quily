import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function readObservationFile(destination: string): Promise<unknown> {
  try {
    const text = await readFile(destination, 'utf8');
    try {
      return JSON.parse(text);
    } catch (error) {
      if (error instanceof SyntaxError) return undefined;
      throw error;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export async function writeAtomicFile(destination: string, text: string): Promise<void> {
  const temporary = `${destination}.${randomUUID()}.tmp`;
  await mkdir(dirname(destination), { recursive: true });
  try {
    await writeFile(temporary, text, 'utf8');
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

const pending = new Map<string, Promise<unknown>>();

export async function saveObservation<T extends { observedAt: string }>(
  destination: string,
  observation: T,
  parse: (value: unknown) => T | undefined,
): Promise<T> {
  const previous = pending.get(destination);
  const update = (async () => {
    await previous?.catch(() => undefined);
    const stored = parse(await readObservationFile(destination));
    if (stored && Date.parse(stored.observedAt) >= Date.parse(observation.observedAt)) return stored;
    await writeAtomicFile(destination, JSON.stringify(observation, null, 2) + '\n');
    return observation;
  })();
  pending.set(destination, update);
  try {
    return await update;
  } finally {
    if (pending.get(destination) === update) pending.delete(destination);
  }
}
