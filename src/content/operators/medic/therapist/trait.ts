import { sourceOutput } from "../../../../core/battle/resource/hp/healing/index.js";
import { inRange } from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { resistance } from "../../../../core/effects/abnormal/index.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import {
    hasTargetable,
    setTauntContribution,
} from "../../../../core/unit/capability/targetable/capability.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import { parseRange } from "../../../../data/range.js";
import type { Tables } from "../../../../data/tables.js";

export function resolveTrait(board: Blackboard, tables: Tables) {
    return {
        near: parseRange(tables.ranges, "2-3"),
        farScale: value(board, "heal_scale"),
        moduleX: board.some((entry) => entry.key === "taunt_level")
            ? {
                  taunt: value(board, "taunt_level"),
                  ratio: -value(board, "one_minus_status_resistance"),
              }
            : null,
    };
}

export function falloff(near: readonly TilePosition[], farScale: number) {
    return Hooks.empty().set(sourceOutput, {
        id: "therapist/distant-healing",
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = request.source?.get(battle);
            const target = request.target.get(battle);
            if (!source || !hasOccupancy(source) || !target) {
                return { state: battle, value: amount };
            }

            const range = fromTiles(near, source.occupancy.direction);

            return {
                state: battle,
                value: inRange(source.position, range)(target) ? amount : amount * farScale,
            };
        },
    });
}

export function moduleX({ taunt, ratio }: NonNullable<ReturnType<typeof resolveTrait>["moduleX"]>) {
    const provider = resistance(ratio);
    const id = "therapist/wah-x";

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (!hasTargetable(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            battle = update(
                battle,
                host,
                setTauntContribution({ id, group: null, value: [modifier({ addition: taunt })] }),
            );

            return {
                state: effects.install(battle, host, provider, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: true,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
