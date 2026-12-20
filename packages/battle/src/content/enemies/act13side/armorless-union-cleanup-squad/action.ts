import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { faceTarget, roundHit } from "../../../common/actions/attack.js";
import type { ReplacementBehavior } from "../../../common/actions/replacement.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { deal as elementalDamage } from "../../common/elemental-damage.js";
import { selectBlocker } from "../../common/targeting.js";
import { chargedStrike } from "../../mechanics/charged-strike.js";
import type { Parameters } from "./parameters.js";

function select(battle: BattleState, self: Unit & Host) {
    if (self.blockable.relation !== null) {
        return selectBlocker(battle, self);
    }

    const targets = all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));

    return topK(targets, 1, hatred(battle)).map(ref);
}

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

function shot(
    id: string,
    durationTicks: number,
    release: number,
    multiplier: number,
    erosion: number,
): ReplacementBehavior<object, object, Host & SkillCapability> {
    const launch = singleTarget.create<Unit & Host, Shot>(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const source = host.get(battle);
            const power = source === undefined ? snapshot.power : resolveAttack(battle, source);
            const request = damage.createRequest({
                source: source === undefined ? null : host,
                killer: host,
                target,
                attackHit: snapshot.attackHit,
                applyWay: "RANGED",
                parameters: { type: "PHYSICAL", attack: { power, multiplier } },
            });
            battle = damage.deal(battle, request).state;

            return elementalDamage(
                battle,
                host.get(battle) === undefined ? null : host,
                target,
                "EROSION",
                power * erosion,
            );
        },
    );

    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: select(battle, host.get(battle)!),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: release }],
                    },
                    hitType: "PHYSICAL",
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(round),
            });
        },
    };
}

export function createAttack({ strike, erosion, powerErosion, scale }: Parameters) {
    return chargedStrike(strike, "RANGED", shot("projectile_enemy_mlasrt", 45, 35, 1, erosion), {
        ...shot("projectile_enemy_mlasrt_s", 60, 45, scale, powerErosion),
        hasTarget: (battle, self) => select(battle, self).length > 0,
    });
}
