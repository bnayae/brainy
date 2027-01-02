import * as T from "three";

/** The soft dark under a thing that stands or lies somewhere, so that it doesn't hang in the air. */
export class Shade {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #much = { value: 0 };

  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { much: this.#much },
        vertexShader:
          "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform float much;varying vec2 q;void main(){float r=min(1.,length(q));gl_FragColor=vec4(.07,.03,.08,much*pow(1.-r*r,1.6));}",
      }),
    );
    this.mesh.visible = false;
    this.mesh.renderOrder = 1;
  }
  /** On this spot, as wide and as deep as that, and turned. `much`: from 0, gone, to 1. */
  lie([x, y, z]: readonly [number, number, number], wide: number, deep: number, turn: number, much: number) {
    this.mesh.visible = much > 0.01;
    this.#much.value = much;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.y = turn;
    this.mesh.scale.set(wide, 1, deep);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
