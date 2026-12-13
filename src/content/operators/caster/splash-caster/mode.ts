import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import { setTiles, type Range } from "../../../../core/unit/capability/range/index.js";
import {
    ref,
    type Definition,
    type SpDefinition,
} from "../../../../core/unit/capability/skill/index.js";
import { compose, update, type Change, type Unit } from "../../../../core/unit/index.js";
import { resetAttack } from "../../../common/actions/attack.js";

interface Mode {
    readonly id: string;
    readonly cost: number;
    readonly sp: SpDefinition;
    readonly durationTicks: number;
    readonly range: readonly TilePosition[];
}

export function attackMode<H extends Unit & ActionCapability & Range>(
    { id, cost, sp, durationTicks, range }: Mode,
    normal: string,
    attack: string,
    start: Change<H>,
    end: Change<H>,
): Definition<object, object, H> {
    const begin = compose(setTiles(range), start);

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            cost,
            requirement: cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, begin);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, attack)
                    : battle;
            },
            onEnd(battle, host) {
                const restore = setTiles(host.get(battle)!.definition.range.tiles);

                return resetAttack(update(battle, host, compose(end, restore)), host, normal);
            },
        },
    };
}
