import * as units from "../../unit/query.js";
import * as effects from "../../effect/index.js";
import { ref } from "../../effect/effect.js";
import { stun } from "../abnormal/stun.js";
import { createParalysisEffect, applyParalysis } from "../abnormal/paralysis.js";
import { hasAction } from "../../unit/capability/action/capability.js";
import { Type } from "../../unit/capability/elemental/capability.js";
import { hurt } from "./damage.js";
import * as burst from "../../unit/capability/elemental/burst.js";

export interface StunParameters {
    readonly durationTicks: number;
    readonly stunDurationTicks: number;
    readonly damage: number;
}

export interface ParalysisParameters {
    readonly durationTicks: number;
    readonly damage: number;
    readonly paralysisStacks: number;
}

export function createStun(parameters: StunParameters): burst.Definition {
    return burst.create<burst.State>({
        id: "elemental/neural-stun/burst",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NEURAL }),
        onInstall(battle, self) {
            const reference = ref(self);
            battle = effects.install(battle, self.ref.host, stun, {
                source: null,
                scopes: [],
                expiration: {
                    type: "DURATION",
                    duration: parameters.stunDurationTicks,
                    remaining: parameters.stunDurationTicks,
                    rate: [],
                },
                resistable: true,
                enabled: true,
            }).state;
            const current = burst.availableHost(battle, reference);

            if (current !== undefined) {
                battle = hurt(battle, current, "TRUE", parameters.damage, "NONE", false);
            }

            return battle;
        },
    });
}

export function createParalysis(parameters: ParalysisParameters): burst.Definition {
    const paralysis = createParalysisEffect(parameters.paralysisStacks);

    return burst.create<burst.State>({
        id: "elemental/neural-paralysis/burst",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NEURAL }),
        onInstall(battle, self) {
            const reference = ref(self);
            const host = self.ref.host.get(battle)!;
            if (hasAction(host)) {
                battle = applyParalysis(battle, units.ref(host), paralysis);
            }

            const current = burst.availableHost(battle, reference);

            if (current !== undefined) {
                battle = hurt(battle, current, "ELEMENTAL", parameters.damage, "NORMAL", false);
            }

            return battle;
        },
    });
}
