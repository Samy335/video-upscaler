#!/usr/bin/env node
/*
 * generate-artcnn-fixtures.mjs — deterministic CPU oracle for the ArtCNN C4F16
 * reference fixtures.
 *
 * The established ArtCNN C4F32 fixtures are mpv/libplacebo screenshots. The
 * C4F16 network has the same topology with a 2x2 packed feature layout, but no
 * mpv toolchain is available in this package. This script evaluates the pinned
 * upstream GLSL weights directly with the production numerical contract:
 *
 *   - f32 accumulation,
 *   - rgba16float intermediate storage (round each pass to f16),
 *   - explicit zero padding outside the source image,
 *   - ReLU wherever the GLSL stores max(result, 0),
 *   - the GLSL depth-to-space unpack and presentation clamp.
 *
 * As a cross-check, the same evaluator reproduces the three committed mpv
 * C4F32 fixtures at roughly 0.0006 RMSE and 0.0025 maximum error, well inside
 * the 0.008/0.05 model tolerances recorded in reference-fixtures.js.
 *
 * Usage:
 *   node tools/generate-artcnn-fixtures.mjs --check
 *   node tools/generate-artcnn-fixtures.mjs --write
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  REFERENCE_INPUTS,
  createReferenceInput,
  encodeReferenceInput,
} from "../validation/reference-fixtures.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT_WIDTH = 74;
const OUTPUT_HEIGHT = 46;
const CASES = [
  { id: "ArtCNN_C4F16", source: "ArtCNN_C4F16.glsl" },
  { id: "ArtCNN_C4F16_DN", source: "ArtCNN_C4F16_DN.glsl" },
  { id: "ArtCNN_C4F16_DS", source: "ArtCNN_C4F16_DS.glsl" },
];

const write = process.argv.includes("--write");
const check = process.argv.includes("--check");
if (!write && !check) {
  console.error("usage: node tools/generate-artcnn-fixtures.mjs [--write|--check]");
  process.exit(2);
}

// rgba16float storage rounds to nearest with ties to even. Math.f16round is that
// exact conversion. Do not substitute the validation helper's numberToFloat16:
// it is used for input bit patterns but rounds exact ties differently.
if (typeof Math.f16round !== "function") {
  throw new Error("generate-artcnn-fixtures requires Math.f16round (Node.js 24 or newer)");
}
const roundF16 = Math.f16round;
const parseNumbers = (source) => source.split(",").map((value) => Number(value.trim()));
const parseVec4 = (source) => {
  const values = parseNumbers(source);
  return [0, 1, 2, 3].map((index) => values[index] ?? 0);
};
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function splitPasses(source) {
  const passes = [];
  let current = null;
  for (const line of source.split(/\r?\n/)) {
    if (line.startsWith("//!DESC")) {
      if (current) passes.push(current);
      current = { header: [], body: [] };
    }
    if (!current) continue;
    if (line.startsWith("//!")) current.header.push(line);
    else current.body.push(line);
  }
  if (current) passes.push(current);
  return passes;
}

function parseHeader(lines) {
  const header = { desc: "", binds: [], save: null, widthMul: 1, heightMul: 1 };
  for (const line of lines) {
    const match = line.match(/^\/\/!(\w+)\s*(.*)$/);
    if (!match) continue;
    const [, key, value] = match;
    if (key === "DESC") header.desc = value.trim();
    else if (key === "BIND") header.binds.push(value.trim());
    else if (key === "SAVE") header.save = value.trim();
    else if (key === "WIDTH") header.widthMul = parseScale(value, header.widthMul);
    else if (key === "HEIGHT") header.heightMul = parseScale(value, header.heightMul);
  }
  return header;
}

function parseScale(value, fallback) {
  const match = value.match(/(\d+(?:\.\d+)?)\s*\*/);
  return match ? Number(match[1]) : fallback;
}

function parseBody(body, description) {
  const text = body.join("\n");
  if (/Depth-To-Space/i.test(description)) return { d2s: true };

  const biases = [];
  for (const match of text.matchAll(/[VF]4?\s+result(\d+)\s*=\s*[VF]4?\(([^)]*)\)\s*;/g)) {
    biases[Number(match[1])] = parseVec4(match[2]);
  }

  const terms = [];
  for (const match of text.matchAll(
    /result(\d+)\s*\+=\s*([VM])4?\(([^)]*)\)\s*\*\s*inp_(\d+)_(\d+)_(\d+)\s*;/g,
  )) {
    terms.push({
      result: Number(match[1]),
      matrix: match[2] === "M",
      weights: parseNumbers(match[3]),
      feature: Number(match[4]),
      dx: Number(match[5]),
      dy: Number(match[6]),
    });
  }

  return {
    d2s: false,
    biases,
    terms,
    relu: /,\s*max\(result\d+,\s*[VF]4?\(0\.0\)\)/.test(text),
  };
}

function evaluate(sourcePath, width, height) {
  const source = fs.readFileSync(sourcePath, "utf8");
  const passes = splitPasses(source).map((pass) => {
    const header = parseHeader(pass.header);
    return { header, body: parseBody(pass.body, header.desc) };
  });

  const input = createReferenceInput("model");
  if (input.width !== width || input.height !== height) throw new Error("unexpected reference input dimensions");
  const luma = new Float32Array(width * height);
  for (let index = 0; index < luma.length; index++) {
    luma[index] = roundF16(input.data[index] / 65535);
  }

  const tensors = new Map();
  for (const { header, body } of passes) {
    if (body.d2s) {
      const sourceTensor = tensors.get(header.binds[0]);
      if (!sourceTensor) throw new Error(`${header.desc}: missing depth-to-space input`);
      const outWidth = width * header.widthMul;
      const outHeight = height * header.heightMul;
      if (outWidth !== OUTPUT_WIDTH || outHeight !== OUTPUT_HEIGHT) {
        throw new Error(`${header.desc}: unexpected output ${outWidth}x${outHeight}`);
      }
      const output = new Float32Array(outWidth * outHeight);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const subpixels = sourceTensor[y * width + x][0];
          for (let channel = 0; channel < 4; channel++) {
            const outX = x * 2 + (channel % 2);
            const outY = y * 2 + Math.floor(channel / 2);
            output[outY * outWidth + outX] = roundF16(Math.max(0, Math.min(1, subpixels[channel])));
          }
        }
      }
      return { width: outWidth, height: outHeight, data: output };
    }

    const inputs = header.binds.map((name) => (name === "LUMA" ? null : tensors.get(name)));
    if (!inputs.length) throw new Error(`${header.desc}: no inputs`);
    const output = new Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const results = body.biases.map((bias) => bias.slice());
        for (const term of body.terms) {
          const tapX = x + term.dx - 1;
          const tapY = y + term.dy - 1;
          let value = [0, 0, 0, 0];
          if (tapX >= 0 && tapX < width && tapY >= 0 && tapY < height) {
            const index = tapY * width + tapX;
            if (inputs[0] === null) {
              value[0] = luma[index];
            } else {
              for (const tensor of inputs) {
                if (!tensor) continue;
                const feature = tensor[index][term.feature];
                for (let channel = 0; channel < 4; channel++) value[channel] += feature[channel];
              }
            }
          }
          const target = results[term.result];
          if (!target) throw new Error(`${header.desc}: term targets missing result ${term.result}`);
          if (term.matrix) {
            for (let channel = 0; channel < 4; channel++) {
              let sum = 0;
              for (let k = 0; k < 4; k++) sum += term.weights[k * 4 + channel] * value[k];
              target[channel] += sum;
            }
          } else {
            for (let channel = 0; channel < 4; channel++) target[channel] += term.weights[channel] * value[0];
          }
        }
        if (body.relu) {
          for (const result of results) {
            for (let channel = 0; channel < 4; channel++) result[channel] = Math.max(0, result[channel]);
          }
        }
        for (const result of results) {
          for (let channel = 0; channel < 4; channel++) result[channel] = roundF16(result[channel]);
        }
        output[y * width + x] = results;
      }
    }
    if (header.save) tensors.set(header.save, output);
  }
  throw new Error("model has no depth-to-space pass");
}

const inputBytes = encodeReferenceInput("model");
const inputSpec = REFERENCE_INPUTS.model;
const generated = [];
for (const testCase of CASES) {
  const sourcePath = path.join(ROOT, "shaders", "upstream", testCase.source);
  const result = evaluate(sourcePath, inputSpec.width, inputSpec.height);
  const bytes = Buffer.alloc(result.width * result.height * 6);
  for (let index = 0; index < result.data.length; index++) {
    const sample = Math.round(result.data[index] * 65535);
    const offset = index * 6;
    bytes.writeUInt16LE(sample, offset);
    bytes.writeUInt16LE(sample, offset + 2);
    bytes.writeUInt16LE(sample, offset + 4);
  }
  const fixturePath = path.join(ROOT, "validation", "references", `${testCase.id}.rgb16le`);
  if (write) fs.writeFileSync(fixturePath, bytes);
  if (check) {
    const existing = fs.readFileSync(fixturePath);
    if (!existing.equals(bytes)) throw new Error(`${testCase.id}: fixture is stale`);
  }
  generated.push({
    id: testCase.id,
    source: testCase.source,
    sourceSha256: sha256(fs.readFileSync(sourcePath)),
    outputSha256: sha256(bytes),
    byteLength: bytes.length,
    portableAnymapByteLength: inputBytes.length,
    portableAnymapSha256: sha256(inputBytes),
  });
}

console.log(JSON.stringify(generated, null, 2));
