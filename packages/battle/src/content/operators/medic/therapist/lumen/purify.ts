import type { State } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { resistablePurification } from "../../../../../core/effects/abnormal/index.js";
import type { Unit } from "../../../../../core/unit/index.js";

export function purify(battle: State, source: Ref<Unit>, target: Ref<Unit>) {
    return effects.install(battle, target, resistablePurification, {
        source,
        scopes: [],
        expiration: effects.duration(0),
        enabled: true,
        durable: false,
        resistable: false,
    }).state;
}
