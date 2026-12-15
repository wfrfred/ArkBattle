import type { State } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { resolveMaxHp } from "../../../../../../core/unit/capability/vitality/index.js";
import type { DeviceHost } from "./support.js";

export function loseHealth(battle: State, host: Ref<DeviceHost>, ratio: number) {
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const amount = resolveMaxHp(unit.definition.vitality, unit.vitality) * ratio;
    const request = damage.createRequest({
        source: host,
        target: host,
        nature: "LOSS",
        attackHit: null,
        hitRecovery: false,
        applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power: amount } },
    });

    return damage.apply({
        state: battle,
        request,
        value: {
            basis: { type: "TRUE", power: amount },
            initial: { type: "NORMAL", amount },
        },
    }).state;
}
