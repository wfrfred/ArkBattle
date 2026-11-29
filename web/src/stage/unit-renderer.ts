import * as THREE from "three";
import type { FacingDirection, UnitView, WorldCoord } from "../scene/index.js";
import { AIR_HOVER_Y } from "./space.js";

/**
 * Pluggable renderer boundary for battlefield units.
 * Phase 1 uses stylized 3D tactical figures; Phase 2 swaps in a Spine 3.8
 * renderer implementing this exact interface with zero stage/mode changes.
 */
export interface UnitRenderer {
    readonly group: THREE.Group;
    sync(
        units: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
        dtSeconds: number,
    ): void;
    pickUnit(raycaster: THREE.Raycaster): string | null;
    headHeightOffset(unit: UnitView): number;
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
    role: UnitView["role"];
    definitionId: string;
    phase: number;
}

function directionAngleY(direction: FacingDirection | null, horizontal: "LEFT" | "RIGHT" | null): number {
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

function unitPalette(unit: UnitView): { readonly body: number; readonly accent: number } {
    if (unit.role === "DEVICE") {
        return unit.definitionId.includes("plat")
            ? { body: 0x38bdf8, accent: 0xfacc15 }
            : { body: 0xd97706, accent: 0xfde68a };
    }
    if (unit.side === "ENEMY") {
        return unit.definitionId.includes("bow")
            ? { body: 0xe11d48, accent: 0xfda4af }
            : { body: 0xf97316, accent: 0xfed7aa };
    }
    if (unit.profession === "DEFENDER") {
        return { body: 0x0ea5e9, accent: 0x7dd3fc };
    }
    if (unit.profession === "GUARD") {
        return { body: 0x22d3ee, accent: 0xa5f3fc };
    }

    return { body: 0x38bdf8, accent: 0xe0f2fe };
}

export class TacticalUnitRenderer implements UnitRenderer {
    readonly group = new THREE.Group();
    private readonly visuals = new Map<string, UnitVisual>();

    private readonly ringGeom = new THREE.RingGeometry(0.24, 0.34, 24);
    private readonly auraGeom = new THREE.RingGeometry(0.36, 0.46, 28);
    private readonly shieldGeom = new THREE.TorusGeometry(0.38, 0.032, 10, 28);
    private readonly stunGeom = new THREE.TorusGeometry(0.24, 0.025, 8, 20);
    private readonly operatorBodyGeom = new THREE.CylinderGeometry(0.16, 0.24, 0.52, 8);
    private readonly enemyBodyGeom = new THREE.ConeGeometry(0.24, 0.52, 6);
    private readonly crateGeom = new THREE.BoxGeometry(0.68, 0.56, 0.68);
    private readonly platformGeom = new THREE.CylinderGeometry(0.42, 0.46, 0.24, 8);
    private readonly headGeom = new THREE.OctahedronGeometry(0.16, 1);
    private readonly chevronGeom = new THREE.ConeGeometry(0.1, 0.2, 3);
    private readonly proxyGeom = new THREE.CylinderGeometry(0.4, 0.4, 1.0, 10);

    constructor() {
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

        for (const unit of units) {
            activeKeys.add(unit.key);

            let visual = this.visuals.get(unit.key);
            if (visual === undefined || visual.role !== unit.role || visual.definitionId !== unit.definitionId) {
                if (visual !== undefined) {
                    this.removeVisual(unit.key, visual);
                }

                visual = this.createVisual(unit);
                this.visuals.set(unit.key, visual);
                this.group.add(visual.root);
            }

            visual.phase += dtSeconds * 3.2;

            const baseY = surfaceHeightAt(unit.position) + (unit.layer === "AIR" ? AIR_HOVER_Y : 0);
            const facingAngle = directionAngleY(unit.deployDirection, unit.horizontalFacing);
            const lunge = unit.attackPulse > 0 ? Math.sin(unit.attackPulse * Math.PI) * 0.16 : 0;

            visual.root.position.set(
                unit.position[0] + Math.cos(facingAngle) * lunge,
                baseY + 0.02,
                -unit.position[1] - Math.sin(facingAngle) * lunge,
            );

            const bob =
                unit.role === "DEVICE"
                    ? 0
                    : Math.sin(visual.phase) * (unit.layer === "AIR" ? 0.06 : 0.02);
            visual.bodyGroup.position.y = bob;
            visual.chevron.rotation.y = facingAngle;

            visual.root.visible = unit.present;
            visual.hitProxy.visible = unit.present;
            if (!unit.present) {
                continue;
            }

            const isInvisible = unit.statuses.includes("INVISIBLE");
            const opacity = isInvisible ? 0.42 : 1;

            const bodyMat = visual.bodyMesh.material as THREE.MeshStandardMaterial;
            const headMat = visual.headMesh.material as THREE.MeshStandardMaterial;
            const palette = unitPalette(unit);

            bodyMat.color.setHex(unit.hitFlash > 0.05 ? 0xffffff : palette.body);
            bodyMat.emissive.setHex(unit.hitFlash > 0.05 ? 0xffffff : palette.body);
            bodyMat.emissiveIntensity =
                unit.hitFlash > 0.05 ? 0.9 : unit.sp?.active ? 0.55 : 0.2;
            bodyMat.transparent = opacity < 1;
            bodyMat.opacity = opacity;

            const spCharged =
                unit.sp !== null &&
                !unit.sp.active &&
                unit.sp.trigger === "MANUAL" &&
                unit.sp.cost > 0 &&
                unit.sp.current >= unit.sp.cost;

            headMat.color.setHex(unit.hitFlash > 0.05 ? 0xffffff : palette.accent);
            headMat.emissive.setHex(palette.accent);
            headMat.emissiveIntensity = spCharged ? 0.75 : 0.22;
            headMat.transparent = opacity < 1;
            headMat.opacity = opacity;

            const spActive = unit.sp?.active === true;
            const skillActiveOrCharged = spActive || spCharged;
            visual.skillAura.visible = skillActiveOrCharged;
            if (skillActiveOrCharged) {
                const auraMat = visual.skillAura.material as THREE.MeshBasicMaterial;
                auraMat.color.setHex(spActive ? 0xfacc15 : 0x4ade80);
                const pulse = 1 + Math.sin(visual.phase * 2.5) * 0.08;
                visual.skillAura.scale.set(pulse, 1, pulse);
            }

            const hasShield = unit.statuses.some((status) => status.startsWith("SHIELD:"));
            visual.shieldRing.visible = hasShield;
            if (hasShield) {
                visual.shieldRing.rotation.z = visual.phase * 0.8;
            }

            const isStunned = unit.statuses.includes("STUN");
            visual.stunRing.visible = isStunned;
            if (isStunned) {
                visual.stunRing.rotation.z = -visual.phase * 1.8;
            }

            visual.hitProxy.userData.unitKey = unit.key;
        }

        for (const [key, visual] of this.visuals) {
            if (!activeKeys.has(key)) {
                this.removeVisual(key, visual);
            }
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
        const first = hits[0];
        if (first === undefined) {
            return null;
        }

        return (first.object.userData.unitKey as string | undefined) ?? null;
    }

    headHeightOffset(unit: UnitView): number {
        if (unit.role === "DEVICE") {
            return unit.definitionId.includes("plat") ? 0.55 : 0.78;
        }

        return 0.98;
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
        this.enemyBodyGeom.dispose();
        this.crateGeom.dispose();
        this.platformGeom.dispose();
        this.headGeom.dispose();
        this.chevronGeom.dispose();
        this.proxyGeom.dispose();
    }

    private createVisual(unit: UnitView): UnitVisual {
        const root = new THREE.Group();
        const bodyGroup = new THREE.Group();
        root.add(bodyGroup);

        const palette = unitPalette(unit);

        const baseRing = new THREE.Mesh(
            this.ringGeom,
            new THREE.MeshBasicMaterial({
                color: palette.accent,
                transparent: true,
                opacity: 0.85,
                side: THREE.DoubleSide,
            }),
        );
        baseRing.position.y = 0.015;
        root.add(baseRing);

        const bodyGeom =
            unit.role === "DEVICE"
                ? unit.definitionId.includes("plat")
                    ? this.platformGeom
                    : this.crateGeom
                : unit.side === "ENEMY"
                  ? this.enemyBodyGeom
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
            unit.role === "DEVICE" ? (unit.definitionId.includes("plat") ? 0.14 : 0.3) : 0.28;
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
        headMesh.visible = unit.role !== "DEVICE";
        bodyGroup.add(headMesh);

        const chevron = new THREE.Mesh(
            this.chevronGeom,
            new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
        );
        chevron.position.y = 0.06;
        chevron.visible = unit.role !== "DEVICE";
        // Push the cone slightly forward along local +X by nesting inside a pivot.
        const chevronPivot = new THREE.Group();
        chevron.position.x = 0.42;
        chevronPivot.add(chevron);
        root.add(chevronPivot);

        const skillAura = new THREE.Mesh(
            this.auraGeom,
            new THREE.MeshBasicMaterial({
                color: 0xfacc15,
                transparent: true,
                opacity: 0.78,
                side: THREE.DoubleSide,
            }),
        );
        skillAura.position.y = 0.02;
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

        const hitProxy = new THREE.Mesh(
            this.proxyGeom,
            new THREE.MeshBasicMaterial({ visible: false }),
        );
        hitProxy.position.y = 0.48;
        hitProxy.userData.unitKey = unit.key;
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
            role: unit.role,
            definitionId: unit.definitionId,
            phase: Math.random() * Math.PI * 2,
        };
    }

    private removeVisual(key: string, visual: UnitVisual): void {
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
