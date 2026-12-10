import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
    type Request,
} from "../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { hasSkill } from "../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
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
    readonly additionalArtsScale: number | null;
}

function withAdditionalArts(scale: number) {
    return (battle: BattleState, request: Request, source: Operator) => {
        const host = ref(source);
        const active =
            hasSkill(source) && source.skill.activation?.lifecycle === "ACTIVE"
                ? ref(source.skill.activation)
                : null;
        const calculated = calculateDamage(battle, request, null);
        battle = calculated.state;
        const current = host.get(battle);
        if (
            current?.lifecycle === "ACTIVE" &&
            active?.get(battle)?.lifecycle === "ACTIVE" &&
            calculated.value !== undefined
        ) {
            battle = artsDamageWithoutSourceFormula(
                battle,
                host,
                request.target,
                resolveAttack(battle, current),
                scale,
                "ADDITION",
                request.attackHit,
            );
        }

        return applyDamage(request, { ...calculated, state: battle }, null).state;
    };
}

export function createStrike(
    damageType: "PHYSICAL" | "ARTS",
    multiplier: number,
    additionalArtsScale: number | null,
) {
    const settle =
        additionalArtsScale === null
            ? (battle: BattleState, request: Request) =>
                  applyDamage(request, calculateDamage(battle, request, null), null).state
            : withAdditionalArts(additionalArtsScale);

    return (
        battle: BattleState,
        host: Ref<Operator>,
        target: Ref<Unit & Vitality>,
        attackHit: AttackHit,
    ): BattleState => {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
            return battle;
        }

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

        return settle(battle, request, source);
    };
}

export function createMeleeAttack(parameters: MeleeAttackParameters) {
    const { id, timing, damageType, additionalArtsScale } = parameters;
    const strike = createStrike(damageType, 1, additionalArtsScale);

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
                value: melee(battle, source, resolveRange(source), 1),
            };
        },
        output(battle, host, self) {
            const target = self.state.round.targets[0];

            return strike(battle, host, target, roundHit(self.state.round));
        },
    });
}
