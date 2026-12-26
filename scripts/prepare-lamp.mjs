// The teaching asset has outward normals but reversed winding on its side walls.
// Work on a separate copy. Preserve vertex data, materials, part metadata, clips and the original GLB.
import { readFile, writeFile } from 'node:fs/promises';
import { Vector3 } from 'three';
export function faceOutwards(input) {
  const bytes = Buffer.from(input);
  const length = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + length));
  if (gltf.meshes?.length !== 5 || gltf.buffers.length !== 1 || gltf.buffers[0].uri)
    throw Error('台灯教学模型已变化，请核对零件。');
  function address(id, component, type) {
    const a = gltf.accessors[id],
      v = gltf.bufferViews[a.bufferView];
    if (a.componentType !== component || a.type !== type || a.sparse || v.buffer !== 0)
      throw Error('台灯的顶点布局已变化。');
    const start = 28 + length + (v.byteOffset || 0) + (a.byteOffset || 0),
      step = v.byteStride || (type === 'SCALAR' ? 2 : 12);
    return i => {
      if (i < 0 || i >= a.count) throw Error('台灯面片越界。');
      return start + step * i;
    };
  }
  const vector = id => {
    const offset = address(id, 5126, 'VEC3');
    return index => {
      const p = offset(index);
      return new Vector3(bytes.readFloatLE(p), bytes.readFloatLE(p + 4), bytes.readFloatLE(p + 8));
    };
  };
  let fixed = 0,
    faces = 0;
  for (const mesh of gltf.meshes)
    for (const part of mesh.primitives) {
      const position = vector(part.attributes.POSITION),
        normal = vector(part.attributes.NORMAL);
      const index = address(part.indices, 5123, 'SCALAR');
      const count = gltf.accessors[part.indices].count;
      if ((part.mode ?? 4) !== 4 || count % 3) throw Error('台灯需要使用三角网格。');
      for (let i = 0; i < count; i += 3) {
        const a = bytes.readUInt16LE(index(i)),
          b = bytes.readUInt16LE(index(i + 1)),
          c = bytes.readUInt16LE(index(i + 2));
        const ref = normal(a).add(normal(b)).add(normal(c));
        const cross = position(b)
          .sub(position(a))
          .cross(position(c).sub(position(a)));
        if (cross.dot(ref) < 0) {
          bytes.writeUInt16LE(c, index(i + 1));
          bytes.writeUInt16LE(b, index(i + 2));
          fixed++;
        }
        faces++;
      }
    }
  return { bytes, fixed, faces };
}

export async function prepareLamp() {
  const prefix = 'public/learn/kits/';
  const input = await readFile(prefix + 'wn-3d-lamp.glb');
  const result = faceOutwards(input);
  const path = prefix + 'lamp-studio.glb';
  const prior = await readFile(path).catch(e => {
    if (e.code !== 'ENOENT') throw e;
    return null;
  });
  if (!prior?.equals(result.bytes)) await writeFile(path, result.bytes);
  return result;
}
