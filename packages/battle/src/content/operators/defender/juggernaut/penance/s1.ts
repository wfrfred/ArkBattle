import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { meleeOutput } from "../../../../common/actions/melee.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { melee } from "../../../../common/targeting.js";
import { hasMeleeTarget, normalMeleeSlot, strikeTargets } from "../../../common/attack.js";
import { normalTiming, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Penance } from "./unit.js";

interface Charge {
    readonly charged: boolean;
}

const chargedTiming = timing(35, 9);
const id = "penance/charged-strike";

export function isCharged(activation: skills.Activation | null) {
    const state = activation?.state;

    return state !== undefined && "charged" in state && state.charged === true;
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const amplify = setHook(damage.sourceFormula, {
        id,
        priority: 0,
        invoke: (battle, _context, parameters) => ({
            state: battle,
            value: {
                ...parameters,
                attack: {
                    ...parameters.attack,
                    multiplier: parameters.attack.multiplier * skill.chargedScale,
                },
            },
        }),
    });

    const prepare: replacement.ReplacementBehavior<object, Charge, Penance>["prepare"] = (
        battle,
        host,
    ) => {
        const source = host.get(battle)!;
        const charged = isCharged(source.skill.activation);

        return {
            state: battle,
            value: {
                timing: charged ? chargedTiming : normalTiming,
                ...(charged && { variant: "CHARGED" }),
                hitType: "PHYSICAL",
                targets: melee(battle, source, resolveRange(source), 1),
                data: { charged },
            },
        };
    };

    const base = replacement.create<object, Charge, Penance>({
        ...normalMeleeSlot,
        skill,
        normal: { prepare, onStart: faceTarget, output: meleeOutput("PHYSICAL") },
        enhanced: {
            hasTarget: hasMeleeTarget,
            prepare,
            onStart: faceTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, self) {
                const { round } = self.state;
                const target = round.targets[0];
                if (!canReceiveHp(battle, target)) {
                    return battle;
                }
                if (round.data.charged) {
                    battle = effects.install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: true,
                        durable: false,
                        expiration: effects.duration(skill.stunTicks),
                    }).state;
                }

                const source = host.get(battle);
                if (
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    source?.lifecycle !== "ACTIVE" ||
                    !canReceiveHp(battle, target)
                ) {
                    return battle;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    applyWay: "NONE",
                    attackHit: roundHit(round),
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: skill.artsScale,
                        },
                    },
                });
                battle = damage.deal(battle, request).state;

                return strikeTargets(battle, host, self, 1);
            },
        },
    });
    const definition: skills.Definition<object, Charge, Penance> = {
        ...base.skill,
        activation: {
            ...base.skill.activation!,
            initialize: () => ({ state: { charged: false }, duration: { type: "INFINITE" } }),
            onStart(battle, host, self, current) {
                const remaining = current.get(battle)!.sp!.value;
                if (remaining >= skill.cost) {
                    battle = skills.setActivationState(battle, ref(self), { charged: true });
                    battle = update(battle, host, amplify);
                }

                return skills.modify(battle, host, -remaining, true).state;
            },
            onEnd: (battle, host, self) =>
                self.state.charged
                    ? update(battle, host, removeHook(damage.sourceFormula, id))
                    : battle,
        },
    };

    return { action: base.action, skill: definition };
}
