import type * as THREE from "three";
import type { BoardScene, UnitSide, UnitView, WorldCoord } from "../scene/index.js";
import { chestAt, supportLift, supportTileKeys, unitVisualBaseY } from "./space.js";

export interface ProjectilePose {
    readonly key: string;
    readonly kind: string;
    readonly side: UnitSide;
    readonly position: THREE.Vector3;
    readonly heading: number;
}

interface Flight {
    readonly origin: WorldCoord;
    readonly launchY: number;
    height: number;
    heading: number;
}

function distance(a: WorldCoord, b: WorldCoord): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export class ProjectileLayout {
    private flights = new Map<string, Flight>();
    private revision = 0;
    private tick = 0;

    place(
        scene: BoardScene,
        surfaceHeightAt: (world: WorldCoord) => number,
        camera: THREE.Camera,
    ): ProjectilePose[] {
        const revision = scene.revision ?? 0;
        if (revision !== this.revision || scene.tick < this.tick) {
            this.flights.clear();
        }
        this.tick = scene.tick;
        this.revision = revision;
        if (scene.projectiles.length === 0) {
            this.flights.clear();
            return [];
        }

        const units = new Map(
            scene.units.filter((unit) => unit.present).map((unit) => [unit.key, unit]),
        );
        const supports = supportTileKeys(scene.units);
        const baseY = (unit: UnitView) =>
            unitVisualBaseY(unit, surfaceHeightAt(unit.position)) + supportLift(unit, supports);
        const active = new Map<string, Flight>();
        const poses = scene.projectiles.map((shot) => {
            const target = shot.targetKey === undefined ? undefined : units.get(shot.targetKey);
            let flight = this.flights.get(shot.key);
            if (!flight) {
                const source = shot.sourceKey === undefined ? undefined : units.get(shot.sourceKey);
                const origin = source?.position ?? shot.previousPosition;
                const launchY = source ? baseY(source) : surfaceHeightAt(origin);
                flight = { origin, launchY, height: launchY, heading: 0 };
            }
            active.set(shot.key, flight);

            if (target) {
                const traveled = distance(flight.origin, shot.position);
                const total = traveled + distance(shot.position, target.position);
                if (total > 0) {
                    flight.height =
                        flight.launchY + (baseY(target) - flight.launchY) * (traveled / total);
                }
            }
            const [from, to] =
                target && distance(shot.previousPosition, shot.position) === 0
                    ? [shot.position, target.position]
                    : [shot.previousPosition, shot.position];
            if (from[0] !== to[0] || from[1] !== to[1]) {
                flight.heading = Math.atan2(to[1] - from[1], to[0] - from[0]);
            }
            return {
                key: shot.key,
                kind: shot.kind,
                side: shot.side,
                position: chestAt(shot.position, flight.height, camera),
                heading: flight.heading,
            };
        });
        this.flights = active;
        return poses;
    }
}
