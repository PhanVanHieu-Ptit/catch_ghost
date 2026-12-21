import { useEffect, useMemo, useRef } from 'react';
import { addAfterEffect, useFrame, useThree } from '@react-three/fiber';
import { CompressedTexture, Mesh, Texture, type WebGLRenderer } from 'three';
import { audit } from './frame-observations';

interface TimerExtension {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}
/** Three's renderer is an external mutable resource, independent of React state. */
function manualFrameCounters(renderer: WebGLRenderer) {
  const previous = renderer.info.autoReset;
  renderer.info.autoReset = false;
  return () => {
    renderer.info.autoReset = previous;
  };
}
/** Includes shadows and every composer pass; unavailable GPU timers remain null. */
export function RenderAudit() {
  const { gl, scene } = useThree();
  const state = useRef({
    start: 0,
    pending: false,
    nextResources: 0,
    query: null as WebGLQuery | null,
    active: false,
  });
  const context = gl.getContext() as WebGL2RenderingContext;
  const ext = useMemo(
    () => context.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null,
    [context],
  );
  useEffect(() => {
    const current = state.current;
    const restoreCounters = manualFrameCounters(gl);
    audit.gauge('gpuTimer', ext ? 'EXT_disjoint_timer_query_webgl2' : 'unavailable');
    audit.gauge('gpuMs', null);
    const remove = addAfterEffect(() => {
      if (!current.pending) return;
      current.pending = false;
      if (current.active && ext) {
        context.endQuery(ext.TIME_ELAPSED_EXT);
        current.active = false;
      }
      audit.record('frameCpuMs', performance.now() - current.start);
      audit.record('drawCalls', gl.info.render.calls);
      audit.record('triangles', gl.info.render.triangles);
      audit.gauge('geometries', gl.info.memory.geometries);
      audit.gauge('textures', gl.info.memory.textures);
      audit.gauge('programs', gl.info.programs?.length ?? 0);
      audit.gauge('dpr', gl.getPixelRatio());
      if (performance.now() >= current.nextResources) {
        current.nextResources = performance.now() + 1000;
        const textures = new Set<Texture>();
        scene.traverse((object) => {
          if (!(object instanceof Mesh)) return;
          for (const material of Array.isArray(object.material)
            ? object.material
            : [object.material])
            for (const value of Object.values(material))
              if (value instanceof Texture) textures.add(value);
        });
        let bytes = 0;
        for (const texture of textures) {
          // Source texture estimate, excludes framebuffer/shadow/composer allocations and driver padding.
          if (texture.isRenderTargetTexture) continue;
          if (texture instanceof CompressedTexture) {
            for (const mip of texture.mipmaps) bytes += mip.data.byteLength;
          } else {
            const image = texture.image as { width?: number; height?: number } | undefined;
            bytes +=
              (image?.width ?? 0) *
              (image?.height ?? 0) *
              4 *
              (texture.generateMipmaps ? 4 / 3 : 1);
          }
        }
        audit.gauge('sourceTextureBytesEstimate', bytes);
      }
    });
    return () => {
      remove();
      if (current.active && ext) context.endQuery(ext.TIME_ELAPSED_EXT);
      if (current.query) context.deleteQuery(current.query);
      current.query = null;
      current.active = false;
      current.pending = false;
      restoreCounters();
    };
  }, [context, ext, gl, scene, state]);
  useFrame((_, delta) => {
    const current = state.current;
    gl.info.reset();
    audit.record('frameMs', delta * 1000);
    if (ext) {
      if (context.getParameter(ext.GPU_DISJOINT_EXT)) {
        if (current.query) context.deleteQuery(current.query);
        current.query = null;
      } else if (
        current.query &&
        context.getQueryParameter(current.query, context.QUERY_RESULT_AVAILABLE)
      ) {
        audit.record(
          'gpuMs',
          Number(context.getQueryParameter(current.query, context.QUERY_RESULT)) / 1e6,
        );
        context.deleteQuery(current.query);
        current.query = null;
      }
      if (!current.query) {
        current.query = context.createQuery();
        if (current.query) {
          context.beginQuery(ext.TIME_ELAPSED_EXT, current.query);
          current.active = true;
        }
      }
    }
    current.start = performance.now();
    current.pending = true;
  }, -1000);
  return null;
}
