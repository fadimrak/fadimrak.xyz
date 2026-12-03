import { convertFile, DEFAULT_SETTINGS, getTargetFormats } from './lib/converters';
import { extensionOf, identify, renamed } from './lib/identify';
import { runInWorker, runsOnMainThread } from './lib/worker-pool';

export async function inspect(file: File) {
  let from = extensionOf(file.name);
  let targets = getTargetFormats(from);
  if (!targets.length) {
    const detected = await identify(file);
    if (!('ext' in detected)) return null;
    from = detected.ext;
    file = renamed(file, from);
    targets = getTargetFormats(from);
  }
  return targets.length ? { file, targets } : null;
}

export function convert(file: File, target: string, onProgress: (progress: number) => void) {
  const source = extensionOf(file.name);
  const settings = { ...DEFAULT_SETTINGS };
  if (runsOnMainThread(source, target)) return convertFile(file, target, settings, onProgress);
  return runInWorker(crypto.randomUUID(), file, target, settings, onProgress);
}
