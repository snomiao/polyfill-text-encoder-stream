import { describe, expect, it } from "bun:test";
import PolyfillTextEncoderStream from "./index";

async function collect(readable: ReadableStream<Uint8Array>) {
  const chunks: Uint8Array[] = [];
  for await (const chunk of readable as any as AsyncIterable<Uint8Array>)
    chunks.push(chunk);
  return chunks;
}

describe("PolyfillTextEncoderStream", () => {
  it("encodes strings to UTF-8 bytes", async () => {
    const stream = new PolyfillTextEncoderStream();
    const writer = stream.writable.getWriter();
    writer.write("héllo");
    writer.write(" 世界 🌍");
    writer.close();
    const chunks = await collect(stream.readable);
    expect(chunks).toHaveLength(2);
    const bytes = new Uint8Array(chunks.flatMap((c) => [...c]));
    expect(new TextDecoder().decode(bytes)).toBe("héllo 世界 🌍");
    expect(stream.closed).toBe(true);
  });

  it("passes Uint8Array chunks through unchanged", async () => {
    const stream = new PolyfillTextEncoderStream();
    const writer = stream.writable.getWriter();
    const input = new Uint8Array([1, 2, 3]);
    writer.write(input);
    writer.close();
    expect(await collect(stream.readable)).toEqual([input]);
  });

  it("works with pipeThrough", async () => {
    const source = new ReadableStream<string>({
      start(controller) {
        controller.enqueue("a");
        controller.enqueue("b");
        controller.close();
      },
    });
    const chunks = await collect(
      source.pipeThrough(new PolyfillTextEncoderStream() as any),
    );
    expect(chunks.map((c) => new TextDecoder().decode(c))).toEqual(["a", "b"]);
  });

  it("errors the readable side on abort", async () => {
    const stream = new PolyfillTextEncoderStream();
    const reason = new Error("boom");
    await stream.writable.abort(reason);
    expect(stream.closed).toBe(true);
    await expect(stream.readable.getReader().read()).rejects.toBe(reason);
  });
});
