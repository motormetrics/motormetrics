import {
  decryptMedia,
  encryptedSize,
  encryptMedia,
  InvalidMedia,
} from "@web/lib/social/media-encryption";
import { expect, it } from "vitest";

it("should decrypt a seek across chunk boundaries even when network reads split the IV or tag", async () => {
  const boundary = 1024 * 1024;
  const file = new Blob([new Uint8Array(boundary - 3), "abcdefghi"]);
  const asset = { id: crypto.randomUUID(), sizeBytes: file.size };
  const { key, stream } = await encryptMedia(file, asset.id);
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  expect(bytes.length).toBe(encryptedSize(file.size));
  const network = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, 5));
      controller.enqueue(bytes.subarray(5, encryptedSize(boundary) - 4));
      controller.enqueue(bytes.subarray(encryptedSize(boundary) - 4));
      controller.close();
    },
  });
  const clear = await decryptMedia(network, key, asset, {
    start: boundary - 2,
    end: boundary + 2,
  });
  expect(await new Response(clear).text()).toBe("bcdef");
});

it("should reject a changed, truncated, extended or substituted upload", async () => {
  const file = new Blob(["example draft"]);
  const asset = { id: crypto.randomUUID(), sizeBytes: file.size };
  const { key, stream } = await encryptMedia(file, asset.id);
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const other = await encryptMedia(file, asset.id);
  expect(key).not.toBe(other.key);
  await other.stream.cancel();

  async function read(data: Blob, id = asset.id, secret = key) {
    const clear = await decryptMedia(data.stream(), secret, { ...asset, id });
    return clear.pipeTo(new WritableStream());
  }
  const original = new Blob([bytes]);
  await expect(read(original, crypto.randomUUID())).rejects.toThrow(
    InvalidMedia,
  );
  await expect(read(original, asset.id, other.key)).rejects.toThrow(
    InvalidMedia,
  );
  await expect(read(original.slice(0, -1))).rejects.toThrow(InvalidMedia);
  await expect(read(new Blob([bytes, "extra"]))).rejects.toThrow(InvalidMedia);
  bytes[12] ^= 1;
  await expect(read(new Blob([bytes]))).rejects.toThrow(InvalidMedia);
});
