import type { State } from "../../../../core/battle/index.js";
import * as hp from "../../../../core/battle/resource/hp/healing/index.js";
import * as ep from "../../../../core/battle/resource/ep/healing/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { hasElemental } from "../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import type { Operator } from "../../common/unit.js";

export interface Snapshot {
    readonly attack: number;
    readonly scale: number;
    readonly ratio: number;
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
    battle = hp.applyHealing(restore, hp.calculateHealing(battle, restore, null), null).state;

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

    return ep.applyHealing(request, ep.calculateHealing(battle, request, null), null).state;
}
