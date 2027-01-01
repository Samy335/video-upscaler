// fsrcnnx-fast-scale.js - low-cost, single-pass spatial upscaler.
//
// Mirrors the role of lightweight scalers such as Lossless Scaling's LS1/FSR
// modes: scale RGB directly from the decoded frame to the display target without
// running a CNN. The filter is a clamped Catmull-Rom bicubic (four-tap cubic in
// each axis, 16 source taps) evaluated at the output pixel grid. Clamping to the
// nearest 2x2 source neighborhood prevents ringing overshoot while keeping the
// sharper cubic reconstruction. Runs at sRGB-encoded values, matching the rest of
// the presentation pipeline (adaptive sharpen also runs on that encoding).

export function buildFastScaleShader({ external = true } = {}) {
  const textureType = external ? "texture_external" : "texture_2d<f32>";
  const sampleExpression = external
    ? "textureSampleBaseClampToEdge(srcTex, samp, uv)"
    : "textureSampleLevel(srcTex, samp, uv, 0.0)";
  return /* wgsl */ `
struct FastScaleParams {
  srcSize : vec2f,
  dstSize : vec2f,
};

@group(0) @binding(0) var samp : sampler;
@group(0) @binding(1) var srcTex : ${textureType};
@group(0) @binding(2) var<uniform> params : FastScaleParams;

struct VsOut {
  @builtin(position) pos : vec4f,
  @location(0) uv : vec2f,
};

@vertex
fn vs(@builtin(vertex_index) index : u32) -> VsOut {
  var p = array<vec2f, 3>(vec2f(-1., -3.), vec2f(-1., 1.), vec2f(3., 1.));
  var u = array<vec2f, 3>(vec2f(0., 2.), vec2f(0., 0.), vec2f(2., 0.));
  var out : VsOut;
  out.pos = vec4f(p[index], 0., 1.);
  out.uv = u[index];
  return out;
}

fn fetchTexel(px : vec2i) -> vec3f {
  let last = vec2i(params.srcSize) - vec2i(1);
  let q = clamp(px, vec2i(0), last);
  let uv = (vec2f(q) + vec2f(0.5)) / params.srcSize;
  let color = ${sampleExpression};
  return color.rgb;
}

fn catmullRom(t : f32) -> array<f32, 4> {
  let t2 = t * t;
  let t3 = t2 * t;
  return array<f32, 4>(
    -0.5 * t3 + t2 - 0.5 * t,
     1.5 * t3 - 2.5 * t2 + 1.0,
    -1.5 * t3 + 2.0 * t2 + 0.5 * t,
     0.5 * t3 - 0.5 * t2,
  );
}

@fragment
fn fs(@location(0) uv : vec2f) -> @location(0) vec4f {
  let pos = uv * params.srcSize - vec2f(0.5);
  let base = floor(pos);
  let t = pos - base;
  let wx = catmullRom(t.x);
  let wy = catmullRom(t.y);
  let bx = i32(base.x);
  let by = i32(base.y);

  var sum = vec3f(0.0);
  var nearestMin = vec3f(1.0);
  var nearestMax = vec3f(0.0);
  for (var j = 0; j < 4; j++) {
    let yy = by + j - 1;
    for (var i = 0; i < 4; i++) {
      let color = fetchTexel(vec2i(bx + i - 1, yy));
      if (i >= 1 && i <= 2 && j >= 1 && j <= 2) {
        nearestMin = min(nearestMin, color);
        nearestMax = max(nearestMax, color);
      }
      sum += color * (wx[i] * wy[j]);
    }
  }
  return vec4f(clamp(sum, nearestMin, nearestMax), 1.0);
}
`;
}
