import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    faceTarget,
    type PreparedAttackDefinition,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Operator } from "../../common/unit.js";
import type { Program } from "./magazine.js";
import { targets } from "./targeting.js";

type Hunter = Operator & ActionCapability;

type Target = Unit & Vitality;

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
} as const;

export function launcher<H extends Operator>(
    id: string,
    scale: (battle: BattleState, target: Target) => number,
) {
    const launch = singleTarget.create<
        H,
        { readonly power: number; readonly attackHit: AttackHit }
    >(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const source = host.get(battle);
            const request = damage.createRequest({
                attackHit: snapshot.attackHit,
                source: source === undefined ? null : host,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power:
                            source === undefined ? snapshot.power : resolveAttack(battle, source),
                        multiplier: scale(battle, target.get(battle)!),
                    },
                },
            });

            return damage.deal(battle, request).state;
        },
    );

    return (battle: BattleState, host: Ref<H>, target: Ref<Target>, attackHit: AttackHit) =>
        launch(battle, host, target, {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit,
        });
}

type Shot = "ATTACK" | "RELOAD_ATTACK" | "REPLACEMENT";

export interface Round {
    readonly mode: Shot;
}

export function shooting<H extends Hunter>(
    magazine: Program<H>,
    {
        id,
        scale,
        timing,
        replacement,
    }: {
        readonly id: string;
        readonly scale: number;
        readonly timing: SingleScaledAttackTiming;
        readonly replacement: boolean;
    },
) {
    const launch = launcher<H>(id, () => scale);
    const modeFor: (battle: BattleState, unit: H) => Shot = replacement
        ? () => "REPLACEMENT"
        : magazine.normalMode;

    return {
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const mode = modeFor(battle, unit);

            return {
                state: battle,
                value:
                    magazine.available(battle, unit) && magazine.canShoot(battle, unit)
                        ? {
                              hitType: "PHYSICAL",
                              ...(mode !== "REPLACEMENT" && { variant: mode }),
                              targets: targets(battle, unit),
                              timing: {
                                  ...timing,
                                  beginTicks: magazine.continues(unit, mode)
                                      ? 0
                                      : timing.beginTicks,
                              },
                              data: { mode },
                          }
                        : null,
            };
        },
        onStart(battle, host, self) {
            return faceTarget(magazine.enter(battle, host, self.state.round.data.mode), host, self);
        },
        output(battle, host, self) {
            return launch(battle, host, self.state.round.targets[0], roundHit(self.state.round));
        },
        afterOutput: (battle, host) => magazine.consume(battle, host),
        onEnd: (battle, host, _self, _action, end) =>
            end.type === "CANCELLED" ? magazine.leave(battle, host) : battle,
    } satisfies Pick<
        PreparedAttackDefinition<object, Round, H>,
        "prepare" | "onStart" | "output" | "afterOutput" | "onEnd"
    >;
}
