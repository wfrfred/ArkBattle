import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { deal as injure } from "../../common/elemental-damage.js";
import type { Parameters } from "./parameters.js";

export type Target = Unit & Vitality;

export function strike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    target: Ref<Target>,
    attackHit: damage.AttackHit,
    applyWay: "MELEE" | "RANGED",
    { multiplier, epRatio }: Parameters["normal"],
    scale: number,
) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
        return battle;
    }

    const request = damage.createRequest({
        source: host,
        target,
        applyWay,
        attackHit,
        parameters: { type: "ARTS", attack: { power: resolveAttack(battle, source), multiplier } },
    });
    const output = damage.output(damage.formula(battle, request, host));
    const { value } = output;
    if (!value) {
        return output.state;
    }

    // PowerAtk 修改输出量，Charge 和跳衰减则参与攻击力公式。
    battle = damage.apply({
        ...output,
        value: {
            ...value,
            initial: { ...value.initial, amount: value.initial.amount * scale },
        },
    }).state;
    const current = host.get(battle);

    return current?.lifecycle === "ACTIVE"
        ? injure(battle, host, target, "NEURAL", resolveAttack(battle, current) * epRatio)
        : battle;
}
