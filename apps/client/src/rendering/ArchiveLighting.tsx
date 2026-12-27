/** Shared world lighting for the portrait field check and the actual solo scene. */
export function ArchiveLighting({ portrait = false }: { portrait?: boolean }) {
  return (
    <>
      <hemisphereLight args={['#a3c8d5', '#252d35', 0.72]} />
      <directionalLight position={[3, 10, 5]} intensity={0.85} color="#c6dce2" />
      {portrait && <directionalLight position={[-2, 3, 4]} intensity={1.0} color="#f5e1c6" />}
    </>
  );
}
