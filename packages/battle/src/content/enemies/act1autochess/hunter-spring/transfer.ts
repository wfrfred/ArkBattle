import type { State as BattleState } from "../../../../core/battle/index.js";
import * as ep from "../../../../core/battle/resource/ep/index.js";
import * as hp from "../../../../core/battle/resource/hp/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Hooks } from "../../../../core/hook.js";
import { hasSide, side } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import { enemyIds as hunterIds } from "../simulated-hunter/parameters.js";

const hunters = new Set<string>(hunterIds);

export function transfer(battle: BattleState, spring: Ref<Unit>, amount: number) {
    const source = spring.get(battle);
    if (!source || !hasSide(source) || amount === 0) {
        return battle;
    }

    const marked = all(battle)
        .filter((unit) => hunters.has(unit.definition.id))
        .filter(living)
        .filter(isPresent)
        .filter(side(source.side.value))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(allowsRestrictions(battle, source));
    const [hunter] = topK(marked, 1, hatred(battle));
    if (!hunter) {
        return battle;
    }

    const request = hp.damage.createRequest({
        source: null,
        target: ref(hunter),
        attackHit: null,
        applyWay: "NONE",
        nature: "LOSS",
        hitRecovery: false,
        parameters: { type: "TRUE", attack: { power: amount } },
    });

    return hp.damage.apply({
        state: battle,
        request,
        value: { basis: { type: "TRUE", power: amount }, initial: { type: "NORMAL", amount } },
    }).state;
}

const applied = {
    id: "hunter-spring/transfer",
    priority: 0,
    invoke(
        battle: BattleState,
        {
            request,
            received,
        }:
            | hp.damage.AppliedContext
            | hp.healing.AppliedContext
            | ep.damage.AppliedContext
            | ep.healing.AppliedContext,
    ) {
        return { state: transfer(battle, request.target, received.amount), value: undefined };
    },
};

export const transferApplied = Hooks.empty()
    .set(hp.damage.targetApplied, applied)
    .set(hp.healing.targetApplied, applied)
    .set(ep.damage.targetApplied, applied)
    .set(ep.healing.targetApplied, applied);
