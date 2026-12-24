import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

import type { Tool } from "./rules";

type TreatmentParticlesProps = { tool: Tool; working: boolean };

const particleCount = 16;

const trajectory = `
  float index = float(gl_InstanceID);
  float life = fract(elapsedTime * 1.8 + index / ${particleCount.toFixed(1)});
  float angle = index * 2.399;
  vec3 transformed = position * ((1.0 - life) * 0.025) + vec3(
    sin(angle) * life * 0.48,
    life * 0.8 - life * life * 0.3,
    cos(angle) * life * 0.35
  );
`;

export function TreatmentParticles({ tool, working }: TreatmentParticlesProps) {
  const elapsedTime = useRef({ value: 0 });

  const visible = working && (tool === "polisher" || tool === "excavator");

  useFrame(({ clock, invalidate }) => {
    if (!visible) {
      return;
    }

    elapsedTime.current.value = clock.elapsedTime;
    invalidate();
  });

  return (
    <instancedMesh
      visible={visible}
      args={[undefined, undefined, particleCount]}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 5, 4]} />
      <meshBasicMaterial
        color={tool === "polisher" ? "#e9f6ef" : "#cdb38b"}
        onBeforeCompile={(shader) => {
          shader.uniforms.elapsedTime = elapsedTime.current;
          shader.vertexShader = `uniform float elapsedTime;\n${shader.vertexShader}`.replace(
            "#include <begin_vertex>",
            trajectory,
          );
        }}
      />
    </instancedMesh>
  );
}
