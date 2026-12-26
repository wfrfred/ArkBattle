import * as THREE from "three";
import type {
    BoardScene,
    FacingDirection,
    OccupancySlot,
    ProjectileView,
    UnitAnchor,
    UnitView,
    UnitVisualKind,
    WorldCoord,
} from "../scene/index.js";
import { GRAPHIC, SUPPORT_LIFT_Y, supportLift, supportTileKeys, unitVisualBaseY } from "./space.js";

/** World-space points on the bodies drawn by the most recent sync. */
export interface UnitMounts {
    launchAnchor?(unit: UnitAnchor, shot: ProjectileView, baseY: number): THREE.Vector3 | null;
    fxAnchor?(unit: UnitAnchor, point: string, baseY: number): THREE.Vector3 | null;
    hitAnchor?(unit: UnitAnchor, baseY: number): THREE.Vector3 | null;
}

/**
 * Pluggable renderer boundary for battlefield units.
 * Phase 1 uses stylized 3D tactical figures; Phase 2 swaps in a Spine 3.8
 * renderer implementing this exact interface with zero stage/mode changes.
 */
export interface UnitRenderer extends UnitMounts {
    readonly group: THREE.Group;
    sync(
        units: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
        dtSeconds: number,
        /** Camera-aware bodies may orient their meshes without owning a camera. */
        camera?: THREE.Camera,
        scene?: BoardScene,
    ): void;
    hideBodyMarker?(key: string): void;
    pickUnit(raycaster: THREE.Raycaster): string | null;
    headHeightOffset(unit: UnitView): number;
    /** Optional camera-aware HUD anchor for screen-facing visual bodies. */
    headAnchor?(unit: UnitView, camera: THREE.Camera): THREE.Vector3 | null;
    dispose(): void;
}

interface UnitVisual {
    readonly root: THREE.Group;
    readonly bodyGroup: THREE.Group;
    readonly baseRing: THREE.Mesh;
    readonly bodyMesh: THREE.Mesh;
    readonly headMesh: THREE.Mesh;
    readonly chevron: THREE.Mesh;
    readonly skillAura: THREE.Mesh;
    readonly shieldRing: THREE.Mesh;
    readonly stunRing: THREE.Mesh;
    readonly hitProxy: THREE.Mesh;
    alternate: THREE.Object3D | null;
    visualKind: UnitVisualKind;
    occupancySlot: OccupancySlot | null;
    phase: number;
}

function directionAngleY(
    direction: FacingDirection | null,
    horizontal: "LEFT" | "RIGHT" | null,
): number {
    if (direction === "RIGHT") {
        return 0;
    }
    if (direction === "UP") {
        return Math.PI / 2;
    }
    if (direction === "LEFT") {
        return Math.PI;
    }
    if (direction === "DOWN") {
        return -Math.PI / 2;
    }

    return horizontal === "LEFT" ? Math.PI : 0;
}

export function unitOpacity(unit: UnitView): number {
    if (unit.preview === "GHOST") {
        return 0.55;
    }
    return unit.statuses.some((s) => s.kind === "INVISIBLE" || s.kind === "CAMOUFLAGE") ? 0.42 : 1;
}

function unitPalette(unit: UnitView): { readonly body: number; readonly accent: number } {
    switch (unit.visualKind) {
        case "PLATFORM":
            return { body: 0x38bdf8, accent: 0xfacc15 };

        case "CRATE":
            return { body: 0xd97706, accent: 0xfde68a };

        case "DEVICE":
            return { body: 0x94a3b8, accent: 0xe2e8f0 };

        case "PROJECTILE":
        case "ENEMY":
            return { body: 0xf97316, accent: 0xfed7aa };

        case "SUMMON":
            return { body: 0xa855f7, accent: 0xe9d5ff };

        case "OPERATOR":
            if (unit.profession === "DEFENDER") {
                return { body: 0x0ea5e9, accent: 0x7dd3fc };
            }
            if (unit.profession === "GUARD") {
                return { body: 0x22d3ee, accent: 0xa5f3fc };
            }
            if (unit.profession === "MEDIC") {
                return { body: 0x10b981, accent: 0xa7f3d0 };
            }
            if (unit.profession === "CASTER" || unit.profession === "SUPPORTER") {
                return { body: 0x6366f1, accent: 0xc7d2fe };
            }
            if (unit.profession === "SPECIALIST") {
                return { body: 0xec4899, accent: 0xfbcfe8 };
            }

            return { body: 0x38bdf8, accent: 0xe0f2fe };

        case "OTHER":
            return { body: 0x64748b, accent: 0xcbd5e1 };
    }
}

function isStaticDeviceKind(kind: UnitVisualKind): boolean {
    return kind === "PLATFORM" || kind === "CRATE" || kind === "DEVICE";
}

const SHELL_LIFT_Y = 0.02;
// AUE's GRAPHIC offset is measured from the surface, including the shell's lift.
const FIGURE_OFFSET = new THREE.Vector3(0, GRAPHIC.up - SHELL_LIFT_Y, GRAPHIC.south);

// Device geometry follows the supplied Stronghold visual dimensions.
const CRATE_SIZE = 0.84;
const CRATE_HEIGHT = 0.74;
const PLATFORM_SIZE = 0.94;

export class TacticalUnitRenderer implements UnitRenderer {
    readonly group = new THREE.Group();
    private readonly visuals = new Map<string, UnitVisual>();
    private supportTiles = new Set<string>();

    private readonly ringGeom = new THREE.RingGeometry(0.24, 0.34, 24);
    private readonly auraGeom = new THREE.RingGeometry(0.36, 0.46, 28);
    private readonly shieldGeom = new THREE.TorusGeometry(0.38, 0.032, 10, 28);
    private readonly stunGeom = new THREE.TorusGeometry(0.24, 0.025, 8, 20);
    private readonly operatorBodyGeom = new THREE.CylinderGeometry(0.16, 0.24, 0.52, 8);
    private readonly summonBodyGeom = new THREE.CylinderGeometry(0.18, 0.22, 0.44, 6);
    private readonly enemyBodyGeom = new THREE.ConeGeometry(0.24, 0.52, 6);
    private readonly crateGeom = new THREE.BoxGeometry(CRATE_SIZE, CRATE_HEIGHT, CRATE_SIZE);
    private readonly deviceGeom = new THREE.BoxGeometry(0.68, 0.56, 0.68);
    private readonly platformGeom = new THREE.BoxGeometry(
        PLATFORM_SIZE,
        SUPPORT_LIFT_Y,
        PLATFORM_SIZE,
    );
    private readonly headGeom = new THREE.OctahedronGeometry(0.16, 1);
    private readonly chevronGeom = new THREE.ConeGeometry(0.1, 0.2, 3);
    private readonly figureProxyGeom = new THREE.CylinderGeometry(0.34, 0.36, 0.86, 10);
    private readonly crateProxyGeom = new THREE.BoxGeometry(CRATE_SIZE, CRATE_HEIGHT, CRATE_SIZE);
    private readonly deviceProxyGeom = new THREE.BoxGeometry(0.72, 0.62, 0.72);
    private readonly platformProxyGeom = new THREE.BoxGeometry(
        PLATFORM_SIZE,
        SUPPORT_LIFT_Y,
        PLATFORM_SIZE,
    );

    /** An optional body is externally owned; the tactical shell and picking stay shared. */
    constructor(private readonly resolveBody?: (unit: UnitView) => THREE.Object3D | null) {
        this.ringGeom.rotateX(-Math.PI / 2);
        this.auraGeom.rotateX(-Math.PI / 2);
        this.shieldGeom.rotateX(Math.PI / 2);
        this.stunGeom.rotateX(Math.PI / 2);
        this.chevronGeom.rotateZ(-Math.PI / 2);
    }

    sync(
        units: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
        dtSeconds: number,
    ): void {
        const activeKeys = new Set<string>();
        this.supportTiles = supportTileKeys(units);

        for (const unit of units) {
            activeKeys.add(unit.key);

            let visual = this.visuals.get(unit.key);
            if (visual === undefined || visual.visualKind !== unit.visualKind) {
                if (visual !== undefined) {
                    this.removeVisual(unit.key, visual);
                }

                visual = this.createVisual(unit);
                this.visuals.set(unit.key, visual);
                this.group.add(visual.root);
            }

            visual.occupancySlot = unit.occupancySlot;
            visual.phase += dtSeconds * 3.2;
            const alternate = this.resolveBody?.(unit) ?? null;
            if (visual.alternate !== alternate) {
                if (visual.alternate?.parent === visual.bodyGroup) {
                    visual.bodyGroup.remove(visual.alternate);
                }
                visual.alternate = alternate;
                if (alternate !== null) {
                    visual.bodyGroup.add(alternate);
                }
            }
            const projectile = unit.visualKind === "PROJECTILE";
            const figure = alternate === null && !unit.bodyEffect && !projectile;
            visual.bodyMesh.visible = figure;
            visual.headMesh.visible = figure && !isStaticDeviceKind(unit.visualKind);

            const baseY =
                unitVisualBaseY(unit, surfaceHeightAt(unit.position)) +
                supportLift(unit, this.supportTiles);
            const facingAngle = directionAngleY(unit.deployDirection, unit.horizontalFacing);
            const lunge =
                figure && unit.attackPulse > 0 ? Math.sin(unit.attackPulse * Math.PI) * 0.16 : 0;

            visual.root.position.set(
                unit.position[0] + Math.cos(facingAngle) * lunge,
                baseY + SHELL_LIFT_Y,
                -unit.position[1] - Math.sin(facingAngle) * lunge,
            );

            if (
                alternate !== null &&
                (unit.visualKind === "OPERATOR" || unit.visualKind === "ENEMY")
            ) {
                visual.bodyGroup.position.copy(FIGURE_OFFSET);
            } else {
                const bob =
                    !figure || isStaticDeviceKind(unit.visualKind)
                        ? 0
                        : Math.sin(visual.phase) * (unit.layer === "AIR" ? 0.06 : 0.02);
                visual.bodyGroup.position.set(0, bob, 0);
            }
            visual.chevron.rotation.y = facingAngle;

            visual.root.visible = unit.present;
            const ghost = unit.preview === "GHOST";
            const undirectedPreview = unit.preview === "PLAN" && unit.deployDirection === null;
            visual.hitProxy.visible = unit.present && !ghost;
            visual.baseRing.visible =
                !undirectedPreview && !projectile && (!ghost || !!unit.bodyEffect);
            visual.chevron.visible =
                !undirectedPreview &&
                !ghost &&
                !projectile &&
                !unit.bodyEffect &&
                !isStaticDeviceKind(unit.visualKind);
            if (!unit.present) {
                continue;
            }

            const opacity = unitOpacity(unit);

            const bodyMat = visual.bodyMesh.material as THREE.MeshStandardMaterial;
            const headMat = visual.headMesh.material as THREE.MeshStandardMaterial;
            const baseRingMat = visual.baseRing.material as THREE.MeshBasicMaterial;
            const palette = unitPalette(unit);
            const skill = unit.side === "ALLY" ? unit.skill : null;
            const skillActive = skill !== null && skill.activation !== null;
            const skillReady = skill?.trigger === "MANUAL" && skill.canActivate;

            baseRingMat.color.setHex(palette.accent);
            bodyMat.color.setHex(unit.hitFlash > 0.05 ? 0xffffff : palette.body);
            bodyMat.emissive.setHex(unit.hitFlash > 0.05 ? 0xffffff : palette.body);
            bodyMat.emissiveIntensity = unit.hitFlash > 0.05 ? 0.9 : skillActive ? 0.55 : 0.2;
            bodyMat.transparent = opacity < 1;
            bodyMat.opacity = opacity;

            headMat.color.setHex(unit.hitFlash > 0.05 ? 0xffffff : palette.accent);
            headMat.emissive.setHex(palette.accent);
            headMat.emissiveIntensity = skillReady ? 0.75 : 0.22;
            headMat.transparent = opacity < 1;
            headMat.opacity = opacity;

            visual.skillAura.visible = skillActive;
            if (skillActive) {
                const auraMat = visual.skillAura.material as THREE.MeshBasicMaterial;
                auraMat.color.setHex(0xfacc15);
                const pulse = 1 + Math.sin(visual.phase * 2.5) * 0.08;
                visual.skillAura.scale.set(pulse, 1, pulse);
            }

            const hasShield = unit.statuses.some(
                (status) => status.kind === "SHIELD" || status.kind === "BARRIER",
            );
            visual.shieldRing.visible = hasShield;
            if (hasShield) {
                visual.shieldRing.rotation.z = visual.phase * 0.8;
            }

            const isStunned = unit.statuses.some((status) => status.kind === "STUN");
            visual.stunRing.visible = isStunned;
            if (isStunned) {
                visual.stunRing.rotation.z = -visual.phase * 1.8;
            }

            visual.hitProxy.userData.unitKey = unit.key;
            visual.hitProxy.userData.occupancySlot = unit.occupancySlot;
        }

        for (const [key, visual] of this.visuals) {
            if (!activeKeys.has(key)) {
                this.removeVisual(key, visual);
            }
        }
    }

    hideBodyMarker(key: string): void {
        const visual = this.visuals.get(key);
        if (visual) {
            visual.baseRing.visible = false;
        }
    }

    pickUnit(raycaster: THREE.Raycaster): string | null {
        const proxies: THREE.Object3D[] = [];

        for (const visual of this.visuals.values()) {
            if (visual.root.visible && visual.hitProxy.visible) {
                proxies.push(visual.hitProxy);
            }
        }

        const hits = raycaster.intersectObjects(proxies, false);
        if (hits.length === 0) {
            return null;
        }

        const slotRank = (slot: OccupancySlot | null | undefined): number =>
            slot === "SUPPORT" ? 1 : 0;

        hits.sort((left, right) => {
            const distDiff = left.distance - right.distance;
            if (Math.abs(distDiff) > 0.02) {
                return distDiff;
            }

            return (
                slotRank(left.object.userData.occupancySlot as OccupancySlot | null | undefined) -
                slotRank(right.object.userData.occupancySlot as OccupancySlot | null | undefined)
            );
        });

        return (hits[0]!.object.userData.unitKey as string | undefined) ?? null;
    }

    headHeightOffset(unit: UnitView): number {
        const lift = supportLift(unit, this.supportTiles);

        if (unit.visualKind === "PLATFORM") {
            return SUPPORT_LIFT_Y + 0.2;
        }
        if (unit.visualKind === "CRATE") {
            return CRATE_HEIGHT + 0.22;
        }
        if (unit.visualKind === "DEVICE") {
            return 0.74;
        }

        return 0.98 + lift;
    }

    dispose(): void {
        for (const [key, visual] of this.visuals) {
            this.removeVisual(key, visual);
        }

        this.ringGeom.dispose();
        this.auraGeom.dispose();
        this.shieldGeom.dispose();
        this.stunGeom.dispose();
        this.operatorBodyGeom.dispose();
        this.summonBodyGeom.dispose();
        this.enemyBodyGeom.dispose();
        this.crateGeom.dispose();
        this.deviceGeom.dispose();
        this.platformGeom.dispose();
        this.headGeom.dispose();
        this.chevronGeom.dispose();
        this.figureProxyGeom.dispose();
        this.crateProxyGeom.dispose();
        this.deviceProxyGeom.dispose();
        this.platformProxyGeom.dispose();
    }

    private createVisual(unit: UnitView): UnitVisual {
        const root = new THREE.Group();
        const bodyGroup = new THREE.Group();
        root.add(bodyGroup);

        const palette = unitPalette(unit);
        const staticDevice = isStaticDeviceKind(unit.visualKind);

        const baseRing = new THREE.Mesh(
            this.ringGeom,
            new THREE.MeshBasicMaterial({
                color: palette.accent,
                transparent: true,
                depthWrite: false,
                opacity: 0.85,
                side: THREE.DoubleSide,
            }),
        );
        baseRing.position.y = 0.015;
        baseRing.renderOrder = -1;
        root.add(baseRing);

        const bodyGeom =
            unit.visualKind === "PLATFORM"
                ? this.platformGeom
                : unit.visualKind === "CRATE"
                  ? this.crateGeom
                  : unit.visualKind === "DEVICE"
                    ? this.deviceGeom
                    : unit.visualKind === "ENEMY"
                      ? this.enemyBodyGeom
                      : unit.visualKind === "SUMMON"
                        ? this.summonBodyGeom
                        : this.operatorBodyGeom;

        const bodyMesh = new THREE.Mesh(
            bodyGeom,
            new THREE.MeshStandardMaterial({
                color: palette.body,
                roughness: 0.4,
                metalness: 0.35,
            }),
        );
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        bodyMesh.position.y =
            unit.visualKind === "PLATFORM"
                ? SUPPORT_LIFT_Y / 2
                : unit.visualKind === "CRATE"
                  ? CRATE_HEIGHT / 2
                  : 0.28;
        bodyGroup.add(bodyMesh);

        const headMesh = new THREE.Mesh(
            this.headGeom,
            new THREE.MeshStandardMaterial({
                color: palette.accent,
                roughness: 0.3,
                metalness: 0.25,
            }),
        );
        headMesh.castShadow = true;
        headMesh.position.y = 0.68;
        headMesh.visible = !staticDevice;
        bodyGroup.add(headMesh);

        const chevron = new THREE.Mesh(
            this.chevronGeom,
            new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, depthWrite: false }),
        );
        chevron.position.y = 0.06;
        chevron.renderOrder = -1;
        chevron.visible = !staticDevice;
        const chevronPivot = new THREE.Group();
        chevron.position.x = 0.42;
        chevronPivot.add(chevron);
        root.add(chevronPivot);

        const skillAura = new THREE.Mesh(
            this.auraGeom,
            new THREE.MeshBasicMaterial({
                color: 0xfacc15,
                transparent: true,
                depthWrite: false,
                opacity: 0.78,
                side: THREE.DoubleSide,
            }),
        );
        skillAura.position.y = 0.02;
        skillAura.renderOrder = -1;
        skillAura.visible = false;
        root.add(skillAura);

        const shieldRing = new THREE.Mesh(
            this.shieldGeom,
            new THREE.MeshStandardMaterial({
                color: 0xfbbf24,
                emissive: 0xd97706,
                emissiveIntensity: 0.7,
                transparent: true,
                opacity: 0.75,
            }),
        );
        shieldRing.position.y = 0.46;
        shieldRing.visible = false;
        bodyGroup.add(shieldRing);

        const stunRing = new THREE.Mesh(
            this.stunGeom,
            new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        );
        stunRing.position.y = 0.9;
        stunRing.visible = false;
        bodyGroup.add(stunRing);

        const proxyGeom =
            unit.visualKind === "PLATFORM"
                ? this.platformProxyGeom
                : unit.visualKind === "CRATE"
                  ? this.crateProxyGeom
                  : unit.visualKind === "DEVICE"
                    ? this.deviceProxyGeom
                    : this.figureProxyGeom;
        const hitProxy = new THREE.Mesh(proxyGeom, new THREE.MeshBasicMaterial({ visible: false }));
        hitProxy.position.y =
            unit.visualKind === "PLATFORM"
                ? SUPPORT_LIFT_Y / 2
                : unit.visualKind === "CRATE"
                  ? CRATE_HEIGHT / 2
                  : unit.visualKind === "DEVICE"
                    ? 0.31
                    : 0.46;
        hitProxy.userData.unitKey = unit.key;
        hitProxy.userData.occupancySlot = unit.occupancySlot;
        root.add(hitProxy);

        return {
            root,
            bodyGroup,
            baseRing,
            bodyMesh,
            headMesh,
            chevron: chevronPivot as unknown as THREE.Mesh,
            skillAura,
            shieldRing,
            stunRing,
            hitProxy,
            alternate: null,
            visualKind: unit.visualKind,
            occupancySlot: unit.occupancySlot,
            phase: Math.random() * Math.PI * 2,
        };
    }

    private removeVisual(key: string, visual: UnitVisual): void {
        if (visual.alternate?.parent === visual.bodyGroup) {
            visual.bodyGroup.remove(visual.alternate);
        }
        visual.root.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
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
        this.group.remove(visual.root);
        this.visuals.delete(key);
    }
}
