import type { State } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { hasElemental, isRecovering } from "../../../../../core/unit/capability/elemental/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import { hatred } from "../../../../common/targeting.js";
import { enemies } from "../attack.js";
import type { Tragodia } from "./unit.js";

export function timing(offsetTicks: number) {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 48,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    } as const;
}

export function recovering(unit: Unit) {
    return hasElemental(unit) && isRecovering(unit);
}

export function preferred(battle: State, source: Tragodia) {
    const compare = hatred(battle);

    return topK(
        enemies(battle, source),
        1,
        (a, b) => Number(recovering(a)) - Number(recovering(b)) || compare(a, b),
    ).map(ref);
}
