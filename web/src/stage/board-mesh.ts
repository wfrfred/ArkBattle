import * as THREE from "three";
import type { BoardMapView, MarkerView, TileCoord, TileView, WorldCoord } from "../scene/index.js";
import { elevationTopY, HIGHLAND_Y, HOLE_Y, LOWLAND_Y, roundToEven } from "./space.js";

export interface BoardSurface {
    readonly group: THREE.Group;
    sync(map: BoardMapView): void;
    surfaceHeightAt(world: WorldCoord): number;
    tileTopHeight(tile: TileCoord): number;
    pickTile(raycaster: THREE.Raycaster): TileCoord | null;
    dispose(): void;
}

interface TileVisual {
    readonly key: string;
    signature: string;
    readonly group: THREE.Group;
    readonly body: THREE.Mesh;
    readonly cap: THREE.Mesh;
    readonly trim: THREE.LineSegments;
    topY: number;
}

// The complete top surface spans the logical grid cell.
const TILE_SIZE = 1;
const HOLE_THICKNESS = 0.14;
const FOUNDATION_TOP_Y = HOLE_Y - HOLE_THICKNESS;
const LOWLAND_THICKNESS = LOWLAND_Y - FOUNDATION_TOP_Y;
const HIGHLAND_THICKNESS = HIGHLAND_Y - FOUNDATION_TOP_Y;

function tileSignature(tile: TileView): string {
    return `${tile.elevation}|${tile.placement}|${tile.terrain}|${tile.allowsBlocking}|${tile.walkCost}`;
}

function tileColors(tile: TileView): {
    readonly body: number;
    readonly cap: number;
    readonly emissive: number;
    readonly trim: number;
} {
    if (tile.terrain === "HOLE") {
        return { body: 0x090c12, cap: 0x0d111a, emissive: 0x04060a, trim: 0x263042 };
    }
    if (tile.terrain === "INFECTION") {
        return { body: 0x3b2316, cap: 0xc2571a, emissive: 0x6b2809, trim: 0xfb923c };
    }
    if (tile.terrain === "MIRE") {
        return { body: 0x2b2419, cap: 0x4b402a, emissive: 0x1a150c, trim: 0x85714c };
    }
    if (tile.terrain === "DEEPSEA") {
        return { body: 0x0c2738, cap: 0x0f4c6b, emissive: 0x082f49, trim: 0x38bdf8 };
    }
    if (tile.terrain === "SMOG") {
        return { body: 0x242a34, cap: 0x475569, emissive: 0x1e293b, trim: 0x94a3b8 };
    }

    if (tile.elevation === "HIGHLAND") {
        if (tile.placement === "RANGED" || tile.placement === "ALL") {
            return { body: 0x2e3748, cap: 0x49576e, emissive: 0x0f172a, trim: 0x7c8ea8 };
        }

        return { body: 0x1f2532, cap: 0x2a3140, emissive: 0x0a0d14, trim: 0x424d61 };
    }

    if (tile.placement === "MELEE" || tile.placement === "ALL") {
        return { body: 0x1c222e, cap: 0x2a3444, emissive: 0x090d16, trim: 0x4b5c75 };
    }

    return { body: 0x151923, cap: 0x1d2330, emissive: 0x05070c, trim: 0x323b4d };
}

function createMarkerMesh(marker: MarkerView, topY: number): THREE.Group {
    const group = new THREE.Group();
    group.position.set(marker.position[0], topY + 0.02, -marker.position[1]);

    const color =
        marker.type === "END"
            ? 0x38bdf8
            : marker.type === "START"
              ? 0xf43f5e
              : marker.type === "TELEPORT_IN"
                ? 0xa855f7
                : 0x22d3ee;

    const frameGeom = new THREE.RingGeometry(0.28, 0.38, 4);
    frameGeom.rotateX(-Math.PI / 2);
    frameGeom.rotateY(Math.PI / 4);

    const frameMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
    });
    const frame = new THREE.Mesh(frameGeom, frameMat);
    group.add(frame);

    const pillarGeom = new THREE.BoxGeometry(0.08, 0.42, 0.08);
    const pillarMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.65,
        roughness: 0.3,
        metalness: 0.4,
    });

    for (const [ox, oz] of [
        [-0.34, -0.34],
        [0.34, -0.34],
        [-0.34, 0.34],
        [0.34, 0.34],
    ] as const) {
        const pillar = new THREE.Mesh(pillarGeom, pillarMat);
        pillar.position.set(ox, 0.21, oz);
        group.add(pillar);
    }

    return group;
}

/**
 * Procedural Three.js tactical 3D board surface.
 * Automatically renders any ArkBattle map (lowland, raised highland, recessed
 * holes, special terrain pads, start/end gates) and diffs dynamic tile mutations
 * in place when devices modify tiles at runtime.
 */
export class ProceduralBoardSurface implements BoardSurface {
    readonly group = new THREE.Group();
    private readonly tilesGroup = new THREE.Group();
    private readonly markersGroup = new THREE.Group();
    private readonly baseGroup = new THREE.Group();

    private readonly unitBox = new THREE.BoxGeometry(TILE_SIZE, 1, TILE_SIZE);
    private readonly capPlane = new THREE.BoxGeometry(TILE_SIZE, 0.025, TILE_SIZE);
    private readonly trimEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_SIZE, 0.02, TILE_SIZE));

    private tiles = new Map<string, TileVisual>();
    private rows = 0;
    private columns = 0;
    private markerSignature = "";

    constructor() {
        this.group.add(this.baseGroup, this.tilesGroup, this.markersGroup);
    }

    sync(map: BoardMapView): void {
        if (this.rows !== map.rows || this.columns !== map.columns) {
            this.rebuildFoundation(map.rows, map.columns);
        }

        const activeKeys = new Set<string>();

        for (const tile of map.tiles) {
            const key = `${tile.col},${tile.row}`;
            activeKeys.add(key);

            const sig = tileSignature(tile);
            const existing = this.tiles.get(key);
            if (existing === undefined) {
                const visual = this.createTileVisual(tile, sig);
                this.tiles.set(key, visual);
                this.tilesGroup.add(visual.group);
            } else if (existing.signature !== sig) {
                this.updateTileVisual(existing, tile, sig);
            }
        }

        for (const [key, visual] of this.tiles) {
            if (!activeKeys.has(key)) {
                this.disposeTileVisual(visual);
                this.tilesGroup.remove(visual.group);
                this.tiles.delete(key);
            }
        }

        const nextMarkerSig = map.markers
            .map((m) => `${m.type}@${m.position[0]},${m.position[1]}:${this.tileTopHeight(m.position)}`)
            .join(";");
        if (nextMarkerSig !== this.markerSignature) {
            this.rebuildMarkers(map.markers);
            this.markerSignature = nextMarkerSig;
        }
    }

    tileTopHeight(tile: TileCoord): number {
        return this.tiles.get(`${tile[0]},${tile[1]}`)?.topY ?? LOWLAND_Y;
    }

    surfaceHeightAt(world: WorldCoord): number {
        const col = roundToEven(world[0]);
        const row = roundToEven(world[1]);

        return this.tileTopHeight([col, row]);
    }

    pickTile(raycaster: THREE.Raycaster): TileCoord | null {
        const meshes: THREE.Object3D[] = [];

        for (const visual of this.tiles.values()) {
            meshes.push(visual.body, visual.cap);
        }

        const hits = raycaster.intersectObjects(meshes, false);
        const first = hits[0];
        if (first === undefined) {
            return null;
        }

        const coord = first.object.userData.tileCoord as TileCoord | undefined;

        return coord ?? null;
    }

    dispose(): void {
        for (const visual of this.tiles.values()) {
            this.disposeTileVisual(visual);
        }

        this.tiles.clear();
        this.clearGroup(this.markersGroup);
        this.clearGroup(this.baseGroup);
        this.unitBox.dispose();
        this.capPlane.dispose();
        this.trimEdges.dispose();
    }

    private rebuildFoundation(rows: number, columns: number): void {
        this.rows = rows;
        this.columns = columns;
        this.clearGroup(this.baseGroup);

        const slabHeight = 0.32;
        const slabGeom = new THREE.BoxGeometry(columns + 0.9, slabHeight, rows + 0.9);
        const slabMat = new THREE.MeshStandardMaterial({
            color: 0x0d1118,
            roughness: 0.85,
            metalness: 0.25,
        });
        const slab = new THREE.Mesh(slabGeom, slabMat);
        slab.position.set((columns - 1) / 2, FOUNDATION_TOP_Y - slabHeight / 2, -((rows - 1) / 2));
        slab.receiveShadow = true;
        this.baseGroup.add(slab);

        const borderGeom = new THREE.EdgesGeometry(
            new THREE.BoxGeometry(columns + 0.92, slabHeight + 0.01, rows + 0.92),
        );
        const borderMat = new THREE.LineBasicMaterial({ color: 0x263245, transparent: true, opacity: 0.8 });
        const border = new THREE.LineSegments(borderGeom, borderMat);
        border.position.copy(slab.position);
        this.baseGroup.add(border);
    }

    private rebuildMarkers(markers: readonly MarkerView[]): void {
        this.clearGroup(this.markersGroup);

        for (const marker of markers) {
            const topY = this.tileTopHeight(marker.position);
            this.markersGroup.add(createMarkerMesh(marker, topY));
        }
    }

    private createTileVisual(tile: TileView, signature: string): TileVisual {
        const group = new THREE.Group();
        group.position.set(tile.col, 0, -tile.row);

        const bodyMat = new THREE.MeshStandardMaterial({
            roughness: 0.72,
            metalness: 0.22,
        });
        const capMat = new THREE.MeshStandardMaterial({
            roughness: 0.55,
            metalness: 0.18,
        });
        const trimMat = new THREE.LineBasicMaterial({
            transparent: true,
            opacity: 0.65,
        });

        const body = new THREE.Mesh(this.unitBox, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.userData.tileCoord = [tile.col, tile.row] as TileCoord;

        const cap = new THREE.Mesh(this.capPlane, capMat);
        cap.receiveShadow = true;
        cap.userData.tileCoord = [tile.col, tile.row] as TileCoord;

        const trim = new THREE.LineSegments(this.trimEdges, trimMat);

        group.add(body, cap, trim);

        const visual: TileVisual = {
            key: `${tile.col},${tile.row}`,
            signature,
            group,
            body,
            cap,
            trim,
            topY: 0,
        };
        this.updateTileVisual(visual, tile, signature);

        return visual;
    }

    private updateTileVisual(visual: TileVisual, tile: TileView, signature: string): void {
        visual.signature = signature;
        const topY = elevationTopY(tile.elevation, tile.terrain);
        visual.topY = topY;

        const thickness =
            tile.terrain === "HOLE"
                ? HOLE_THICKNESS
                : tile.elevation === "HIGHLAND"
                  ? HIGHLAND_THICKNESS
                  : LOWLAND_THICKNESS;

        const colors = tileColors(tile);
        const bodyMat = visual.body.material as THREE.MeshStandardMaterial;
        bodyMat.color.setHex(colors.body);
        bodyMat.emissive.setHex(colors.emissive);
        bodyMat.emissiveIntensity = tile.terrain === "INFECTION" ? 0.35 : 0.15;

        visual.body.scale.set(1, thickness, 1);
        visual.body.position.y = topY - thickness / 2;

        const capMat = visual.cap.material as THREE.MeshStandardMaterial;
        capMat.color.setHex(colors.cap);
        capMat.emissive.setHex(colors.emissive);
        capMat.emissiveIntensity =
            tile.terrain === "INFECTION" || tile.terrain === "DEEPSEA" ? 0.55 : 0.12;
        visual.cap.position.y = topY + 0.005;

        const trimMat = visual.trim.material as THREE.LineBasicMaterial;
        trimMat.color.setHex(colors.trim);
        visual.trim.position.y = topY + 0.015;

        if (tile.terrain === "HOLE") {
            visual.body.position.y = HOLE_Y - HOLE_THICKNESS / 2;
        }
    }

    private disposeTileVisual(visual: TileVisual): void {
        (visual.body.material as THREE.Material).dispose();
        (visual.cap.material as THREE.Material).dispose();
        (visual.trim.material as THREE.Material).dispose();
    }

    private clearGroup(target: THREE.Group): void {
        for (const child of [...target.children]) {
            child.traverse((obj) => {
                if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
                    (obj.geometry as THREE.BufferGeometry).dispose();
                    const materials = obj.material as THREE.Material | THREE.Material[];
                    if (Array.isArray(materials)) {
                        for (const mat of materials) {
                            mat.dispose();
                        }
                    } else {
                        materials.dispose();
                    }
                }
            });
            target.remove(child);
        }
    }
}
