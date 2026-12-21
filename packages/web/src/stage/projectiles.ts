import type * as THREE from "three";
import type {
    BoardScene,
    ProjectileBoundary,
    UnitAnchor,
    UnitSide,
    WorldCoord,
} from "../scene/index.js";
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
    readonly boundaryTick: number;
    readonly position: WorldCoord;
    readonly origin: WorldCoord;
    readonly targetKey: string | undefined;
    readonly launchOffset: THREE.Vector3;
    readonly previousOffset: THREE.Vector3;
    readonly offset: THREE.Vector3;
    readonly heading: number;
}

function distance(a: WorldCoord, b: WorldCoord): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function settle(
    flight: Flight,
    { tick, position, target }: ProjectileBoundary,
    hitPoint: (unit: UnitAnchor) => THREE.Vector3,
): Flight {
    const changed = target && target.key !== flight.targetKey;
    const origin = changed ? flight.position : flight.origin;
    const launchOffset = changed ? flight.offset : flight.launchOffset;
    let offset = flight.offset;
    if (target) {
        const traveled = distance(origin, position);
        const total = traveled + distance(position, target.position);
        if (total > 0) {
            const hitOffset = hitPoint(target).clone().sub(worldToThree(target.position));
            offset = launchOffset.clone().lerp(hitOffset, traveled / total);
        }
    }
    const from = flight.position;
    const stationary = from[0] === position[0] && from[1] === position[1];
    const to = stationary && target ? target.position : position;
    const heading =
        from[0] === to[0] && from[1] === to[1]
            ? flight.heading
            : Math.atan2(to[1] - from[1], to[0] - from[0]);
    return {
        boundaryTick: tick,
        position,
        origin,
        targetKey: target?.key,
        launchOffset,
        previousOffset: flight.offset,
        offset,
        heading,
    };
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
        if (scene.revision !== this.revision || scene.tick < this.tick) {
            this.flights.clear();
        }
        this.tick = scene.tick;
        this.revision = scene.revision;
        if (scene.projectiles.length === 0) {
            this.flights.clear();
            return [];
        }

        const units = new Map(
            scene.units.filter((unit) => unit.present).map((unit) => [unit.key, unit]),
        );
        const supports = supportTileKeys(scene.units);
        const baseY = (unit: UnitAnchor) =>
            unitVisualBaseY(unit, surfaceHeightAt(unit.position)) + supportLift(unit, supports);
        const hitPoint = (target: UnitAnchor) => {
            const height = baseY(target);
            return mounts?.hitAnchor?.(target, height) ?? chestAt(target.position, height, camera);
        };
        const active = new Map<string, Flight>();
        const poses: ProjectilePose[] = [];
        const { alpha } = scene;
        for (const shot of scene.projectiles) {
            if (shot.area) {
                continue;
            }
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
                const source =
                    shot.launchSource ??
                    (shot.boundaries === undefined && shot.sourceKey !== undefined
                        ? units.get(shot.sourceKey)
                        : undefined);
                const origin = shot.launchPosition ?? source?.position ?? shot.previousPosition;
                const launchY = source
                    ? baseY({ ...source, position: origin })
                    : surfaceHeightAt(origin);
                const muzzle = source && mounts?.launchAnchor?.(source, shot, launchY);
                const offset = (muzzle ?? chestAt(origin, launchY, camera))
                    .clone()
                    .sub(worldToThree(muzzle ? source.position : origin));
                flight = {
                    boundaryTick: -1,
                    position: origin,
                    origin,
                    targetKey: undefined,
                    launchOffset: offset,
                    previousOffset: offset,
                    offset,
                    heading: 0,
                };
            }

            for (const boundary of shot.boundaries ?? []) {
                if (boundary.tick > flight.boundaryTick) {
                    flight = settle(flight, boundary, hitPoint);
                }
            }
            // A frame may be redrawn after its boundary samples have been consumed.
            let offset: THREE.Vector3;
            let heading = flight.heading;
            if (flight.boundaryTick === scene.tick) {
                offset = flight.previousOffset.clone().lerp(flight.offset, alpha);
            } else {
                // Snapshots and third-party scenes may have no right endpoint to interpolate.
                const sample = settle(
                    flight,
                    {
                        tick: flight.boundaryTick,
                        position: shot.position,
                        target: target ?? null,
                    },
                    hitPoint,
                );
                offset = sample.offset;
                heading = sample.heading;
                flight = alpha < 1 ? flight : sample;
            }
            active.set(shot.key, flight);
            poses.push({
                key: shot.key,
                kind: shot.kind,
                side: shot.side,
                position: worldToThree(shot.position).add(offset),
                heading,
            });
        }
        this.flights = active;
        return poses;
    }
}
