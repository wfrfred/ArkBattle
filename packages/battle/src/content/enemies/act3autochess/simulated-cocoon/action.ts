import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { sample } from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { install } from "../../../../core/effect/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { create, createRelease, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { arenaSide, isOperator } from "../arena.js";
import { spawn } from "../binding-cocoon/unit.js";
import type { Parameters } from "./parameters.js";
import { poison } from "./poison.js";
import type { SimulatedCocoon } from "./unit.js";

export const sides = ["LEFT", "RIGHT"] as const;

export function candidates(
    battle: BattleState,
    owner: SimulatedCocoon,
    side: (typeof sides)[number],
) {
    return all(battle)
        .filter(targeting.damage(owner)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter((target) => arenaSide(battle, target.position) === side);
}

const flight = { speedPerSecond: 10, lifetimeTicks: 10 * TICKS_PER_SECOND };

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function normalAttack({ normal, enhanced }: Parameters) {
    const toxin =
        enhanced &&
        poison(
            "simulated-cocoon/poison",
            { id: "acspider[poison]", type: "EXTEND" },
            enhanced.poison.power,
            TICKS_PER_SECOND,
        );
    const launch = singleTarget.create<SimulatedCocoon, Shot>(
        { ...flight, id: enhanced ? "projectile_enemy_acspider_2" : "projectile_enemy_acspider" },
        (battle, host, target, shot) => {
            const source = host.get(battle);
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: source ? host : null,
                    killer: host,
                    target,
                    attackHit: shot.attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: source ? resolveAttack(battle, source) : shot.power },
                    },
                }),
            ).state;

            if (!toxin || !canReceiveHp(battle, target)) {
                return battle;
            }

            return install(battle, target, toxin, {
                source: host,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + enhanced.poison.durationTicks },
            }).state;
        },
    );

    return create<SimulatedCocoon>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 57,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 17 }],
        },
        onStart: faceTarget,
        select(battle, host) {
            const owner = host.get(battle)!;
            const targets = sides.flatMap((side) =>
                topK(
                    candidates(battle, owner, side),
                    normal.perSide,
                    (a, b) => b.vitality.health.hp - a.vitality.health.hp,
                ),
            );

            return { state: battle, value: targets.slice(0, normal.total).map(ref) };
        },
        output(battle, host, self) {
            const { round } = self.state;
            const shot = {
                attackHit: roundHit(round),
                power: resolveAttack(battle, host.get(battle)!),
            };

            for (const target of round.targets) {
                battle = launch(battle, host, target, shot);
            }

            return battle;
        },
    });
}

export function capture({ net, enhanced }: Parameters) {
    const launch = singleTarget.create<SimulatedCocoon, object>(
        { ...flight, id: "projectile_enemy_acspider_web" },
        (battle, host, target) => {
            const position = World.toTile(target.get(battle)!.position);

            return spawn(battle, net.child, position, host, enhanced !== null);
        },
    );

    return createRelease<object, object, SimulatedCocoon>({
        id: "Net",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: net.cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: {
                data: {},
                hitType: null,
                timing: {
                    type: "FIXED",
                    durationTicks: 63,
                    triggers: [{ type: "RELEASE", offsetTicks: 31 }],
                },
            },
        }),
        output(battle, host) {
            const owner = host.get(battle)!;
            let remaining = net.total;

            for (const side of sides) {
                const pool = candidates(battle, owner, side).filter(isOperator);
                const draw = sample(battle, pool, Math.min(remaining, net.perSide));
                battle = draw.state;

                for (const target of draw.value) {
                    battle = launch(battle, host, ref(target), {});
                }

                remaining -= draw.value.length;
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
