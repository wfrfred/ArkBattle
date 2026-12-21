import type { State } from "../../../../core/battle/index.js";
import * as hp from "../../../../core/battle/resource/hp/healing/index.js";
import * as ep from "../../../../core/battle/resource/ep/healing/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { ExecutionRef } from "../../../../core/unit/capability/action/index.js";
import { hasElemental } from "../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { reportHealingImpact } from "../../../common/actions/event.js";
import type { Operator } from "../../common/unit.js";

export interface Snapshot {
    readonly attack: number;
    readonly scale: number;
    readonly ratio: number;
}

export function healDirectly(
    battle: State,
    source: Ref<Operator>,
    execution: ExecutionRef,
    target: Ref<Unit & Vitality>,
    data: Snapshot,
    apply: typeof receive,
) {
    if (canReceiveHp(battle, target)) {
        battle = reportHealingImpact(battle, execution, target);
    }

    return apply(battle, source, target, data);
}

export function receive(
    battle: State,
    source: Ref<Operator>,
    target: Ref<Unit & Vitality>,
    data: Snapshot,
) {
    const caster = source.get(battle);
    const restore = {
        source: caster === undefined ? null : source,
        target,
        parameters: {
            power: caster === undefined ? data.attack : resolveAttack(battle, caster),
            multiplier: data.scale,
        },
    };
    battle = hp.heal(battle, restore).state;

    const current = target.get(battle);
    if (current?.lifecycle !== "ACTIVE" || !hasElemental(current)) {
        return battle;
    }

    const liveSource = source.get(battle);
    const attack = liveSource === undefined ? data.attack : resolveAttack(battle, liveSource);
    const request = {
        source: liveSource === undefined ? null : source,
        target: ref(current),
        parameters: { power: attack * data.ratio * data.scale },
    };

    return ep.heal(battle, request).state;
}
