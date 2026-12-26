// The teddy's body: the parts he is sewn from and how they hang together. Shared by the teddy you press (teddy.js) and the one made of
// stars (scenes/bear.js).
import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, MathUtils, Matrix4, Vector2, Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

/** at: the joint, on the part it hangs from. mid, size: its middle from there, and its half-sizes. taper: wider downwards. flat: 1 for flat ends. */
export const PARTS = [
  { name: "body", at: [0, 0.1, 0], mid: [0, 0.9, 0], size: [0.9, 1, 0.8], taper: 0.13, flat: 1, fur: 0.1, detail: 12 },
  { name: "head", on: "body", at: [0, 1.66, 0], mid: [0, 0.66, 0.06], size: [0.96, 0.8, 0.79], taper: 0.09, flat: 0, fur: 0.1, detail: 13 },
  { name: "muzzle", on: "head", at: [0, 0.45, 0.64], mid: [0, 0, 0], size: [0.4, 0.3, 0.31], taper: 0.06, flat: 0, fur: 0.045, detail: 7 },
  { name: "earL", on: "head", at: [-0.62, 1.17, 0.0], mid: [0, 0.16, 0], size: [0.34, 0.34, 0.17], taper: 0, flat: 0, fur: 0.07, detail: 7 },
  { name: "earR", on: "head", at: [0.62, 1.17, 0.0], mid: [0, 0.16, 0], size: [0.34, 0.34, 0.17], taper: 0, flat: 0, fur: 0.07, detail: 7 },
  { name: "armL", on: "body", at: [-0.72, 1.42, 0.12], mid: [0, -0.44, 0], size: [0.25, 0.6, 0.25], taper: 0.2, flat: 0, fur: 0.085, detail: 8 },
  { name: "armR", on: "body", at: [0.72, 1.42, 0.12], mid: [0, -0.44, 0], size: [0.25, 0.6, 0.25], taper: 0.2, flat: 0, fur: 0.085, detail: 8 },
  { name: "legL", at: [-0.47, 0.34, 0.22], mid: [0, -0.42, 0], size: [0.32, 0.56, 0.34], taper: 0.18, flat: 1, fur: 0.085, detail: 9 },
  { name: "legR", at: [0.47, 0.34, 0.22], mid: [0, -0.42, 0], size: [0.32, 0.56, 0.34], taper: 0.18, flat: 1, fur: 0.085, detail: 9 },
];
const N = PARTS.length;

/** The point of a part's skin in direction d from its middle. The same formula is in GLSL below. */
const skinAt = ({ mid, size, taper, flat }, [x, y, z]) => {
  const w = 1 - taper * y, s = y * 1.3, v = flat ? s / (1 + s ** 6) ** (1 / 6) : y;
  return [mid[0] + x * size[0] * w, mid[1] + v * size[1], mid[2] + z * size[2] * w];
};
export const ON_PART = /* glsl */ `
  uniform mat4 uPart[${N}];
  uniform vec3 uMid[${N}], uSize[${N}];
  uniform vec2 uForm[${N}];
  vec3 onPart(int i, vec3 d) {
    float w = 1. - uForm[i].x * d.y, s = d.y * 1.3, v = uForm[i].y > .5 ? s / pow(1. + pow(abs(s), 6.), 1. / 6.) : d.y;
    return (uPart[i] * vec4(uMid[i] + uSize[i] * vec3(d.x * w, v, d.z * w), 1.)).xyz;
  }
`;

/** His joints as nested groups, and the uniforms that follow them. */
export function rig() {
  const root = new Group(), joints = {};
  for (const { name, on, at } of PARTS) {
    joints[name] = new Group();
    joints[name].position.set(...at);
    (joints[on] ?? root).add(joints[name]);
  }
  joints.legL.rotation.order = joints.legR.rotation.order = "YXZ";
  const uniforms = {
    uPart: { value: PARTS.map(p => joints[p.name].matrixWorld) },
    uMid: { value: PARTS.map(p => new Vector3(...p.mid)) }, uSize: { value: PARTS.map(p => new Vector3(...p.size)) },
    uForm: { value: PARTS.map(p => new Vector2(p.taper, p.flat)) },
  };
  return { root, joints, uniforms };
}

/** Turns an arm so that its paw comes to a point, palm facing a way. */
export function aim(joint, paw, palm) {
  const y = new Vector3(...paw).sub(joint.position), long = y.length(), z = new Vector3(...palm);
  y.divideScalar(-long);
  z.addScaledVector(y, -z.dot(y)).normalize();
  joint.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z));
  joint.scale.y = MathUtils.clamp(long / 0.8, 0.86, 1.2);
}

/** All his skin as one surface. aSkin: number of the part, length of its fur. Positions are measured from the part's joint. */
export function skin() {
  const position = [], normal = [], which = [], index = [];
  PARTS.forEach((part, i) => {
    let ball = new IcosahedronGeometry(1, part.detail);
    ball.deleteAttribute("uv");
    ball.deleteAttribute("normal");
    ball = mergeVertices(ball);
    const p = ball.attributes.position, first = which.length / 2;
    for (let v = 0; v < p.count; v++) p.setXYZ(v, ...skinAt(part, [p.getX(v), p.getY(v), p.getZ(v)]));
    ball.computeVertexNormals();
    position.push(...p.array);
    normal.push(...ball.attributes.normal.array);
    for (let v = 0; v < p.count; v++) which.push(i, part.fur);
    index.push(...Array.from(ball.index.array, v => v + first));
  });
  const g = new BufferGeometry();
  g.setIndex(index);
  for (const [name, data, n] of [["position", position, 3], ["normal", normal, 3], ["aSkin", which, 2]]) g.setAttribute(name, new BufferAttribute(new Float32Array(data), n));
  return g;
}
