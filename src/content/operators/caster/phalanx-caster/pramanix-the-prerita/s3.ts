import type { State } from "../../../../../core/battle/index.js";
import { int } from "../../../../../core/battle/rng.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { includesMode } from "../../../../../core/battlefield/map/navigation.js";
import { HIGH_COST_THRESHOLD } from "../../../../../core/battlefield/navigation/map.js";
import { distance, effectiveMap } from "../../../../../core/battlefield/navigation/query.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    createAttract,
    hasImmunity,
    attractImmunity,
} from "../../../../../core/effects/abnormal/index.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { Direction, DIRECTIONS } from "../../../../../core/geometry/direction.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasRank } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { hasRoute } from "../../../../../core/unit/capability/route/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { hole } from "../../../../terrain/definition.js";
import { enemies } from "../attack.js";
import { sustained } from "./mode.js";
import type { Parameters, S3 } from "./parameters.js";
import type { Snowfall } from "./snow.js";

function candidates(battle: State, origin: TilePosition) {
    const map = battle.battlefield.map;

    return [
        origin,
        ...DIRECTIONS.map((direction) => Vec2.add(origin, Direction.vector(direction))),
    ].filter((tile) => {
        const ground = get(map, tile);

        return (
            ground?.state.elevation === "LOWLAND" &&
            ground.state.walkCost < HIGH_COST_THRESHOLD &&
            includesMode(ground.state.passability, "WALK") &&
            ground.definition.terrain.definition.id !== hole.id &&
            !map.markers.some((m) => m.type === "END" && Vec2.equal(m.position, tile))
        );
    });
}

export function createS3(parameters: Parameters, snow: Snowfall, skill: S3) {
    const id = "pramanix-the-prerita/mountains";
    const start = compose(
        setTiles(skill.range),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
        offense.setPenetrationContribution("ARTS", "fixed", {
            id,
            group: null,
            value: [modifier({ addition: skill.penetration })],
        }),
    );
    const end = compose(
        setTiles(parameters.range),
        offense.removeAttackContribution(id),
        actions.removeSpeedContribution(id),
        offense.removePenetrationContribution("ARTS", "fixed", id),
    );

    return sustained(parameters.trait, snow, skill, 10, 20, {
        trigger: "MANUAL",
        initialize: () => ({
            state: {},
            duration: { type: "TIME", durationTicks: skill.durationTicks },
        }),
        onStart(battle, host, self) {
            battle = update(battle, host, start);
            const source = host.get(battle)!;
            const tiles = candidates(battle, source.occupancy.tile);
            if (!tiles.length) {
                return battle;
            }

            const targets = enemies(battle, source)
                .filter(hasRank)
                .filter(hasRoute)
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const unit = target.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || hasImmunity(battle, target, attractImmunity)) {
                    continue;
                }

                const squared = (tile: TilePosition) => Vec2.distanceSquared(unit.position, tile);
                const nearest = Math.min(...tiles.map(squared));
                const tied = tiles.filter((tile) => squared(tile) === nearest);
                const roll =
                    tied.length === 1 ? { state: battle, value: 0 } : int(battle, tied.length);
                battle = roll.state;
                const tile = tied[roll.value]!;
                const from = World.toTile(unit.position);
                const mode = unit.locomotion.mode;
                const navigation = battle.battlefield.navigation;
                const cost = distance(navigation, mode, from, tile);
                if (
                    cost === null ||
                    cost - effectiveMap(navigation, mode).get(from)!.cost >= HIGH_COST_THRESHOLD
                ) {
                    continue;
                }

                battle = effects.install(battle, target, createAttract(tile), {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(skill.attractTicks),
                    resistable: true,
                    durable: false,
                    enabled: true,
                }).state;
            }

            return battle;
        },
        onEnd: (battle, host) => update(battle, host, end),
    });
}
