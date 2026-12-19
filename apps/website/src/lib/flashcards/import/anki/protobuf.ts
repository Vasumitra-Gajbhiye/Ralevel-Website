// Just enough protobuf to read Anki's media list and note type settings.

export type ProtobufField = { number: number; value: number | Uint8Array };

const decoder = new TextDecoder();
export const utf8 = (bytes: Uint8Array) => decoder.decode(bytes);

export function readProtobuf(data: Uint8Array): ProtobufField[] {
  const fields: ProtobufField[] = [];
  let at = 0;
  const varint = () => {
    let value = 0;
    let scale = 1;
    for (;;) {
      if (at >= data.length) throw new Error("Unexpected end of protobuf");
      const byte = data[at++];
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) return value;
      scale *= 128;
    }
  };

  while (at < data.length) {
    const key = varint();
    const number = Math.floor(key / 8);
    const wire = key % 8;
    if (wire === 0) fields.push({ number, value: varint() });
    else if (wire === 1) at += 8;
    else if (wire === 5) at += 4;
    else if (wire === 2) {
      const length = varint();
      if (at + length > data.length) throw new Error("Unexpected end of protobuf");
      fields.push({ number, value: data.subarray(at, at + length) });
      at += length;
    } else throw new Error("Unknown protobuf field");
  }
  return fields;
}
