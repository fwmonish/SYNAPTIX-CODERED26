import { type ComponentRef, type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { useGraphStore } from '../../store/useGraphStore';
import type { GalaxyLayoutResult, GalaxyNode3D } from './galaxyLayout';

export interface GalaxyCameraCommand {
  type: 'fit' | 'reset' | 'focusNode' | 'focusCluster';
  id?: string;
  nonce: number;
}

interface GalaxySceneProps {
  layout: GalaxyLayoutResult;
  matchingSearchIds: Set<string>;
  cameraCommand: GalaxyCameraCommand | null;
}

const DIM_NODE_COLOR = new THREE.Color('#1e293b');
const HIGHLIGHT_EDGE_COLOR = new THREE.Color('#7dd3fc');
const DIRECT_EDGE_COLOR = new THREE.Color('#3b82f6');
const COOC_EDGE_COLOR = new THREE.Color('#475569');
const PATH_EDGE_COLOR = new THREE.Color('#fbbf24');
const DIM_EDGE_COLOR = new THREE.Color('#131c2e');

const _projVec = new THREE.Vector3();
const _camPosVec = new THREE.Vector3();
const _camDirVec = new THREE.Vector3();
const _deltaVec = new THREE.Vector3();

/**
 * Viewport-contained Drei <Html> wrapper:
 * - Restricts zIndexRange to [10, 1] inside .galaxy-canvas-wrap's isolated stacking context
 *   so labels can never overlap HUD controls (z-index: 20) or Evidence Explorer (z-index: 40).
 * - Clamps active (selected/hovered) labels safely within viewport edges, and gracefully hides
 *   secondary labels/cluster captions when they approach or exit the canvas viewport boundary.
 */
function ContainedHtml({
  position,
  distanceFactor,
  clampToViewport = false,
  marginX = 88,
  marginY = 26,
  children,
}: {
  position: [number, number, number];
  distanceFactor: number;
  clampToViewport?: boolean;
  marginX?: number;
  marginY?: number;
  children: ReactNode;
}) {
  const innerRef = useRef<HTMLDivElement | null>(null);

  const calculatePosition = useCallback(
    (
      el: THREE.Object3D,
      camera: THREE.Camera,
      size: { width: number; height: number },
    ): [number, number] => {
      _projVec.setFromMatrixPosition(el.matrixWorld);
      _camPosVec.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(_camDirVec);

      const inFront =
        _deltaVec.subVectors(_projVec, _camPosVec).dot(_camDirVec) > 0;

      _projVec.project(camera);
      const widthHalf = size.width / 2;
      const heightHalf = size.height / 2;
      let sx = _projVec.x * widthHalf + widthHalf;
      let sy = -(_projVec.y * heightHalf) + heightHalf;

      const node = innerRef.current;
      if (!inFront || size.width <= 0 || size.height <= 0) {
        if (node) node.style.visibility = 'hidden';
        return [-9999, -9999];
      }

      const safeMarginX = Math.min(marginX, Math.max(24, size.width * 0.22));
      const safeMarginY = Math.min(marginY, Math.max(18, size.height * 0.14));

      if (clampToViewport) {
        sx = Math.max(safeMarginX, Math.min(size.width - safeMarginX, sx));
        sy = Math.max(safeMarginY, Math.min(size.height - safeMarginY, sy));
        if (node) {
          node.style.visibility = 'visible';
          node.style.opacity = '1';
        }
        return [sx, sy];
      }

      const insideSafeBounds =
        sx >= safeMarginX &&
        sx <= size.width - safeMarginX &&
        sy >= safeMarginY &&
        sy <= size.height - safeMarginY;

      if (node) {
        node.style.visibility = insideSafeBounds ? 'visible' : 'hidden';
        node.style.opacity = insideSafeBounds ? '1' : '0';
      }

      return [sx, sy];
    },
    [clampToViewport, marginX, marginY],
  );

  return (
    <Html
      position={position}
      center
      distanceFactor={distanceFactor}
      zIndexRange={[10, 1]}
      calculatePosition={calculatePosition}
      style={{ pointerEvents: 'none' }}
    >
      <div ref={innerRef} style={{ pointerEvents: 'none' }}>
        {children}
      </div>
    </Html>
  );
}

/**
 * Distant, strictly non-interactive atmospheric starfield far outside the graph volume
 * (radius 80–150 vs graph radius ~14–28) so it can never be confused with actual entities.
 */
function DistantStarfield({ lowQuality }: { lowQuality: boolean }) {
  const { geometry, material } = useMemo(() => {
    const count = lowQuality ? 0 : 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Deterministic golden-ratio sphere distribution
      const t = (i + 0.5) / Math.max(1, count);
      const phi = Math.acos(1 - 2 * t);
      const theta = i * 2.399963229728653 * 3.1;
      const r = 82 + ((i * 37) % 68);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#94a3b8',
      size: 0.22,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    return { geometry: geo, material: mat };
  }, [lowQuality]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  if (lowQuality) return null;
  return <points geometry={geometry} material={material} raycast={() => null} />;
}

/**
 * Single-draw-call InstancedMesh luminous pulse beads traveling along active shortest-path hops.
 * Disabled automatically under reduced-motion or low-quality modes.
 */
function PathPulseBeads({
  pathEdges,
  disabled,
}: {
  pathEdges: Array<{
    sourcePos: [number, number, number];
    targetPos: [number, number, number];
  }>;
  disabled: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const { geometry, material } = useMemo(() => {
    const geo = new THREE.SphereGeometry(0.24, 10, 10);
    const mat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.95,
    });
    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh || disabled || pathEdges.length === 0) return;
    const phase = (clock.getElapsedTime() * 0.55) % 1;
    for (let i = 0; i < pathEdges.length; i++) {
      const { sourcePos, targetPos } = pathEdges[i];
      const t = (phase + i * 0.17) % 1;
      dummy.position.set(
        sourcePos[0] + (targetPos[0] - sourcePos[0]) * t,
        sourcePos[1] + (targetPos[1] - sourcePos[1]) * t,
        sourcePos[2] + (targetPos[2] - sourcePos[2]) * t,
      );
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (disabled || pathEdges.length === 0) return null;
  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, pathEdges.length]}
      raycast={() => null}
      frustumCulled={false}
    />
  );
}

/**
 * Smooth camera choreography rig powered by Drei OrbitControls + useFrame lerp.
 * Automatically yields immediately if the user orbits/pans/zooms manually.
 */
function GalaxyCameraRig({
  layout,
  cameraCommand,
  reducedMotion,
}: {
  layout: GalaxyLayoutResult;
  cameraCommand: GalaxyCameraCommand | null;
  reducedMotion: boolean;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const desiredPosRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);

  const selectedNodeId = useGraphStore((s) => s.selectedNodeId);
  const focusedClusterId = useGraphStore((s) => s.filters.focusedClusterId);

  const flyTo = (
    target: [number, number, number],
    offset: [number, number, number],
  ) => {
    const tVec = new THREE.Vector3(...target);
    const pVec = new THREE.Vector3(
      target[0] + offset[0],
      target[1] + offset[1],
      target[2] + offset[2],
    );
    if (reducedMotion && controlsRef.current) {
      camera.position.copy(pVec);
      controlsRef.current.target.copy(tVec);
      controlsRef.current.update();
      desiredPosRef.current = null;
      desiredTargetRef.current = null;
    } else {
      desiredTargetRef.current = tVec;
      desiredPosRef.current = pVec;
    }
  };

  // Frame full universe cleanly on initial graph mount
  useEffect(() => {
    const dist = Math.max(24, layout.boundingRadius * 2.15);
    flyTo([0, 0, 0], [0, dist * 0.34, dist]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.boundingRadius]);

  // Fly smoothly when a node is selected
  useEffect(() => {
    if (!selectedNodeId) return;
    const gNode = layout.nodeById.get(selectedNodeId);
    if (!gNode) return;
    const dist = Math.max(7.5, gNode.radius * 9.5);
    flyTo(gNode.position, [dist * 0.45, dist * 0.35, dist]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNodeId]);

  // Fly smoothly when a cluster is focused
  useEffect(() => {
    if (!focusedClusterId) return;
    const cluster = layout.clusterById.get(focusedClusterId);
    if (!cluster) return;
    const dist = Math.max(11, cluster.radius * 2.5);
    flyTo(cluster.center, [dist * 0.4, dist * 0.35, dist]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedClusterId]);

  // Respond to explicit HUD camera commands (fit / reset / focusNode / focusCluster)
  useEffect(() => {
    if (!cameraCommand) return;
    if (cameraCommand.type === 'fit' || cameraCommand.type === 'reset') {
      const dist = Math.max(24, layout.boundingRadius * 2.15);
      flyTo([0, 0, 0], [0, dist * 0.34, dist]);
    } else if (cameraCommand.type === 'focusNode' && cameraCommand.id) {
      const gNode = layout.nodeById.get(cameraCommand.id);
      if (gNode) {
        const dist = Math.max(7.5, gNode.radius * 9.5);
        flyTo(gNode.position, [dist * 0.45, dist * 0.35, dist]);
      }
    } else if (cameraCommand.type === 'focusCluster' && cameraCommand.id) {
      const cluster = layout.clusterById.get(cameraCommand.id);
      if (cluster) {
        const dist = Math.max(11, cluster.radius * 2.5);
        flyTo(cluster.center, [dist * 0.4, dist * 0.35, dist]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraCommand]);

  useFrame((_state, delta) => {
    const controls = controlsRef.current;
    const goalPos = desiredPosRef.current;
    const goalTarget = desiredTargetRef.current;
    if (!controls || !goalPos || !goalTarget) return;

    const alpha = 1 - Math.exp(-5.2 * Math.min(delta, 0.05));
    camera.position.lerp(goalPos, alpha);
    controls.target.lerp(goalTarget, alpha);
    controls.update();

    if (
      camera.position.distanceToSquared(goalPos) < 0.015 &&
      controls.target.distanceToSquared(goalTarget) < 0.015
    ) {
      camera.position.copy(goalPos);
      controls.target.copy(goalTarget);
      controls.update();
      desiredPosRef.current = null;
      desiredTargetRef.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.07}
      minDistance={4}
      maxDistance={120}
      onStart={() => {
        // User manual interaction immediately takes control
        desiredPosRef.current = null;
        desiredTargetRef.current = null;
      }}
    />
  );
}

export function GalaxyScene({
  layout,
  matchingSearchIds,
  cameraCommand,
}: GalaxySceneProps) {
  const selectedNodeId = useGraphStore((s) => s.selectedNodeId);
  const selectedEdgeId = useGraphStore((s) => s.selectedEdgeId);
  const hoveredNodeId = useGraphStore((s) => s.hoveredNodeId);
  const focusedClusterId = useGraphStore((s) => s.filters.focusedClusterId);
  const searchQuery = useGraphStore((s) => s.filters.searchQuery);
  const activePath = useGraphStore((s) => s.activePath);
  const lowQuality = useGraphStore((s) => s.lowQuality);
  const reducedMotion = useGraphStore((s) => s.reducedMotion);

  const selectNode = useGraphStore((s) => s.selectNode);
  const setHoveredNode = useGraphStore((s) => s.setHoveredNode);
  const setFocusedCluster = useGraphStore((s) => s.setFocusedCluster);

  const nodeMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const haloMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const arrowMeshRef = useRef<THREE.InstancedMesh | null>(null);

  // Compute active highlight sets (node selection, cluster focus, edge selection, search, path)
  const focusState = useMemo(() => {
    const activeFocusId = selectedNodeId ?? hoveredNodeId;
    const neighborSet = new Set<string>();
    const focusedClusterMembers = new Set<string>();
    const activePathNodes = new Set(activePath?.nodeIds ?? []);
    const activePathEdges = new Set(activePath?.edgeIds ?? []);

    if (focusedClusterId) {
      const cluster = layout.clusterById.get(focusedClusterId);
      if (cluster) {
        for (const nid of cluster.nodeIds) focusedClusterMembers.add(nid);
      }
    }

    if (activeFocusId) {
      neighborSet.add(activeFocusId);
      for (const e of layout.edges) {
        if (e.edge.source === activeFocusId) neighborSet.add(e.edge.target);
        else if (e.edge.target === activeFocusId) neighborSet.add(e.edge.source);
      }
    } else if (selectedEdgeId) {
      const edgeObj = layout.edges.find((e) => e.id === selectedEdgeId);
      if (edgeObj) {
        neighborSet.add(edgeObj.edge.source);
        neighborSet.add(edgeObj.edge.target);
      }
    }

    const hasSearch = searchQuery.trim().length > 0 && matchingSearchIds.size > 0;
    const hasDimming =
      Boolean(selectedNodeId || selectedEdgeId || focusedClusterId) || hasSearch;

    return {
      activeFocusId,
      neighborSet,
      focusedClusterMembers,
      activePathNodes,
      activePathEdges,
      hasSearch,
      hasDimming,
    };
  }, [
    layout,
    selectedNodeId,
    selectedEdgeId,
    hoveredNodeId,
    focusedClusterId,
    searchQuery,
    matchingSearchIds,
    activePath,
  ]);

  // Shared geometries & materials with explicit disposal
  const resources = useMemo(() => {
    const segs = lowQuality ? 10 : 20;
    const sphereGeo = new THREE.SphereGeometry(1, segs, segs);
    const haloGeo = new THREE.SphereGeometry(1, 12, 12);
    const coneGeo = new THREE.ConeGeometry(0.16, 0.48, 8);
    const ringGeo = new THREE.RingGeometry(0.96, 1.0, 48);

    const nodeMat = new THREE.MeshStandardMaterial({
      roughness: 0.28,
      metalness: 0.12,
      emissive: new THREE.Color('#0c1b33'),
      emissiveIntensity: 0.45,
    });

    const haloMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const arrowMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.85,
    });

    return { sphereGeo, haloGeo, coneGeo, ringGeo, nodeMat, haloMat, arrowMat };
  }, [lowQuality]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
      resources.sphereGeo.dispose();
      resources.haloGeo.dispose();
      resources.coneGeo.dispose();
      resources.ringGeo.dispose();
      resources.nodeMat.dispose();
      resources.haloMat.dispose();
      resources.arrowMat.dispose();
    };
  }, [resources]);

  // Update InstancedMesh transforms & colors for all actual graph nodes
  useEffect(() => {
    const mesh = nodeMeshRef.current;
    if (!mesh || layout.nodes.length === 0) return;

    const halo = haloMeshRef.current;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    layout.nodes.forEach((gNode, idx) => {
      const isSelected = gNode.id === selectedNodeId;
      const isHovered = gNode.id === hoveredNodeId;
      const isNeighbor = focusState.neighborSet.has(gNode.id);
      const isClusterMember = focusState.focusedClusterMembers.has(gNode.id);
      const isSearchHit = focusState.hasSearch && matchingSearchIds.has(gNode.id);
      const isPathNode = focusState.activePathNodes.has(gNode.id);

      const highlighted =
        isSelected ||
        isHovered ||
        isNeighbor ||
        isClusterMember ||
        isSearchHit ||
        isPathNode;

      const scaleBoost = isSelected ? 1.28 : isHovered || isSearchHit ? 1.18 : 1.0;
      const r = gNode.radius * scaleBoost;

      dummy.position.set(...gNode.position);
      dummy.scale.set(r, r, r);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      if (isPathNode) {
        color.set('#fbbf24');
      } else if (focusState.hasDimming && !highlighted) {
        color.copy(DIM_NODE_COLOR);
      } else {
        color.set(gNode.color);
      }
      mesh.setColorAt(idx, color);

      if (halo) {
        const haloScale =
          focusState.hasDimming && !highlighted
            ? 0.001
            : r * (isSelected || isHovered ? 2.15 : 1.58);
        dummy.scale.set(haloScale, haloScale, haloScale);
        dummy.updateMatrix();
        halo.setMatrixAt(idx, dummy.matrix);
        halo.setColorAt(idx, color);
      }
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();

    if (halo) {
      halo.instanceMatrix.needsUpdate = true;
      if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
    }
  }, [
    layout,
    selectedNodeId,
    hoveredNodeId,
    focusState,
    matchingSearchIds,
    lowQuality,
  ]);

  // Batched LineSegments geometry for all actual relationships (2 draw calls: direct + co-occurrence)
  const edgeBuffers = useMemo(() => {
    const directPositions: number[] = [];
    const directColors: number[] = [];
    const coocPositions: number[] = [];
    const coocColors: number[] = [];

    for (const item of layout.edges) {
      const { edge, sourcePos, targetPos } = item;
      const isDirect = edge.category === 'direct';
      const isSelected = edge.id === selectedEdgeId;
      const isPath = focusState.activePathEdges.has(edge.id);
      const touchesFocus =
        focusState.activeFocusId !== null &&
        (edge.source === focusState.activeFocusId ||
          edge.target === focusState.activeFocusId);
      // Preserve inter-cluster bridges when a cluster is focused!
      const touchesFocusedCluster =
        focusedClusterId !== null &&
        (focusState.focusedClusterMembers.has(edge.source) ||
          focusState.focusedClusterMembers.has(edge.target));

      let c: THREE.Color;
      if (isPath) {
        c = PATH_EDGE_COLOR;
      } else if (isSelected || touchesFocus || touchesFocusedCluster) {
        c = isDirect ? HIGHLIGHT_EDGE_COLOR : COOC_EDGE_COLOR;
      } else if (focusState.hasDimming) {
        c = DIM_EDGE_COLOR;
      } else {
        c = isDirect ? DIRECT_EDGE_COLOR : COOC_EDGE_COLOR;
      }

      const posArr = isDirect ? directPositions : coocPositions;
      const colArr = isDirect ? directColors : coocColors;
      posArr.push(
        sourcePos[0],
        sourcePos[1],
        sourcePos[2],
        targetPos[0],
        targetPos[1],
        targetPos[2],
      );
      colArr.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }

    const directGeo = new THREE.BufferGeometry();
    directGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(directPositions, 3),
    );
    directGeo.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(directColors, 3),
    );

    const coocGeo = new THREE.BufferGeometry();
    coocGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(coocPositions, 3),
    );
    coocGeo.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(coocColors, 3),
    );

    const directMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: focusState.hasDimming ? 0.78 : 0.62,
    });

    const coocMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: focusState.hasDimming ? 0.28 : 0.26,
    });

    return { directGeo, coocGeo, directMat, coocMat };
  }, [layout.edges, selectedEdgeId, focusedClusterId, focusState]);

  useEffect(() => {
    return () => {
      edgeBuffers.directGeo.dispose();
      edgeBuffers.coocGeo.dispose();
      edgeBuffers.directMat.dispose();
      edgeBuffers.coocMat.dispose();
    };
  }, [edgeBuffers]);

  // Batched InstancedMesh directional cones for directed relationships
  const directedEdges = useMemo(
    () => layout.edges.filter((e) => e.edge.directed),
    [layout.edges],
  );

  const activePathEdgeSegments = useMemo(() => {
    if (!activePath?.found || activePath.edgeIds.length === 0) return [];
    const edgeSet = new Set(activePath.edgeIds);
    return layout.edges
      .filter((e) => edgeSet.has(e.id))
      .map((e) => ({ sourcePos: e.sourcePos, targetPos: e.targetPos }));
  }, [activePath, layout.edges]);

  useEffect(() => {
    const arrows = arrowMeshRef.current;
    if (!arrows || directedEdges.length === 0 || lowQuality) return;

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const sVec = new THREE.Vector3();
    const tVec = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const color = new THREE.Color();

    directedEdges.forEach((item, idx) => {
      sVec.set(...item.sourcePos);
      tVec.set(...item.targetPos);
      dir.subVectors(tVec, sVec);
      const len = dir.length();
      if (len < 0.01) return;
      dir.divideScalar(len);

      const tipOffset = item.targetRadius + 0.34;
      dummy.position.copy(tVec).addScaledVector(dir, -tipOffset);
      quat.setFromUnitVectors(up, dir);
      dummy.quaternion.copy(quat);

      const isPath = focusState.activePathEdges.has(item.id);
      const touchesFocus =
        focusState.activeFocusId !== null &&
        (item.edge.source === focusState.activeFocusId ||
          item.edge.target === focusState.activeFocusId);
      const touchesCluster =
        focusedClusterId !== null &&
        (focusState.focusedClusterMembers.has(item.edge.source) ||
          focusState.focusedClusterMembers.has(item.edge.target));

      const dimmed =
        focusState.hasDimming &&
        !isPath &&
        !touchesFocus &&
        !touchesCluster &&
        item.id !== selectedEdgeId;

      const s = dimmed ? 0.001 : 1.0;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      arrows.setMatrixAt(idx, dummy.matrix);

      color.copy(
        isPath
          ? PATH_EDGE_COLOR
          : touchesFocus || touchesCluster || item.id === selectedEdgeId
            ? HIGHLIGHT_EDGE_COLOR
            : DIRECT_EDGE_COLOR,
      );
      arrows.setColorAt(idx, color);
    });

    arrows.instanceMatrix.needsUpdate = true;
    if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
  }, [directedEdges, focusState, focusedClusterId, selectedEdgeId, lowQuality]);

  // Select at most 10 high-priority labels to prevent clutter (selected, hovered, search hits, top hubs)
  const labeledNodes = useMemo<GalaxyNode3D[]>(() => {
    const picked = new Map<string, GalaxyNode3D>();
    const add = (id: string | null) => {
      if (!id) return;
      const n = layout.nodeById.get(id);
      if (n) picked.set(n.id, n);
    };

    add(selectedNodeId);
    add(hoveredNodeId);
    if (focusState.hasSearch) {
      for (const id of matchingSearchIds) {
        if (picked.size >= 10) break;
        add(id);
      }
    }
    if (focusedClusterId) {
      const cluster = layout.clusterById.get(focusedClusterId);
      if (cluster) {
        for (const id of cluster.nodeIds.slice(0, 6)) {
          if (picked.size >= 10) break;
          add(id);
        }
      }
    }
    for (const n of layout.nodes) {
      if (picked.size >= (lowQuality ? 5 : 9)) break;
      if (n.isHub) picked.set(n.id, n);
    }
    return Array.from(picked.values());
  }, [
    layout,
    selectedNodeId,
    hoveredNodeId,
    focusState.hasSearch,
    matchingSearchIds,
    focusedClusterId,
    lowQuality,
  ]);

  const handleNodeClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const gNode = layout.nodes[e.instanceId];
    if (gNode) {
      selectNode(gNode.id, true);
    }
  };

  const handleNodePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const gNode = layout.nodes[e.instanceId];
    if (gNode && gNode.id !== hoveredNodeId) {
      setHoveredNode(gNode.id);
      document.body.style.cursor = 'pointer';
    }
  };

  const handleNodePointerOut = () => {
    if (hoveredNodeId !== null) {
      setHoveredNode(null);
      document.body.style.cursor = 'auto';
    }
  };

  return (
    <>
      <color attach="background" args={['#04070f']} />
      <fog attach="fog" args={['#04070f', 58, 155]} />

      <ambientLight intensity={0.62} />
      <pointLight position={[28, 32, 26]} intensity={1.35} color="#bae6fd" />
      <pointLight position={[-26, -18, -24]} intensity={0.75} color="#c4b5fd" />

      <DistantStarfield lowQuality={lowQuality} />

      <GalaxyCameraRig
        layout={layout}
        cameraCommand={cameraCommand}
        reducedMotion={reducedMotion}
      />

      {/* Subtle Constellation Rings & Captions for Actual Clusters */}
      {!lowQuality &&
        layout.clusters.map((cluster) => {
          const isFocused = focusedClusterId === cluster.id;
          const showCaption =
            !selectedNodeId &&
            layout.clusters.length <= 10 &&
            (focusedClusterId === null || isFocused);
          return (
            <group key={cluster.id} position={cluster.center}>
              <mesh
                geometry={resources.ringGeo}
                rotation={[-Math.PI / 2, 0, 0]}
                scale={[cluster.radius, cluster.radius, 1]}
                onClick={(e) => {
                  e.stopPropagation();
                  setFocusedCluster(isFocused ? null : cluster.id);
                }}
              >
                <meshBasicMaterial
                  color={cluster.color}
                  transparent
                  opacity={isFocused ? 0.5 : 0.16}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
              {showCaption && (
                <ContainedHtml
                  position={[0, cluster.radius + 0.75, 0]}
                  distanceFactor={34}
                  clampToViewport={isFocused}
                  marginX={112}
                  marginY={28}
                >
                  <div
                    className={`galaxy-cluster-caption ${isFocused ? 'focused' : ''}`}
                    style={{ borderColor: `${cluster.color}44`, color: cluster.color }}
                  >
                    {cluster.label}
                  </div>
                </ContainedHtml>
              )}
            </group>
          );
        })}

      {/* Animated Shortest-Path Pulse Beads (disabled under reducedMotion / lowQuality) */}
      <PathPulseBeads
        pathEdges={activePathEdgeSegments}
        disabled={reducedMotion || lowQuality}
      />

      {/* Batched Relationships (Direct + Co-occurrence) */}
      <lineSegments
        geometry={edgeBuffers.directGeo}
        material={edgeBuffers.directMat}
      />
      <lineSegments
        geometry={edgeBuffers.coocGeo}
        material={edgeBuffers.coocMat}
      />

      {/* Batched Directional Cones for Directed Edges */}
      {!lowQuality && directedEdges.length > 0 && (
        <instancedMesh
          ref={arrowMeshRef}
          args={[resources.coneGeo, resources.arrowMat, directedEdges.length]}
          frustumCulled={false}
        />
      )}

      {/* Batched Graph Entities (InstancedMesh — 1 draw call) */}
      {layout.nodes.length > 0 && (
        <instancedMesh
          ref={nodeMeshRef}
          args={[resources.sphereGeo, resources.nodeMat, layout.nodes.length]}
          onClick={handleNodeClick}
          onPointerMove={handleNodePointerMove}
          onPointerOut={handleNodePointerOut}
          frustumCulled={false}
        />
      )}

      {/* Subtle Outer Luminous Halo (High Quality only) */}
      {!lowQuality && layout.nodes.length > 0 && (
        <instancedMesh
          ref={haloMeshRef}
          args={[resources.haloGeo, resources.haloMat, layout.nodes.length]}
          raycast={() => null}
          frustumCulled={false}
        />
      )}

      {/* Selective Distance-Scaled Labels (strictly contained to graph viewport) */}
      {labeledNodes.map((gNode) => {
        const isSelected = gNode.id === selectedNodeId;
        const isHovered = gNode.id === hoveredNodeId;
        return (
          <ContainedHtml
            key={gNode.id}
            position={[
              gNode.position[0],
              gNode.position[1] + gNode.radius + 0.45,
              gNode.position[2],
            ]}
            distanceFactor={24}
            clampToViewport={isSelected || isHovered}
            marginX={92}
            marginY={26}
          >
            <div
              className={`galaxy-node-label ${
                isSelected ? 'selected' : isHovered ? 'hovered' : ''
              }`}
            >
              <span
                className="entity-dot"
                style={{ background: gNode.color, width: 6, height: 6 }}
              />
              <span>{gNode.node.label}</span>
            </div>
          </ContainedHtml>
        );
      })}
    </>
  );
}
