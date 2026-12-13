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
import { normalMeleeSlot } from "../../../common/attack.js";
import type { Mountain } from "./unit.js";
import type { Parameters } from "./parameters.js";
import { applyPunchEffects, createPunchSampler, type Round } from "./talent.js";

interface Form {
    readonly duration: (unit: Mountain) => number;
    readonly triggers: AttackTriggers;
    readonly count: (unit: Mountain) => number;
    readonly scale: number;
    readonly chanceOverride: number | null;
    readonly beforeHit?: (
        battle: State,
        host: Ref<Mountain>,
        target: Ref<Unit & Vitality>,
        segment: number,
    ) => State;
}

export function punch(
    parameters: Parameters,
    form: Form,
): Pick<PreparedAttackDefinition<object, Round, Mountain>, "prepare" | "onStart" | "output"> {
    const samplePunch = createPunchSampler(parameters, form.chanceOverride);

    return {
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const targets = melee(battle, unit, resolveRange(unit), form.count(unit));
            if (targets.length === 0) {
                return { state: battle, value: null };
            }

            const sample = samplePunch(battle, host);

            return {
                state: sample.state,
                value: {
                    targets,
                    hitType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: form.duration(unit),
                        triggers: form.triggers,
                        minScale: 0.1,
                        maxScale: null,
                    },
                    data: sample.value,
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, _action, segment) {
            const { round } = self.state;
            const multiplier = form.scale * (round.data.heavyPunch?.scale ?? 1);
            const active = (battle: State) =>
                host.get(battle)?.lifecycle === "ACTIVE" &&
                ref(self).get(battle)?.lifecycle === "ACTIVE";

            for (const target of round.targets) {
                if (!active(battle)) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = applyPunchEffects(battle, host, target, round.data);

                if (form.beforeHit && active(battle) && canReceiveHp(battle, target)) {
                    battle = form.beforeHit(battle, host, target, segment);
                }

                if (!active(battle)) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = deal(
                    battle,
                    createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "PHYSICAL",
                            attack: { power: resolveAttack(battle, host.get(battle)!), multiplier },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    };
}

export function normalPunch(parameters: Parameters) {
    return punch(parameters, {
        duration: () => 12,
        triggers: [{ type: "RELEASE", offsetTicks: 5 }],
        count: () => 1,
        scale: 1,
        chanceOverride: null,
    });
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, Round, Mountain>({
        ...normalMeleeSlot,
        ...normalPunch(parameters),
    });
}
