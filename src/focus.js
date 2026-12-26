// Softens what lies behind the subject, like a camera with a large lens: lights far back turn into soft discs.
import { HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget } from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";

const TAPS = 40;
const COMMON = /* glsl */ `
  uniform sampler2D tColour, tDepth;
  uniform vec2 uLens, uFocus;   // near and far plane; where softness begins, and where it is complete
  varying vec2 vUv;
  float soft(vec2 uv) {
    float z = uLens.x * uLens.y / (uLens.y - texture2D(tDepth, uv).r * (uLens.y - uLens.x));
    return smoothstep(uFocus.x, uFocus.y, z);
  }
`;
const quad = (fragment, uniforms) => new FullScreenQuad(new ShaderMaterial({
  uniforms, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: COMMON + fragment, depthTest: false, depthWrite: false,
}));

export class Focus extends Pass {
  constructor(camera) {
    super();
    this.camera = camera;
    this.focus = new Vector2(9, 14);
    this.target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    this.uniforms = { tColour: { value: null }, tDepth: { value: null }, uLens: { value: new Vector2() }, uFocus: { value: this.focus }, uSize: { value: new Vector2(1, 1) }, tSoft: { value: this.target.texture } };
    // At half size: the average of a disc around each point, leaving out whatever is sharp.
    this.spread = quad(/* glsl */ `
      uniform vec2 uSize;
      void main() {
        float reach = .017 * uSize.y * soft(vUv), all = 0.;
        vec3 sum = vec3(0.);
        for (int i = 0; i < ${TAPS}; i++) {
          float r = sqrt((float(i) + .5) / ${TAPS}.) * reach, a = float(i) * 2.39996;
          vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uSize;
          float w = smoothstep(.02, .5, soft(uv)) + 1e-4;
          sum += min(texture2D(tColour, uv).rgb, vec3(9.)) * w; all += w;
        }
        gl_FragColor = vec4(sum / all, 1.);
      }`, this.uniforms);
    this.join = quad(/* glsl */ `
      uniform sampler2D tSoft;
      uniform vec2 uSize;
      void main() {
        vec2 e = .25 / uSize;
        float s = (soft(vUv + e) + soft(vUv - e) + soft(vUv + vec2(e.x, -e.y)) + soft(vUv + vec2(-e.x, e.y))) * .25;
        gl_FragColor = vec4(mix(texture2D(tColour, vUv).rgb, texture2D(tSoft, vUv).rgb, smoothstep(.03, .45, s)), 1.);
      }`, this.uniforms);
  }
  setSize(w, h) {
    this.uniforms.uSize.value.set(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.target.setSize(...this.uniforms.uSize.value);
  }
  render(renderer, write, read) {
    const { uniforms: u, camera } = this;
    u.tColour.value = read.texture;
    u.tDepth.value = read.depthTexture;
    u.uLens.value.set(camera.near, camera.far);
    renderer.setRenderTarget(this.target);
    this.spread.render(renderer);
    renderer.setRenderTarget(this.renderToScreen ? null : write);
    this.join.render(renderer);
  }
}
