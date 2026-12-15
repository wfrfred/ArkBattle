import * as effects from "../../effect/index.js";
import { ref } from "../../effect/effect.js";
import { stun } from "../abnormal/stun.js";
import { applyParalysis, paralysisImmunity } from "../abnormal/paralysis.js";
import { hasImmunity } from "../abnormal/rules.js";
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

export type StunDefinition = burst.Definition;

export function createStun(parameters: StunParameters): StunDefinition {
    return burst.create<burst.State>({
        id: "elemental/neural-stun/burst",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NEURAL }),
        onInstall(battle, self) {
            const reference = ref(self);
            battle = effects.install(battle, self.ref.host, stun, {
                source: null,
                scopes: [],
                expiration: effects.duration(parameters.stunDurationTicks),
                resistable: true,
                durable: false,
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

export type ParalysisDefinition = burst.Definition;

export function createParalysis(parameters: ParalysisParameters): ParalysisDefinition {
    return burst.create<burst.State>({
        id: "elemental/neural-paralysis/burst",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NEURAL }),
        onInstall(battle, self) {
            const reference = ref(self);
            const host = self.ref.host;
            if (!hasImmunity(battle, host, paralysisImmunity)) {
                battle = applyParalysis(battle, host, parameters.paralysisStacks);
            }

            const current = burst.availableHost(battle, reference);

            if (current !== undefined) {
                battle = hurt(battle, current, "ELEMENTAL", parameters.damage, "NORMAL", false);
            }

            return battle;
        },
    });
}
