import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { hasSkill } from "../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import {
    create as createAttack,
    faceTarget,
    roundHit,
    type AttackTiming,
} from "../../../common/actions/attack.js";
import { melee } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";
import { artsDamageWithoutSourceFormula } from "./trait.js";

export interface MeleeAttackParameters {
    readonly id: string;
    readonly timing: AttackTiming;
    readonly damageType: "PHYSICAL" | "ARTS";
    readonly additionalArtsScale?: number;
}

export function strike(
    battle: BattleState,
    host: Ref<Operator>,
    target: Ref<Unit & Vitality>,
    damageType: "PHYSICAL" | "ARTS",
    multiplier: number,
    attackHit: AttackHit,
    additionalArtsScale?: number,
): BattleState {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
        return battle;
    }

    const active =
        hasSkill(source) && source.skill.activation?.lifecycle === "ACTIVE"
            ? ref(source.skill.activation)
            : null;
    const request = createRequest({
        attackHit,
        source: host,
        target,
        applyWay: "MELEE",
        parameters: {
            type: damageType,
            attack: { power: resolveAttack(battle, source), multiplier },
        },
    });
    const calculated = calculateDamage(battle, request, null);
    battle = calculated.state;
    const current = host.get(battle);
    if (
        additionalArtsScale !== undefined &&
        current?.lifecycle === "ACTIVE" &&
        active?.get(battle)?.lifecycle === "ACTIVE" &&
        calculated.value !== undefined
    ) {
        battle = artsDamageWithoutSourceFormula(
            battle,
            host,
            target,
            resolveAttack(battle, current),
            additionalArtsScale,
            "ADDITION",
            attackHit,
        );
    }

    return applyDamage(request, { ...calculated, state: battle }, null).state;
}

export function createMeleeAttack(parameters: MeleeAttackParameters) {
    const { id, timing, damageType, additionalArtsScale } = parameters;

    return createAttack<Operator>({
        id,
        hitType: damageType,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: melee(battle, source, source.range.tiles, 1),
            };
        },
        output(battle, host, self) {
            const target = self.state.round.targets[0];

            return strike(
                battle,
                host,
                target,
                damageType,
                1,
                roundHit(self.state.round),
                additionalArtsScale,
            );
        },
    });
}
