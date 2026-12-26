import * as THREE from "three";
import type { BoardMapView, MarkerView, TileCoord, TileView, WorldCoord } from "../scene/index.js";
import { GroundLines } from "./ground-lines.js";
import { elevationTopY, HOLE_Y, LOWLAND_Y, roundToEven } from "./space.js";

export interface BoardFraming {
    readonly center: WorldCoord;
    readonly width: number;
    readonly height: number;
}

export interface BoardSurface {
    readonly group: THREE.Group;
    readonly framing?: BoardFraming;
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
    readonly body: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
    readonly cap: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
    readonly trim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    topY: number;
}

// The complete top surface spans the logical grid cell.
const TILE_SIZE = 1;
const HOLE_THICKNESS = 0.14;
const FOUNDATION_TOP_Y = HOLE_Y - HOLE_THICKNESS;
const CAP_THICKNESS = 0.025;

function tileSignature(tile: TileView): string {
    return `${tile.elevation}|${tile.placement}|${tile.terrain}|${tile.allowsBlocking}|${tile.walkable}`;
}

function tileColors(tile: TileView) {
    switch (tile.terrain) {
        case "NORMAL":
        case "OTHER":
            break;
        case "HOLE":
            return { body: 0x090c12, cap: 0x0d111a, trim: 0x263042 };
        case "INFECTION":
            return { body: 0x522a20, cap: 0x894329, trim: 0xffaf60 };
        case "MIRE":
            return { body: 0x3e3624, cap: 0x5b5038, trim: 0xd4ba79 };
        case "GRASSLAND":
            return { body: 0x113e34, cap: 0x204f47, trim: 0x71ceaa };
        case "SPEEDUP":
            return { body: 0x322956, cap: 0x50417b, trim: 0xcab4ff };
        case "DEEPSEA":
            return { body: 0x0c2738, cap: 0x0f4c6b, trim: 0x38bdf8 };
        case "SMOG":
            return { body: 0x242a34, cap: 0x475569, trim: 0x94a3b8 };
    }

    if (tile.placement === "NONE" && !tile.walkable) {
        return { body: 0x101b24, cap: 0x18252e, trim: 0x263945 };
    }
    if (tile.elevation === "HIGHLAND") {
        return { body: 0x57708a, cap: 0x70869a, trim: 0xaac3d6 };
    }

    return { body: 0x1c2934, cap: 0x2e3e4b, trim: 0x506574 };
}

function tileMarkings(tile: TileView): THREE.BufferGeometry {
    const lines = new GroundLines();
    lines.frame(0.482, 0.014);
    if (tile.placement === "NONE" && tile.walkable && tile.terrain !== "HOLE") {
        for (let i = -7; i <= 7; i++) {
            const offset = i * 0.12;
            const start = -0.45 + Math.max(offset, 0);
            const end = 0.45 + Math.min(offset, 0);
            lines.stroke(start, offset - start, end, offset - end, 0.021);
        }
    }

    if (tile.terrain === "MIRE") {
        for (const z of [-0.35, -0.26]) {
            for (let i = 0; i < 8; i++) {
                const x = -0.36 + i * 0.09;
                const wave = i % 2 === 0 ? 0.023 : -0.023;
                lines.stroke(x, z - wave, x + 0.09, z + wave, 0.028);
            }
        }
    } else if (tile.terrain === "NORMAL" && tile.placement === "NONE" && !tile.walkable) {
        lines.stroke(-0.06, 0, 0.06, 0, 0.018);
        lines.stroke(0, -0.06, 0, 0.06, 0.018);
    } else if (
        tile.terrain === "NORMAL" &&
        tile.placement !== "NONE" &&
        tile.walkable === false &&
        tile.elevation === "LOWLAND"
    ) {
        for (let i = 0; i < 6; i++) {
            const x = -0.42 + i * 0.145;
            lines.stroke(x, 0.34, x + 0.115, 0.34, 0.076);
        }
    }

    for (const x of [-0.31, 0, 0.31]) {
        if (tile.terrain === "GRASSLAND") {
            lines.stroke(x, -0.22, x - 0.064, -0.36, 0.022);
            lines.stroke(x, -0.22, x + 0.064, -0.36, 0.022);
            lines.stroke(x, -0.22, x, -0.4, 0.022);
        } else if (tile.terrain === "INFECTION") {
            for (const side of [-0.062, 0.062]) {
                lines.stroke(x, -0.42, x + side, -0.29, 0.032);
                lines.stroke(x, -0.21, x + side, -0.29, 0.032);
            }
        } else if (tile.terrain === "SPEEDUP") {
            for (const z of [-0.4, -0.3]) {
                lines.stroke(x - 0.09, z + 0.078, x, z, 0.034);
                lines.stroke(x + 0.09, z + 0.078, x, z, 0.034);
            }
        }
    }

    return lines.geometry();
}

function createMarkerMesh(marker: MarkerView, topY: number): THREE.Group {
    const group = new THREE.Group();
    group.position.set(marker.position[0], topY + 0.019, -marker.position[1]);
    const [fill, accent] = {
        START: [0x703b3b, 0xff8874],
        END: [0x174865, 0x61d6ff],
        TELEPORT_IN: [0x493061, 0xd3a0ff],
        TELEPORT_OUT: [0x175254, 0x68eee6],
    }[marker.type];
    const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(0.97, 0.97).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: fill, toneMapped: false }),
    );
    const lines = new GroundLines();
    lines.frame(0.466, 0.032);
    if (marker.type === "START" || marker.type === "END") {
        for (const x of [-0.16, 0.04]) {
            lines.stroke(x, 0.22, x + 0.13, 0.09, 0.055);
            lines.stroke(x, 0.22, x + 0.13, 0.35, 0.055);
        }
        if (marker.type === "END") {
            lines.stroke(-0.27, 0.07, -0.27, 0.37, 0.05);
        }
    } else {
        lines.frame(0.24, 0.056);
    }
    const symbol = new THREE.Mesh(
        lines.geometry(),
        new THREE.MeshBasicMaterial({ color: accent, toneMapped: false }),
    );
    symbol.position.y = 0.002;
    group.add(pad, symbol);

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
    private readonly capPlane = new THREE.BoxGeometry(TILE_SIZE, CAP_THICKNESS, TILE_SIZE);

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
            .map(
                (m) =>
                    `${m.type}@${m.position[0]},${m.position[1]}:${this.tileTopHeight(m.position)}`,
            )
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
        const borderMat = new THREE.LineBasicMaterial({
            color: 0x263245,
            transparent: true,
            opacity: 0.8,
        });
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
        const capMat = new THREE.MeshBasicMaterial({ toneMapped: false });
        const trimMat = new THREE.MeshBasicMaterial({ toneMapped: false });

        const body = new THREE.Mesh(this.unitBox, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.userData.tileCoord = [tile.col, tile.row] as TileCoord;

        const cap = new THREE.Mesh(this.capPlane, capMat);
        cap.receiveShadow = true;
        cap.userData.tileCoord = [tile.col, tile.row] as TileCoord;

        const trim = new THREE.Mesh(new THREE.BufferGeometry(), trimMat);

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

        const thickness = topY - FOUNDATION_TOP_Y - CAP_THICKNESS;
        const colors = tileColors(tile);
        visual.body.material.color.setHex(colors.body);
        visual.body.scale.set(1, thickness, 1);
        visual.body.position.y = FOUNDATION_TOP_Y + thickness / 2;

        visual.cap.material.color.setHex(colors.cap);
        visual.cap.position.y = topY - CAP_THICKNESS / 2;

        visual.trim.geometry.dispose();
        visual.trim.geometry = tileMarkings(tile);
        visual.trim.material.color.setHex(colors.trim);
        visual.trim.position.y = topY + 0.005;
    }

    private disposeTileVisual(visual: TileVisual): void {
        visual.body.material.dispose();
        visual.cap.material.dispose();
        visual.trim.geometry.dispose();
        visual.trim.material.dispose();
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
