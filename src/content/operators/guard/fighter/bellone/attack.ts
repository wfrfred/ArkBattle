import type { State } from "../../../../../core/battle/index.js";
import { deal, createRequest } from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type AttackTriggers,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Bellone } from "./unit.js";
import type { Parameters } from "./parameters.js";
import { createTactics } from "./talent.js";

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" },
    applyWay: "MELEE",
    initialize: (state: State) => ({ state, value: {} }),
} as const;

export interface Hit {
    readonly scale: number;
}

interface Strike {
    readonly beforeHit?: (
        battle: State,
        source: Ref<Bellone>,
        target: Ref<Unit & Vitality>,
    ) => State;
    readonly sample: (battle: State) => { state: State; value: number };
    readonly triggers?: AttackTriggers;
}

export function strike(
    talent: Parameters["tactics"],
    form: Strike,
): Pick<PreparedAttackDefinition<object, Hit, Bellone>, "prepare" | "onStart" | "output"> {
    const apply = createTactics(talent);

    return {
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const targets = melee(battle, unit, resolveRange(unit), 1);
            if (targets.length === 0) {
                return { state: battle, value: null };
            }

            const sample = form.sample(battle);

            return {
                state: sample.state,
                value: {
                    targets,
                    hitType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 24,
                        triggers: form.triggers ?? [{ type: "RELEASE", offsetTicks: 10 }],
                        minScale: 0.1,
                        maxScale: null,
                    },
                    data: { scale: sample.value },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            if (form.beforeHit) {
                battle = form.beforeHit(battle, host, target);

                if (
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    !canReceiveHp(battle, target)
                ) {
                    return battle;
                }
            }

            battle = apply(battle, host, target);
            const unit = host.get(battle);
            if (
                unit?.lifecycle !== "ACTIVE" ||
                ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                !canReceiveHp(battle, target)
            ) {
                return battle;
            }

            return deal(
                battle,
                createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, unit),
                            multiplier: round.data.scale,
                        },
                    },
                }),
            ).state;
        },
    };
}

export function normalStrike(talent: Parameters["tactics"]) {
    return strike(talent, { sample: (state) => ({ state, value: 1 }) });
}

export function createNormal(talent: Parameters["tactics"]) {
    return createPrepared({ ...slot, ...normalStrike(talent) });
}
