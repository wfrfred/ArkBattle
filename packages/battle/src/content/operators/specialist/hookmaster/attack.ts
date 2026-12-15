import type { State } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { Execution } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import * as attack from "../../../common/actions/attack.js";
import type { ActionSlot } from "../../../common/actions/timed.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred, melee } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" },
    applyWay: "RANGED",
    initialize: (battle) => ({ state: battle, value: {} }),
} satisfies ActionSlot<object>;

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function normalBehavior(id: string, timing: attack.ScaledAttackTiming) {
    const launch = singleTarget.create<Operator, Shot>(
        { id, speedPerSecond: 10, lifetimeTicks: 300 },
        (battle, host, target, shot) => {
            const source = host.get(battle);

            return damage.deal(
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
        },
    );

    return {
        prepare(battle: State, host: Ref<Operator>) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    timing,
                    hitType: "PHYSICAL" as const,
                    targets: melee(battle, source, resolveRange(source), 1, hatred(battle), [
                        "GROUND",
                        "AIR",
                    ]),
                    data: {},
                },
            };
        },
        onStart: attack.faceTarget,
        output(battle: State, host: Ref<Operator>, self: Execution<attack.State>) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: attack.roundHit(round),
            });
        },
    };
}

export function createNormal(id: string, timing: attack.ScaledAttackTiming) {
    return attack.createPrepared<object, object, Operator>({
        ...slot,
        ...normalBehavior(id, timing),
    });
}
