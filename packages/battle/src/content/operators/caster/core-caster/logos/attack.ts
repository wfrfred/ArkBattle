import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    resolveAttack,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { compose } from "../../../../../core/unit/index.js";
import { create, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../attack.js";
import type { Parameters } from "./parameters.js";
import { trigger } from "./projectile.js";
import type { Logos } from "./unit.js";

type Expanded = Exclude<Parameters["skill"], { type: "S2" }>;

export function expand(skill: Expanded) {
    return compose(
        setTiles(skill.range),
        setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attackBonus })],
        }),
    );
}
export function restore(skill: Expanded, unit: Logos) {
    return compose(setTiles(unit.definition.range.tiles), removeAttackContribution(skill.id));
}

const normal = { id: "normal-attack", projectile: "projectile_chr_logos", frame: 15, speed: 10 };
const s1 = { id: "logos/s1", projectile: "projectile_chr_logos_s1", frame: 13, speed: 10 };
const s3 = { id: "logos/s3", projectile: "projectile_chr_logos_s3", frame: 20, speed: 8 };

export function createNormal(evolution: Parameters["evolution"]) {
    return createAttack(normal, 1, evolution);
}
export function ranged(evolution: Parameters["evolution"], skill: Expanded) {
    return skill.type === "S1"
        ? createAttack(s1, 1, evolution)
        : createAttack(s3, skill.maxTargets, evolution);
}
function createAttack(
    { id, projectile, speed, frame }: typeof normal,
    count: number,
    evolution: Parameters["evolution"],
) {
    const launch = singleTarget.create<
        Logos,
        { readonly power: number; readonly attackHit: damage.AttackHit }
    >(
        { id: projectile, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const unit = host.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: unit === undefined ? null : host,
                    target,
                    attackHit: snapshot.attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power:
                                unit === undefined ? snapshot.power : resolveAttack(battle, unit),
                        },
                    },
                }),
            ).state;
        },
    );

    return create<Logos>({
        id,
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: frame }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: topK(candidates(battle, host.get(battle)!), count, hatred(battle)).map(ref),
        }),
        onStart: faceTarget,
        output(battle, host, self) {
            const attackHit = roundHit(self.state.round);

            for (const target of self.state.round.targets) {
                const unit = host.get(battle);
                const victim = target.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (victim === undefined || !living(victim)) {
                    continue;
                }

                battle = launch(battle, host, target, {
                    power: resolveAttack(battle, unit),
                    attackHit,
                });
                battle = trigger(battle, host, evolution);
            }

            return battle;
        },
    });
}
