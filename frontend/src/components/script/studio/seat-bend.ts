import { type Material, MeshDepthMaterial, RGBADepthPacking, type SkinnedMesh, type WebGLProgramParametersWithUniforms } from 'three'

/**
 * The presenter models have no leg bones, so a seated presenter bends its legs in the vertex shader:
 * the thighs turn forward at the hips onto the seat cushion and the shins hang down from the knees.
 * Lengths are in the model's own units, measured from its hip node.
 */
const BEND = {
  /** Where the thighs start to turn, a little below the hip joint. */
  hipY: -0.05,
  /** The length of the thigh, from the hip turn to the knee. */
  thigh: 0.42,
  /** How far down the leg each joint spreads its turn, so the bend stays smooth. */
  hipBand: 0.14,
  kneeBand: 0.1,
  /** How far the turned thighs rise, so they lie on the cushion rather than in it. */
  lift: 0.03,
  /** Only the legs bend: hands hanging beside the hips lie further out. */
  legHalfWidth: 0.2
}

const glslFloat = (value: number) => value.toFixed(4)

const BEND_GLSL = /* glsl */ `
if (seatBend > 0.5 && abs(transformed.x) < ${glslFloat(BEND.legHalfWidth)}) {
  float hipDrop = ${glslFloat(BEND.hipY)} - transformed.y;
  float kneeDrop = hipDrop - ${glslFloat(BEND.thigh)};
  if (kneeDrop > 0.0) {
    float kneeY = ${glslFloat(BEND.hipY - BEND.thigh)};
    float angle = -1.5707963 * smoothstep(0.0, ${glslFloat(BEND.kneeBand)}, kneeDrop);
    vec2 offset = vec2(transformed.y - kneeY, transformed.z);
    transformed.y = kneeY + offset.x * cos(angle) + offset.y * sin(angle);
    transformed.z = -offset.x * sin(angle) + offset.y * cos(angle);
  }
  if (hipDrop > 0.0) {
    float turn = smoothstep(0.0, ${glslFloat(BEND.hipBand)}, hipDrop);
    float angle = 1.5707963 * turn;
    vec2 offset = vec2(transformed.y - ${glslFloat(BEND.hipY)}, transformed.z);
    transformed.y = ${glslFloat(BEND.hipY)} + offset.x * cos(angle) + offset.y * sin(angle) + ${glslFloat(BEND.lift)} * turn;
    transformed.z = -offset.x * sin(angle) + offset.y * cos(angle);
  }
}
`

/** Whether the legs are bent, shared by every material of one presenter. */
export type SeatBend = { value: number }

function addBend(material: Material, bend: SeatBend) {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.seatBend = bend
    shader.vertexShader = `uniform float seatBend;\n${shader.vertexShader.replace(
      '#include <skinning_vertex>',
      `#include <skinning_vertex>\n${BEND_GLSL}`
    )}`
  }
  material.customProgramCacheKey = () => 'seat-bend'
}

/** Lets the mesh bend its legs when `bend.value` is 1, in its picture and in its shadow. */
export function bendableLegs(mesh: SkinnedMesh, bend: SeatBend) {
  for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) addBend(material, bend)
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  addBend(depth, bend)
  mesh.customDepthMaterial = depth
}
