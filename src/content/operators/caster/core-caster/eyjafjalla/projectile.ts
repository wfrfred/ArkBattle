import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { attackProjectile } from "../../attack.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

export function release(id: string, speed: number) {
    const launch = attackProjectile(id, speed);

    return (
        battle: BattleState,
        host: Ref<Eyjafjalla>,
        target: Ref<Unit & Vitality>,
        parameters: Parameters,
    ) => {
        const unit = host.get(battle);

        return unit === undefined
            ? battle
            : launch(battle, unit, target, 1, null, parameters.penetration);
    };
}
