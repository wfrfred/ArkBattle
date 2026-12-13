import { settling, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { weighted } from "../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { ActivationRef, Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { create as createStartup } from "../../../../common/actions/startup.js";
import { melee } from "../../../../common/targeting.js";
import { createAttackSpeed } from "../../../../common/effects/steal.js";
import { hasMeleeTarget } from "../../../common/attack.js";
import { consecutive, normalTiming, reselectAndStrike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Viviana } from "./unit.js";

interface Round {
    readonly activation: ActivationRef;
    readonly enhanced: boolean;
}

const singleStrike: SingleScaledAttackTiming = {
    ...normalTiming,
    triggers: [{ type: "RELEASE", offsetTicks: 9 }],
};
const doubleStrike = consecutive(singleStrike, 2);

function targetCount(self: Viviana) {
    return Math.max(1, blocker.resolveCapacity(self.definition.blocker, self.blocker));
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normalAttackId: string,
) {
    const { id } = skill;
    const startup = createStartup("viviana/candle-start", 5);
    const steal = createAttackSpeed("viviana/steal-speed", skill.steal, skill.limit);
    const hookId = "viviana/steal";

    function stealOnHit(execution: actions.ExecutionRef, activation: ActivationRef): ReceivingHook {
        return {
            id: hookId,
            priority: 0,
            accepts: (_battle, _context, pending) => pending.type !== "CANCELLED",
            invoke(battle, context, pending) {
                if (
                    context.type === "DAMAGE" &&
                    context.request.nature !== "LOSS" &&
                    execution.get(battle)?.lifecycle === "ACTIVE" &&
                    activation.get(battle)?.lifecycle === "ACTIVE" &&
                    vitality.canReceiveHp(battle, context.request.target)
                ) {
                    battle = steal.apply(battle, activation.host, context.request.target, [
                        activation,
                    ]);
                }

                return { state: battle, value: pending };
            },
        };
    }

    const attack = createPrepared<object, Round, Viviana>({
        id: "viviana/candle",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const self = host.get(battle)!;
            const active = self.skill.activation;
            const targets = melee(battle, self, resolveRange(self), targetCount(self));
            if (targets.length === 0 || active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const roll = weighted(battle, [
                [false, skill.singleWeight],
                [true, skill.doubleWeight],
            ]);

            return {
                state: roll.state,
                value: {
                    targets,
                    hitType: "ARTS",
                    timing: roll.value ? doubleStrike : singleStrike,
                    data: { enhanced: roll.value, activation: ref(active) },
                },
            };
        },
        onStart(battle, host, self) {
            battle = faceTarget(battle, host, self);
            const { activation, enhanced } = self.state.round.data;
            const execution = ref(self);
            if (
                !enhanced ||
                execution.get(battle)?.lifecycle !== "ACTIVE" ||
                activation.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            return update(battle, host, setHook(settling, stealOnHit(execution, activation)));
        },
        onRelease(battle, host, self, action) {
            const source = host.get(battle)!;
            if (self.state.round.data.enhanced || hasMeleeTarget(battle, source)) {
                return battle;
            }

            return actions.cancel(actions.clearCooldown(battle, action), ref(self), "NO_TARGET");
        },
        output: (battle, host, self) =>
            reselectAndStrike(
                battle,
                host,
                self,
                targetCount(host.get(battle)!),
                self.state.round.data.enhanced ? skill.scale : 1,
            ),
        onEnd: (battle, host, self) =>
            self.state.round.data.enhanced
                ? update(battle, host, removeHook(settling, hookId))
                : battle,
    });
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.block }],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        blocker.removeCapacityContribution(id),
    );
    const definition = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: startup.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, bonus);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, attack)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normalAttackId),
        },
    } satisfies Definition<object, object, Viviana>;

    return { attack, startup, skill: definition };
}
