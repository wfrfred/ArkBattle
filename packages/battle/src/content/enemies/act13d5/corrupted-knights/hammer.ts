import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";
import { create, roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import { blockerStrike } from "../../common/attack.js";
import { corruptedId, type Parameters } from "./parameters.js";
import { splash } from "./splash.js";
import type { CorruptedKnight } from "./unit.js";

function strike(
    multiplier: number,
    splashScale: number,
): AttackDefinition<CorruptedKnight>["output"] {
    return (battle, host, self) => {
        const round = self.state.round;
        const target = round.targets[0];
        const attackHit = roundHit(round);
        battle = splash(battle, host, target, "PHYSICAL", splashScale, attackHit);

        if (ref(self).get(battle)?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
            return battle;
        }

        return damage.deal(
            battle,
            damage.createRequest({
                source: host,
                target,
                attackHit,
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, host.get(battle)!), multiplier },
                },
            }),
        ).state;
    };
}

export function hammer(p: Extract<Parameters, { id: typeof corruptedId }>) {
    const normal = blockerStrike("normal-attack", "PHYSICAL", {
        durationTicks: 71,
        releaseTicks: 33,
        maxScale: 1,
    });
    const attack = create<CorruptedKnight>({ ...normal, output: strike(1, p.normalSplash) });
    const skill = create<CorruptedKnight>({
        ...normal,
        id: "ChargeAttack",
        normalAttack: false,
        period: { type: "TIME_RATE", mode: "DELTA", ticks: p.cooldownTicks },
        timing: {
            type: "FIXED",
            durationTicks: p.chargeTicks + 64,
            triggers: [{ type: "RELEASE", offsetTicks: p.chargeTicks + 33 }],
        },
        output: strike(p.chargeScale, p.chargeSplash),
        onEnd(battle, host, _self, action) {
            battle = resetCooldown(battle, action);

            return resetCooldown(battle, ref(host.get(battle)!.action.actions.get(attack)!));
        },
    });

    return { attack, skill };
}
