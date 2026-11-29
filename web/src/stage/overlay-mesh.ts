import * as THREE from "three";
import type {
    BlockLinkView,
    BoardOverlay,
    DirectionPickerOverlay,
    FacingDirection,
    ProjectileView,
    TileCoord,
    TileHighlightKind,
    UnitSide,
    UnitView,
    WorldCoord,
} from "../scene/index.js";
import { PICKER_ARM_OFFSET, PICKER_Y_OFFSET, SUPPORT_LIFT_Y } from "./space.js";

const HIGHLIGHT_STYLES: Readonly<
    Record<
        TileHighlightKind,
        { readonly color: number; readonly opacity: number; readonly lift: number }
    >
> = {
    DEPLOY_VALID: { color: 0x22c55e, opacity: 0.36, lift: 0.022 },
    SWAP_TARGET: { color: 0x38bdf8, opacity: 0.34, lift: 0.024 },
    RANGE: { color: 0xf97316, opacity: 0.3, lift: 0.028 },
    RANGE_SKILL: { color: 0xfacc15, opacity: 0.34, lift: 0.03 },
    HOVER: { color: 0xf8fafc, opacity: 0.25, lift: 0.035 },
};

const CARDINAL_OFFSETS: Readonly<Record<FacingDirection, readonly [number, number, number]>> = {
    UP: [0, -PICKER_ARM_OFFSET, Math.PI / 2],
    RIGHT: [PICKER_ARM_OFFSET, 0, 0],
    DOWN: [0, PICKER_ARM_OFFSET, -Math.PI / 2],
    LEFT: [-PICKER_ARM_OFFSET, 0, Math.PI],
};

interface HighlightEntry {
    readonly pad: THREE.Mesh;
    readonly border: THREE.LineSegments;
}

interface LinkEntry {
    readonly line: THREE.Line;
    readonly geometry: THREE.BufferGeometry;
    readonly positions: Float32Array;
}

interface ProjectileEntry {
    readonly mesh: THREE.Mesh;
    readonly side: UnitSide;
}

/**
 * Renders 3D board overlays: deployable/range tile highlights, selected unit
 * reticle, blocker-to-enemy links, projectiles, drag ghost, and 4-way facing wheel.
 */
export class OverlayRenderer {
    readonly group = new THREE.Group();
    private readonly highlightsGroup = new THREE.Group();
    private readonly linksGroup = new THREE.Group();
    private readonly projectilesGroup = new THREE.Group();
    private readonly pickerGroup = new THREE.Group();
    private readonly ghostGroup = new THREE.Group();
    private readonly selectionRing: THREE.Mesh;

    private readonly padGeom = new THREE.PlaneGeometry(0.9, 0.9);
    private readonly padBorderGeom = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 0.01, 0.9));
    private readonly boltGeom = new THREE.ConeGeometry(0.08, 0.32, 6);
    private readonly ghostBodyGeom = new THREE.CylinderGeometry(0.18, 0.25, 0.56, 8);
    private readonly ghostRingGeom = new THREE.RingGeometry(0.32, 0.42, 24);
    private readonly arrowGeom = new THREE.ConeGeometry(0.16, 0.34, 4);

    private readonly linkMaterial = new THREE.LineBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.9,
    });
    private readonly allyBoltMaterial = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    private readonly enemyBoltMaterial = new THREE.MeshBasicMaterial({ color: 0xfb7185 });

    private readonly ghostBody: THREE.Mesh;
    private readonly ghostRing: THREE.Mesh;
    private readonly pickerArms = new Map<FacingDirection, THREE.Mesh>();
    private readonly pickerCenterRing: THREE.Mesh;
    private readonly highlightPadMaterials = new Map<TileHighlightKind, THREE.MeshBasicMaterial>();
    private readonly highlightBorderMaterials = new Map<
        TileHighlightKind,
        THREE.LineBasicMaterial
    >();
    private readonly highlightEntries = new Map<string, HighlightEntry>();
    private readonly linkEntries = new Map<string, LinkEntry>();
    private readonly projectileEntries = new Map<string, ProjectileEntry>();
    private elapsed = 0;

    constructor() {
        this.padGeom.rotateX(-Math.PI / 2);
        this.boltGeom.rotateZ(-Math.PI / 2);
        this.ghostRingGeom.rotateX(-Math.PI / 2);
        this.arrowGeom.rotateZ(-Math.PI / 2);

        const selGeom = new THREE.RingGeometry(0.42, 0.5, 32);
        selGeom.rotateX(-Math.PI / 2);
        this.selectionRing = new THREE.Mesh(
            selGeom,
            new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                depthWrite: false,
                opacity: 0.92,
                side: THREE.DoubleSide,
            }),
        );
        this.selectionRing.renderOrder = -1;
        this.selectionRing.visible = false;

        this.ghostBody = new THREE.Mesh(
            this.ghostBodyGeom,
            new THREE.MeshStandardMaterial({
                color: 0x38bdf8,
                emissive: 0x0ea5e9,
                emissiveIntensity: 0.55,
                transparent: true,
                opacity: 0.65,
            }),
        );
        this.ghostBody.position.y = 0.32;
        this.ghostRing = new THREE.Mesh(
            this.ghostRingGeom,
            new THREE.MeshBasicMaterial({
                color: 0x22c55e,
                transparent: true,
                depthWrite: false,
                opacity: 0.9,
                side: THREE.DoubleSide,
            }),
        );
        this.ghostRing.position.y = 0.03;
        this.ghostRing.renderOrder = -1;
        this.ghostGroup.add(this.ghostBody, this.ghostRing);
        this.ghostGroup.visible = false;

        const centerGeom = new THREE.RingGeometry(0.46, 0.54, 32);
        centerGeom.rotateX(-Math.PI / 2);
        this.pickerCenterRing = new THREE.Mesh(
            centerGeom,
            new THREE.MeshBasicMaterial({
                color: 0xf8fafc,
                transparent: true,
                opacity: 0.85,
                side: THREE.DoubleSide,
                depthTest: false,
                depthWrite: false,
            }),
        );
        this.pickerCenterRing.renderOrder = 20;
        this.pickerGroup.add(this.pickerCenterRing);

        for (const direction of ["UP", "RIGHT", "DOWN", "LEFT"] as const) {
            const [ox, oz, rotY] = CARDINAL_OFFSETS[direction];
            const arm = new THREE.Mesh(
                this.arrowGeom,
                new THREE.MeshBasicMaterial({
                    color: 0x94a3b8,
                    transparent: true,
                    opacity: 0.72,
                    depthTest: false,
                    depthWrite: false,
                }),
            );
            arm.position.set(ox, 0, oz);
            arm.rotation.y = rotY;
            arm.renderOrder = 20;
            this.pickerArms.set(direction, arm);
            this.pickerGroup.add(arm);
        }

        this.pickerGroup.visible = false;

        for (const kind of Object.keys(HIGHLIGHT_STYLES) as TileHighlightKind[]) {
            const style = HIGHLIGHT_STYLES[kind];
            this.highlightPadMaterials.set(
                kind,
                new THREE.MeshBasicMaterial({
                    color: style.color,
                    transparent: true,
                    opacity: style.opacity,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                }),
            );
            this.highlightBorderMaterials.set(
                kind,
                new THREE.LineBasicMaterial({
                    color: style.color,
                    transparent: true,
                    depthWrite: false,
                    opacity: Math.min(1, style.opacity + 0.4),
                }),
            );
        }

        this.group.add(
            this.highlightsGroup,
            this.selectionRing,
            this.linksGroup,
            this.projectilesGroup,
            this.ghostGroup,
            this.pickerGroup,
        );
    }

    sync(
        overlay: BoardOverlay,
        units: readonly UnitView[],
        projectiles: readonly ProjectileView[],
        links: readonly BlockLinkView[],
        tileTopHeight: (tile: TileCoord) => number,
        surfaceHeightAt: (world: WorldCoord) => number,
        dtSeconds: number,
    ): void {
        this.elapsed += dtSeconds;

        this.syncHighlights(overlay, tileTopHeight);
        this.syncSelection(overlay.selectedUnitKey, units, surfaceHeightAt);
        this.syncLinks(links, surfaceHeightAt);
        this.syncProjectiles(projectiles, surfaceHeightAt);
        this.syncDragGhost(overlay, tileTopHeight, surfaceHeightAt);
        this.syncDirectionPicker(overlay.directionPicker, tileTopHeight);
    }

    dispose(): void {
        for (const entry of this.highlightEntries.values()) {
            this.highlightsGroup.remove(entry.pad, entry.border);
        }
        this.highlightEntries.clear();
        for (const mat of this.highlightPadMaterials.values()) {
            mat.dispose();
        }
        for (const mat of this.highlightBorderMaterials.values()) {
            mat.dispose();
        }
        for (const entry of this.linkEntries.values()) {
            this.linksGroup.remove(entry.line);
            entry.geometry.dispose();
        }
        this.linkEntries.clear();
        for (const entry of this.projectileEntries.values()) {
            this.projectilesGroup.remove(entry.mesh);
        }
        this.projectileEntries.clear();

        this.linkMaterial.dispose();
        this.allyBoltMaterial.dispose();
        this.enemyBoltMaterial.dispose();
        this.selectionRing.geometry.dispose();
        (this.selectionRing.material as THREE.Material).dispose();
        this.pickerCenterRing.geometry.dispose();
        (this.pickerCenterRing.material as THREE.Material).dispose();
        for (const arm of this.pickerArms.values()) {
            (arm.material as THREE.Material).dispose();
        }
        (this.ghostBody.material as THREE.Material).dispose();
        (this.ghostRing.material as THREE.Material).dispose();

        this.padGeom.dispose();
        this.padBorderGeom.dispose();
        this.boltGeom.dispose();
        this.ghostBodyGeom.dispose();
        this.ghostRingGeom.dispose();
        this.arrowGeom.dispose();
    }

    private syncHighlights(
        overlay: BoardOverlay,
        tileTopHeight: (tile: TileCoord) => number,
    ): void {
        const items = [...overlay.highlights];
        if (overlay.directionPicker?.direction != null) {
            const preview =
                overlay.directionPicker.previewRanges[overlay.directionPicker.direction];
            for (const tile of preview) {
                items.push({ position: tile, kind: "RANGE" });
            }
        }
        if (overlay.hoveredTile !== null) {
            items.push({ position: overlay.hoveredTile, kind: "HOVER" });
        }

        const activeKeys = new Set<string>();

        for (const item of items) {
            const key = `${item.kind}:${item.position[0]},${item.position[1]}`;
            if (activeKeys.has(key)) {
                continue;
            }
            activeKeys.add(key);

            const style = HIGHLIGHT_STYLES[item.kind];
            const y = tileTopHeight(item.position) + style.lift;

            let entry = this.highlightEntries.get(key);
            if (entry === undefined) {
                const pad = new THREE.Mesh(this.padGeom, this.highlightPadMaterials.get(item.kind));
                const border = new THREE.LineSegments(
                    this.padBorderGeom,
                    this.highlightBorderMaterials.get(item.kind),
                );
                // Ground paint must precede transparent actor bodies, even
                // when the marker's center is nearer than the actor's feet.
                pad.renderOrder = -2;
                border.renderOrder = -2;
                entry = { pad, border };
                this.highlightEntries.set(key, entry);
                this.highlightsGroup.add(pad, border);
            }

            entry.pad.position.set(item.position[0], y, -item.position[1]);
            entry.border.position.set(item.position[0], y + 0.005, -item.position[1]);
        }

        for (const [key, entry] of this.highlightEntries) {
            if (!activeKeys.has(key)) {
                this.highlightsGroup.remove(entry.pad, entry.border);
                this.highlightEntries.delete(key);
            }
        }
    }

    private syncSelection(
        selectedKey: string | null,
        units: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
    ): void {
        const selected =
            selectedKey === null ? undefined : units.find((u) => u.key === selectedKey);
        if (selected === undefined || !selected.present) {
            this.selectionRing.visible = false;

            return;
        }

        this.selectionRing.visible = true;
        const tile = selected.tile;
        const mountedOnSupport =
            selected.occupancySlot === "OCCUPANT" &&
            tile !== null &&
            units.some(
                (unit) =>
                    unit.present &&
                    unit.occupancySlot === "SUPPORT" &&
                    unit.tile !== null &&
                    unit.tile[0] === tile[0] &&
                    unit.tile[1] === tile[1],
            );
        const y =
            surfaceHeightAt(selected.position) + (mountedOnSupport ? SUPPORT_LIFT_Y : 0) + 0.04;
        this.selectionRing.position.set(selected.position[0], y, -selected.position[1]);
        const pulse = 1 + Math.sin(this.elapsed * 5) * 0.06;
        this.selectionRing.scale.set(pulse, 1, pulse);
    }

    private syncLinks(
        links: readonly BlockLinkView[],
        surfaceHeightAt: (world: WorldCoord) => number,
    ): void {
        const activeKeys = new Set<string>();

        for (const link of links) {
            activeKeys.add(link.key);
            let entry = this.linkEntries.get(link.key);
            if (entry === undefined) {
                const positions = new Float32Array(6);
                const geometry = new THREE.BufferGeometry();
                geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
                const line = new THREE.Line(geometry, this.linkMaterial);
                entry = { line, geometry, positions };
                this.linkEntries.set(link.key, entry);
                this.linksGroup.add(line);
            }

            const fromY = surfaceHeightAt(link.from) + 0.24;
            const toY = surfaceHeightAt(link.to) + 0.24;
            const { positions } = entry;
            if (
                positions[0] !== link.from[0] ||
                positions[1] !== fromY ||
                positions[2] !== -link.from[1] ||
                positions[3] !== link.to[0] ||
                positions[4] !== toY ||
                positions[5] !== -link.to[1]
            ) {
                positions[0] = link.from[0];
                positions[1] = fromY;
                positions[2] = -link.from[1];
                positions[3] = link.to[0];
                positions[4] = toY;
                positions[5] = -link.to[1];
                const attr = entry.geometry.getAttribute("position") as THREE.BufferAttribute;
                attr.needsUpdate = true;
                entry.geometry.computeBoundingSphere();
            }
        }

        for (const [key, entry] of this.linkEntries) {
            if (!activeKeys.has(key)) {
                this.linksGroup.remove(entry.line);
                entry.geometry.dispose();
                this.linkEntries.delete(key);
            }
        }
    }

    private syncProjectiles(
        projectiles: readonly ProjectileView[],
        surfaceHeightAt: (world: WorldCoord) => number,
    ): void {
        const activeKeys = new Set<string>();

        for (const proj of projectiles) {
            activeKeys.add(proj.key);
            let entry = this.projectileEntries.get(proj.key);
            if (entry === undefined || entry.side !== proj.side) {
                if (entry !== undefined) {
                    this.projectilesGroup.remove(entry.mesh);
                }
                const material =
                    proj.side === "ENEMY" ? this.enemyBoltMaterial : this.allyBoltMaterial;
                const mesh = new THREE.Mesh(this.boltGeom, material);
                entry = { mesh, side: proj.side };
                this.projectileEntries.set(proj.key, entry);
                this.projectilesGroup.add(mesh);
            }

            const y = surfaceHeightAt(proj.position) + 0.56;
            const dx = proj.position[0] - proj.previousPosition[0];
            const dy = proj.position[1] - proj.previousPosition[1];
            const angle = Math.abs(dx) + Math.abs(dy) > 1e-4 ? Math.atan2(dy, dx) : 0;

            entry.mesh.position.set(proj.position[0], y, -proj.position[1]);
            entry.mesh.rotation.y = angle;
        }

        for (const [key, entry] of this.projectileEntries) {
            if (!activeKeys.has(key)) {
                this.projectilesGroup.remove(entry.mesh);
                this.projectileEntries.delete(key);
            }
        }
    }

    private syncDragGhost(
        overlay: BoardOverlay,
        tileTopHeight: (tile: TileCoord) => number,
        surfaceHeightAt: (world: WorldCoord) => number,
    ): void {
        const ghost = overlay.dragGhost;
        if (ghost === null || (ghost.tile === null && ghost.worldPosition === null)) {
            this.ghostGroup.visible = false;

            return;
        }

        this.ghostGroup.visible = true;
        const pos = ghost.tile ?? ghost.worldPosition!;
        const y =
            ghost.tile !== null ? tileTopHeight(ghost.tile) : surfaceHeightAt(ghost.worldPosition!);
        this.ghostGroup.position.set(pos[0], y + 0.02, -pos[1]);

        const ringColor = ghost.valid ? 0x22c55e : 0xf43f5e;
        const bodyColor = ghost.valid ? 0x38bdf8 : 0xf43f5e;
        (this.ghostRing.material as THREE.MeshBasicMaterial).color.setHex(ringColor);
        const bodyMat = this.ghostBody.material as THREE.MeshStandardMaterial;
        bodyMat.color.setHex(bodyColor);
        bodyMat.emissive.setHex(bodyColor);
    }

    private syncDirectionPicker(
        picker: DirectionPickerOverlay | null,
        tileTopHeight: (tile: TileCoord) => number,
    ): void {
        if (picker === null) {
            this.pickerGroup.visible = false;

            return;
        }

        this.pickerGroup.visible = true;
        const y = tileTopHeight(picker.tile) + PICKER_Y_OFFSET;
        this.pickerGroup.position.set(picker.tile[0], y, -picker.tile[1]);

        for (const [direction, arm] of this.pickerArms) {
            const active = picker.direction === direction;
            const mat = arm.material as THREE.MeshBasicMaterial;
            mat.color.setHex(active ? 0xf97316 : 0xcbd5e1);
            mat.opacity = active ? 1 : 0.6;
            const scale = active ? 1.35 : 0.92;
            arm.scale.set(scale, scale, scale);
        }
    }
}
