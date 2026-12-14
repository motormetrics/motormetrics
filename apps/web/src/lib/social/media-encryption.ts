// Version 1 stores independent AES-GCM chunks so a video seek only needs
// the chunks that overlap the requested range. Each chunk is IV | data | tag.
const chunkSize = 1024 * 1024;
const ivSize = 12;
const overhead = ivSize + 16;
const storedChunkSize = chunkSize + overhead;
export const encryptedContentType = "application/octet-stream";

export interface ByteRange {
  start: number;
  end: number;
}

export class InvalidMedia extends Error {}

export function encryptedSize(size: number) {
  return size + Math.ceil(size / chunkSize) * overhead;
}

export function encryptedRange(range: ByteRange, size: number): ByteRange {
  return {
    start: Math.floor(range.start / chunkSize) * storedChunkSize,
    end:
      Math.min(
        (Math.floor(range.end / chunkSize) + 1) * storedChunkSize,
        encryptedSize(size),
      ) - 1,
  };
}

function parameters(
  iv: Uint8Array<ArrayBuffer>,
  id: string,
  size: number,
  index: number,
) {
  return {
    name: "AES-GCM",
    iv,
    additionalData: new TextEncoder().encode(
      `social/v1/${id}/${size}/${index}`,
    ),
  };
}

export async function encryptMedia(file: Blob, id: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
  ]);
  let offset = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const chunk = await file.slice(offset, offset + chunkSize).arrayBuffer();
      const iv = crypto.getRandomValues(new Uint8Array(ivSize));
      const encrypted = await crypto.subtle.encrypt(
        parameters(iv, id, file.size, offset / chunkSize),
        key,
        chunk,
      );
      const output = new Uint8Array(ivSize + encrypted.byteLength);
      output.set(iv);
      output.set(new Uint8Array(encrypted), ivSize);
      controller.enqueue(output);
      offset += chunk.byteLength;
      if (offset === file.size) controller.close();
    },
  });
  return { stream, key: btoa(String.fromCharCode(...bytes)) };
}

export async function decryptMedia(
  stream: ReadableStream<Uint8Array>,
  encodedKey: string,
  asset: { id: string; sizeBytes: number },
  range: ByteRange = { start: 0, end: asset.sizeBytes - 1 },
) {
  const bytes = Uint8Array.from(atob(encodedKey), (char) => char.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "decrypt",
  ]);
  const buffer = new Uint8Array(
    Math.min(storedChunkSize, encryptedSize(asset.sizeBytes)),
  );
  let index = Math.floor(range.start / chunkSize);
  const last = Math.floor(range.end / chunkSize);
  let filled = 0;

  // Network reads may split or combine chunks. Authenticate a full chunk
  // before emitting any plaintext, including on partial video requests.
  return stream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      async transform(input, controller) {
        let offset = 0;
        while (offset < input.length) {
          if (index > last) throw new InvalidMedia();
          const start = index * chunkSize;
          const needed =
            Math.min(chunkSize, asset.sizeBytes - start) + overhead;
          const count = Math.min(needed - filled, input.length - offset);
          buffer.set(input.subarray(offset, offset + count), filled);
          offset += count;
          filled += count;
          if (filled < needed) continue;
          const clear = await crypto.subtle
            .decrypt(
              parameters(
                buffer.subarray(0, ivSize),
                asset.id,
                asset.sizeBytes,
                index,
              ),
              key,
              buffer.subarray(ivSize, needed),
            )
            .catch(() => {
              throw new InvalidMedia();
            });
          controller.enqueue(
            new Uint8Array(clear).subarray(
              Math.max(0, range.start - start),
              range.end - start + 1,
            ),
          );
          filled = 0;
          index++;
        }
      },
      flush() {
        if (index <= last) throw new InvalidMedia();
      },
    }),
  );
}
