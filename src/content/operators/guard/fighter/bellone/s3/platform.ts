import type { State } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import type { Occupancy, Pair } from "../../../../../../core/unit/capability/occupancy/index.js";

const keep: effects.Definition<object, Unit> = {
    id: "bellone/keep-platform",
    group: null,
    initialize: () => ({}),
};

export function excludesDeparture(battle: State, pair: Pair) {
    return effects
        .forHost(battle, ref(pair.support))
        .some(
            (item) =>
                item.definition === keep &&
                item.source === ref(pair.occupant) &&
                item.lifecycle === "ACTIVE",
        );
}

export function keepPlatform(
    battle: State,
    leaving: Ref<Unit & Occupancy>,
    operation: (battle: State) => State,
) {
    const pair = leaving.get(battle)?.occupancy.pair;
    if (!pair) {
        return operation(battle);
    }

    const marker = effects.install(battle, ref(pair.support), keep, {
        source: leaving,
        scopes: [],
        expiration: { type: "INFINITE" },
        resistable: false,
        enabled: true,
        durable: true,
    });
    const result = operation(marker.state);

    return marker.value ? effects.remove(result, marker.value) : result;
}
