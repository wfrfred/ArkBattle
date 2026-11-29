import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { attackBolt } from "../../attack.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

function release(id: string, speed: number) {
    const launch = attackBolt(id, speed);

    return (
        battle: BattleState,
        host: Ref<Eyjafjalla>,
        target: Ref<Unit>,
        parameters: Parameters,
    ) => {
        const unit = host.get(battle);

        return unit === undefined
            ? battle
            : launch(battle, unit, target, 1, null, parameters.penetration);
    };
}

export const releaseNormal = release("projectile_amgoat", 10);

export const releaseVolcano = release("projectile_amgoat_s3", 6);
