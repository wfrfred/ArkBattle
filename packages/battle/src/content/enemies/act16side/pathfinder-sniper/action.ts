import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { ref } from "../../../../core/unit/index.js";
import { create, roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { blockerStrike } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import { sharePeriod, spendSp } from "../../mechanics/pathfinder-shot.js";
import type { Parameters } from "./parameters.js";
import type { PathfinderSniper } from "./unit.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function createAttacks({ rangeRadius, scale }: Parameters) {
    const projectile = {
        id: "projectile_enemy_mtrsnp",
        speedPerSecond: 10,
        lifetimeTicks: secondsToTicks(5),
    };
    const launch = singleTarget.create<PathfinderSniper, Shot>(
        { ...projectile, id: "projectile_enemy_mtrsnp_headshot" },
        (battle, host, target, shot) => {
            const source = host.get(battle);
            const power = source === undefined ? shot.power : resolveAttack(battle, source);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: source === undefined ? null : host,
                    killer: host,
                    target,
                    attackHit: shot.attackHit,
                    applyWay: "RANGED",
                    parameters: { type: "PHYSICAL", attack: { power, multiplier: scale } },
                }),
            ).state;
        },
    );

    const ranged: AttackDefinition<PathfinderSniper> = {
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        onStart: sharePeriod("headshot"),
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]),
        output: trackingOutput(projectile, "PHYSICAL"),
    };
    const headshot = create<PathfinderSniper>({
        ...ranged,
        id: "headshot",
        onStart: sharePeriod(ranged.id, "combat"),
        onRelease: spendSp,
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(round),
            });
        },
    });
    const melee = create<PathfinderSniper>({
        ...blockerStrike("combat", "PHYSICAL", {
            durationTicks: 30,
            releaseTicks: 16,
            maxScale: 1,
        }),
        onStart: sharePeriod(headshot.id),
        output: meleeOutput("PHYSICAL"),
    });

    return {
        engagementAttack: melee.id,
        definitions: [create(ranged), melee, headshot],
        select(battle, self) {
            if (actions.hasExecution(battle, ref(self), null)) {
                return { state: battle, value: [] };
            }

            const basic = self.blockable.relation === null ? ranged.id : melee.id;

            return { state: battle, value: [self.skill.sp!.value >= 1 ? headshot.id : basic] };
        },
    } satisfies Pick<
        actions.CapabilityDefinition<PathfinderSniper>,
        "engagementAttack" | "definitions" | "select"
    >;
}
