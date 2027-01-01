/** Whether this device draws in 3D at all. In a file of its own, so that whoever asks doesn't bring the street along. */
export function has3D(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
