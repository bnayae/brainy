/** It comes with three, and @types/three doesn't know it yet. */
declare module "three/addons/libs/meshopt_simplifier.module.js" {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    simplifyWithAttributes(
      indices: Uint32Array,
      positions: Float32Array,
      positionsStride: number,
      attributes: Float32Array,
      attributesStride: number,
      weights: number[],
      lock: Uint8Array | null,
      target: number,
      error: number,
    ): [Uint32Array, number];
  };
}
