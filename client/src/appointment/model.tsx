import { Clone, useGLTF } from "@react-three/drei";
import { useShadowCaster } from "./static-shadows";

export function Model({ url }: ModelProps) {
  const { scene } = useGLTF(url);
  useShadowCaster(scene);

  return <Clone object={scene} dispose={null} castShadow receiveShadow />;
}

type ModelProps = { url: string };
