import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type AttackDefinition,
} from "../../../common/actions/attack.js";
import { launch } from "../../../common/projectiles/event.js";
import { hatred } from "../../../common/targeting.js";
import { blockerStrike } from "../../common/attack.js";
import { strike } from "./hit.js";
import { lightning, type Bolt } from "./lightning.js";
import type { Parameters } from "./parameters.js";
import { powered } from "./shield.js";
import type { SimulatedFin } from "./unit.js";

function resetAttack(battle: BattleState, host: Ref<SimulatedFin>) {
    const owner = host.get(battle);

    return owner?.lifecycle === "ACTIVE"
        ? resetCooldown(battle, ref(owner.action.actions.get("normal-attack")!))
        : battle;
}

export function attacks(parameters: Parameters) {
    const { normal, power, enhanced, damageScale } = parameters;
    const base: Omit<AttackDefinition<SimulatedFin>, "output"> = {
        ...blockerStrike("normal-attack", "ARTS", {
            durationTicks: 41,
            releaseTicks: 29,
            maxScale: 1,
        }),
        applyWay: enhanced ? "RANGED" : "MELEE",
    };
    const bolts = enhanced && lightning(enhanced, parameters);

    function output(
        hit: typeof normal,
        definition: projectiles.Definition<Bolt> | undefined,
    ): AttackDefinition<SimulatedFin>["output"] {
        return (battle, host, self) => {
            const { round } = self.state;
            const main = round.targets[0];
            if (!canReceiveHp(battle, main)) {
                return battle;
            }

            const attackHit = roundHit(round);
            const boost = powered(battle, host);
            const scale = boost ? damageScale : 1;
            if (boost) {
                battle = effects.remove(battle, ref(boost), "CONSUMED");
            }
            if (!definition) {
                return strike(battle, host, main, attackHit, "MELEE", hit, scale);
            }

            const created = projectiles.initialize(battle, {
                definition,
                position: main.get(battle)!.position,
                side: host.get(battle)!.side.value,
                state: { host, main, attackHit, scale },
            });

            return launch(created.state, created.value, host);
        };
    }

    const attack = create<SimulatedFin>({
        ...base,
        output: output(normal, bolts?.normal),
    });

    const powerAttack = create<SimulatedFin>({
        ...base,
        id: "PowerAtk",
        period: { type: "FIXED", ticks: 0 },
        output: output(power, bolts?.power),
        onEnd: (battle, host) => (enhanced ? battle : resetAttack(battle, host)),
    });

    return { attack, powerAttack };
}

export function nearby(battle: BattleState, source: SimulatedFin, radius: number) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));
}

export function discharge(skill: Parameters["discharge"]) {
    const action = create<SimulatedFin>({
        id: "Discharge",
        normalAttack: false,
        applyWay: "MELEE",
        hitType: "ARTS",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: skill.cooldownTicks },
        timing: {
            type: "FIXED",
            durationTicks: 88,
            triggers: [{ type: "RELEASE", offsetTicks: 73 }],
        },
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: sort(nearby(battle, host.get(battle)!, skill.radius), hatred(battle)).map(ref),
        }),
        output(battle, host, self) {
            const { round } = self.state;

            for (const target of round.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = strike(battle, host, target, roundHit(round), "MELEE", skill, 1);
            }

            return battle;
        },
        onEnd(battle, host, _self, ability) {
            return resetAttack(resetCooldown(battle, ability), host);
        },
    });

    return silenceableAction(action, "BLOCK_START");
}
