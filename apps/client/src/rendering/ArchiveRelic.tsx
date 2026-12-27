/** Original field relics, contained within the existing pickup envelope. No simulation owner. */
export function ArchiveRelic({
  behavior,
  color,
}: {
  behavior: 'rattle' | 'glow' | 'quiet';
  color: string;
}) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.53, 0]}>
        <ringGeometry args={[0.18, 0.31, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {behavior === 'rattle' ? (
        <>
          <mesh position={[0, -0.04, 0]}>
            <cylinderGeometry args={[0.075, 0.22, 0.35, 20, 1, true]} />
            <meshStandardMaterial color="#bc9457" metalness={0.65} roughness={0.47} />
          </mesh>
          <mesh position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.214, 0.021, 6, 24]} />
            <meshStandardMaterial color="#e3c688" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <capsuleGeometry args={[0.038, 0.15, 4, 10]} />
            <meshStandardMaterial color="#5d4232" roughness={0.95} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#66503c" metalness={0.5} roughness={0.6} />
          </mesh>
        </>
      ) : behavior === 'glow' ? (
        <group rotation={[-0.18, 0.16, 0.12]}>
          <mesh>
            <boxGeometry args={[0.3, 0.53, 0.035]} />
            <meshStandardMaterial
              color="#b8ddc8"
              emissive={color}
              emissiveIntensity={0.32}
              roughness={0.95}
            />
          </mesh>
          <mesh position={[0, 0.17, -0.023]}>
            <boxGeometry args={[0.24, 0.06, 0.01]} />
            <meshStandardMaterial color="#2f726e" />
          </mesh>
          {[-0.12, -0.07, -0.02, 0.08].map((y, i) => (
            <mesh key={y} position={[-0.02, y, -0.024]}>
              <boxGeometry args={[i === 3 ? 0.18 : 0.12, 0.014, 0.01]} />
              <meshStandardMaterial color="#41736b" />
            </mesh>
          ))}
          <mesh position={[0.085, -0.195, -0.025]} rotation={[0, 0, 0.2]}>
            <ringGeometry args={[0.027, 0.034, 12]} />
            <meshBasicMaterial color="#94634c" side={2} />
          </mesh>
        </group>
      ) : (
        <>
          <mesh>
            <cylinderGeometry args={[0.17, 0.155, 0.36, 20, 1, true]} />
            <meshStandardMaterial color="#c4c8b9" metalness={0.15} roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.181, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.166, 0.014, 6, 24]} />
            <meshStandardMaterial color="#38566a" />
          </mesh>
          <mesh position={[0, 0.161, 0]}>
            <cylinderGeometry args={[0.155, 0.155, 0.012, 20]} />
            <meshStandardMaterial color="#202e38" roughness={0.32} />
          </mesh>
          <mesh position={[0.175, 0.02, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.8, 1, 1]}>
            <torusGeometry args={[0.083, 0.018, 6, 16]} />
            <meshStandardMaterial color="#718c93" metalness={0.3} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <cylinderGeometry args={[0.167, 0.161, 0.035, 20]} />
            <meshStandardMaterial color="#697f91" />
          </mesh>
        </>
      )}
    </>
  );
}
