import type * as THREE from "three";
import type { BoardScene, UnitSide, UnitView, WorldCoord } from "../scene/index.js";
import { chestAt, supportLift, supportTileKeys, unitVisualBaseY, worldToThree } from "./space.js";
import type { UnitMounts } from "./unit-renderer.js";

export interface ProjectilePose {
    readonly key: string;
    readonly kind: string;
    readonly side: UnitSide;
    readonly position: THREE.Vector3;
    readonly heading: number;
    readonly linkOrigin?: THREE.Vector3;
}

interface Flight {
    readonly origin: WorldCoord;
    readonly targetKey: string | undefined;
    readonly launchOffset: THREE.Vector3;
    readonly offset: THREE.Vector3;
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
        mounts?: UnitMounts,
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
        const hitPoint = (target: UnitView) => {
            const height = baseY(target);

            return mounts?.hitAnchor?.(target, height) ?? chestAt(target.position, height, camera);
        };
        const active = new Map<string, Flight>();
        const poses: ProjectilePose[] = [];
        for (const shot of scene.projectiles) {
            const target = shot.targetKey === undefined ? undefined : units.get(shot.targetKey);
            if (shot.linked) {
                if (target) {
                    const origin = chestAt(shot.position, surfaceHeightAt(shot.position), camera);
                    const end = hitPoint(target);
                    poses.push({
                        key: shot.key,
                        kind: shot.kind,
                        side: shot.side,
                        position: end,
                        linkOrigin: origin,
                        heading: Math.atan2(origin.z - end.z, end.x - origin.x),
                    });
                }
                continue;
            }
            let flight = this.flights.get(shot.key);
            if (!flight) {
                const source = shot.sourceKey === undefined ? undefined : units.get(shot.sourceKey);
                const origin = shot.launchPosition ?? source?.position ?? shot.previousPosition;
                const launchY = source
                    ? baseY({ ...source, position: origin })
                    : surfaceHeightAt(origin);
                const muzzle = source && mounts?.launchAnchor?.(source, shot, launchY);
                const launchOffset = (muzzle ?? chestAt(origin, launchY, camera))
                    .clone()
                    .sub(worldToThree(muzzle ? source.position : origin));
                flight = {
                    origin,
                    targetKey: shot.targetKey,
                    launchOffset,
                    offset: launchOffset.clone(),
                    heading: 0,
                };
            } else if (target && target.key !== flight.targetKey) {
                flight = {
                    ...flight,
                    origin: shot.previousPosition,
                    targetKey: target.key,
                    launchOffset: flight.offset.clone(),
                };
            }
            active.set(shot.key, flight);

            if (target) {
                const traveled = distance(flight.origin, shot.position);
                const total = traveled + distance(shot.position, target.position);
                if (total > 0) {
                    const hit = hitPoint(target);
                    const hitOffset = hit.clone().sub(worldToThree(target.position));
                    // Blend only the visual offsets so turns and stalls keep the simulated path.
                    flight.offset.lerpVectors(flight.launchOffset, hitOffset, traveled / total);
                }
            }
            const [from, to] =
                target && distance(shot.previousPosition, shot.position) === 0
                    ? [shot.position, target.position]
                    : [shot.previousPosition, shot.position];
            if (from[0] !== to[0] || from[1] !== to[1]) {
                flight.heading = Math.atan2(to[1] - from[1], to[0] - from[0]);
            }
            poses.push({
                key: shot.key,
                kind: shot.kind,
                side: shot.side,
                position: worldToThree(shot.position).add(flight.offset),
                heading: flight.heading,
            });
        }
        this.flights = active;
        return poses;
    }
}
