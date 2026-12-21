import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort, topK } from "../../../../core/common/collection/order.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { cancel, hasAction, resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { create, faceTarget, type AttackTiming } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { isPassionate } from "../reverberation/ensemble.js";
import { enemyId } from "../reverberation/parameters.js";
import { stringId, type Parameters } from "./parameters.js";
import { volley } from "./projectile.js";
import type { SimulatedPipe } from "./unit.js";

export function echoes(battle: BattleState, source: SimulatedPipe) {
    const passion = source.definition.id === stringId;

    return all(battle)
        .filter(side(source.side.value))
        .filter(living)
        .filter(isPresent)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            (target) =>
                target.definition.id === enemyId &&
                hasAction(target) &&
                isPassionate(target) === passion,
        )
        .filter(allowsRestrictions(battle, source));
}

const scaled = { type: "SCALED", beginTicks: 0, minScale: 0.1, maxScale: 1 } as const;

function scaledAttack(durationTicks: number, offsetTicks: number): AttackTiming {
    return { ...scaled, durationTicks, triggers: [{ type: "RELEASE", offsetTicks }] };
}

export function attacks({ id, cost, cooldownTicks, epRatio }: Parameters) {
    const string = id === stringId;
    const attack = create<SimulatedPipe>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: string ? scaledAttack(55, 15) : scaledAttack(100, 25),
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;
            const preferred = topK(echoes(battle, source), 1, hatred(battle));
            if (preferred.length > 0) {
                return { state: battle, value: preferred.map(ref) };
            }

            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]));

            return { state: battle, value: topK(targets, 1, hatred(battle)).map(ref) };
        },
        output: volley(string, null),
    });
    const skill = create<SimulatedPipe>({
        id: "1",
        normalAttack: false,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        timing: string
            ? scaledAttack(100, 61)
            : {
                  type: "FIXED",
                  durationTicks: 125,
                  triggers: [{ type: "RELEASE", offsetTicks: 46 }],
              },
        select(battle, host) {
            const source = host.get(battle)!;
            const targets = sort(echoes(battle, source), hatred(battle)).map(ref);
            if (!targets.length || (source.skill.sp?.value ?? 0) < cost) {
                return { state: battle, value: [] };
            }

            return { state: battle, value: targets };
        },
        onStart(battle, host, self) {
            const paid = skills.pay(battle, host, cost);
            if (paid.value.type === "REJECTED") {
                return cancel(paid.state, ref(self), paid.value.reason);
            }

            const current = ref(self).get(paid.state);

            return current?.lifecycle === "ACTIVE"
                ? faceTarget(paid.state, host, current)
                : paid.state;
        },
        output: volley(string, epRatio),
        onEnd(battle, host, _self, ability) {
            battle = resetCooldown(battle, ability);
            const owner = host.get(battle);

            return owner?.lifecycle === "ACTIVE"
                ? resetCooldown(battle, ref(owner.action.actions.get(attack)!))
                : battle;
        },
    });

    return { attack, skill: silenceableAction(skill, "BLOCK_START") };
}
