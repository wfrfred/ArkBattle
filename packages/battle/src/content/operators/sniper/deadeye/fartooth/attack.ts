import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { create as attack, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { candidates, compare } from "../targeting.js";
import type { Fartooth } from "./unit.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

interface AttackMode {
    readonly id: string;
    readonly projectile: string;
    readonly collect: typeof candidates;
}

export function createShot({ id, projectile, collect }: AttackMode, ignorePhysicalDodge: boolean) {
    const launch = singleTarget.create<Fartooth, Shot>(
        { id: projectile, speedPerSecond: 14, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, shot) => {
            const source = host.get(battle);
            const request = damage.createRequest({
                source: source === undefined ? null : host,
                target,
                attackHit: shot.attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: source === undefined ? shot.power : resolveAttack(battle, source),
                    },
                },
            });
            const output = damage.output(damage.formula(battle, request, request.source));
            const current = host.get(output.state);
            const ignoreMiss =
                ignorePhysicalDodge &&
                current?.lifecycle === "ACTIVE" &&
                current.skill.activation?.lifecycle === "ACTIVE" &&
                output.value?.basis.type === "PHYSICAL";

            return damage.apply(
                output,
                ignoreMiss ? { exclude: [], forbidden: new Set(["MISS"]) } : null,
            ).state;
        },
    );

    return attack<Fartooth>({
        id,
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 80,
            triggers: [{ type: "RELEASE", offsetTicks: 3 }],
            minScale: 0.1,
            maxScale: null,
        },
        select(battle, host) {
            return {
                state: battle,
                value: topK(collect(battle, host.get(battle)!), 1, compare(battle)).map(ref),
            };
        },
        onStart: faceTarget,
        output: (battle, host, execution) =>
            launch(battle, host, execution.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(execution.state.round),
            }),
    });
}

export function createNormal(ignorePhysicalDodge: boolean) {
    return createShot(
        { id: "normal-attack", projectile: "projectile_chr_fartth", collect: candidates },
        ignorePhysicalDodge,
    );
}
