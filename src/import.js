import { BlobReader, ZipReader } from '@zip.js/zip.js';
import { createFitnessParser } from './fitness.js';

export async function importFitness(file, progress = () => {}) {
  const parser = createFitnessParser();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let processed = 0;
  let reported = -1;
  let total = file.size;
  const sink = new WritableStream({
    write(chunk) {
      parser.push(decoder.decode(chunk, { stream: true }));
      processed += chunk.length;
      const percent = Math.min(100, Math.floor(processed / total * 100));
      if (percent > reported) {
        reported = percent;
        progress(percent);
      }
    },
  });

  if (/\.zip$/i.test(file.name)) {
    const zip = new ZipReader(new BlobReader(file), { useWebWorkers: false });
    try {
      const entries = await zip.getEntries();
      const entry = entries.find(({ filename, directory }) => !directory && /(?:^|\/)export\.xml$/i.test(filename));
      if (!entry) throw new Error('No export.xml found in this ZIP. Choose the original Apple Health export.');
      total = entry.uncompressedSize;
      await entry.getData(sink, { checkSignature: true });
    } finally {
      await zip.close();
    }
  } else if (/\.xml$/i.test(file.name)) {
    await file.stream().pipeTo(sink);
  } else {
    throw new Error('Choose an Apple Health export in ZIP or XML format.');
  }
  parser.push(decoder.decode());
  return parser.finish();
}
