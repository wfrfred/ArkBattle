import { attackSpeed, berserk } from "../../../../../core/effects/berserk.js";
import { install, type Initial } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as units from "../../../../../core/unit/index.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { hasAction } from "../../../../../core/unit/capability/action/index.js";
import { hasVitality } from "../../../../../core/unit/capability/vitality/index.js";
import { belowHp } from "../effect.js";
import { coldBlood } from "./effect.js";
import type { Parameters } from "./parameters.js";

const initial = (host: units.Unit): Initial => ({
    source: units.ref(host),
    scopes: [],
    resistable: false,
    expiration: { type: "INFINITE" },
    enabled: true,
});

export function berserkHooks(parameters: Parameters["berserk"]): Hooks {
    const speed = berserk(attackSpeed, { ...parameters, sample: "HOST" });

    return Hooks.empty().set(units.entered, {
        id: "utage/berserk",
        priority: 0,
        invoke: (battle, self) => ({
            state: hasAction(self)
                ? install(battle, units.ref(self), speed, initial(self)).state
                : battle,
            value: undefined,
        }),
    });
}

export function coldBloodHooks(parameters: Parameters["coldBlood"]): Hooks {
    if (parameters === null) {
        return Hooks.empty();
    }

    const bonus = belowHp(parameters.threshold, coldBlood(parameters));

    return Hooks.empty().set(units.entered, {
        id: "utage/cold-blood",
        priority: 0,
        invoke: (battle, self) => ({
            state:
                hasVitality(self) && hasOffense(self)
                    ? install(battle, units.ref(self), bonus, initial(self)).state
                    : battle,
            value: undefined,
        }),
    });
}
