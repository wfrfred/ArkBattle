import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as projectile from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Operator } from "../../common/unit.js";
import { areaTargets } from "./targeting.js";

export interface Aftershocks {
    readonly scale: number;
    readonly count: number;
}

export function resolveAftershocks(trait: Blackboard): Aftershocks {
    return {
        scale: value(trait, "attack@append_atk_scale"),
        count:
            trait.some((entry) => entry.key === "attack@enable_third_attack") &&
            value(trait, "attack@enable_third_attack") === 1
                ? 2
                : 1,
    };
}

type Target = Unit & Vitality;

export type Attachment = (
    battle: BattleState,
    source: Ref<Operator>,
    target: Ref<Target>,
) => BattleState;

interface ShotState extends tracking.FlightState {
    readonly target: Ref<Target>;
    readonly source: Ref<Operator>;
    readonly selectionSource: Operator;
    readonly attack: number;
    readonly attackHit: AttackHit;
    readonly aftershockAt: number | null;
}

const radius = 0.9;
const speed = perSecondToPerTick(10);
const flightTicks = secondsToTicks(3);
const delay = secondsToTicks(0.15);

type Definition = projectile.Definition<ShotState, projectile.Slowable> &
    projectile.Eliminatable["definition"];

export function launcher(id: string, aftershocks: Aftershocks, attach?: Attachment) {
    function hit(battle: BattleState, self: projectile.Projectile<ShotState>, scale: number) {
        const { source, selectionSource, attack } = self.state;
        const targets = areaTargets(
            battle,
            source.get(battle) ?? selectionSource,
            self.position,
            radius,
            true,
        );

        for (const receiver of targets) {
            if (ref(self).get(battle)?.lifecycle !== self.lifecycle) {
                break;
            }
            if (!canReceiveHp(battle, receiver)) {
                continue;
            }

            battle = attach?.(battle, source, receiver) ?? battle;

            if (ref(self).get(battle)?.lifecycle !== self.lifecycle) {
                break;
            }

            const current = source.get(battle);
            const request = damage.createRequest({
                attackHit: self.state.attackHit,
                source: current === undefined ? null : source,
                target: receiver,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: current === undefined ? attack : resolveAttack(battle, current),
                        multiplier: scale,
                    },
                },
            });
            battle = damage.applyDamage(
                request,
                damage.calculateDamage(battle, request, null),
                null,
            ).state;
        }

        return battle;
    }

    const definition: Definition = {
        id,
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            if (self.state.aftershockAt !== null) {
                return battle.tick >= self.state.aftershockAt
                    ? projectile.remove(battle, identity, "ARRIVED")
                    : battle;
            }

            const delta = projectile.resolveMoveScale(self);
            const progress = tracking.advance(battle, self, speed, delta, flightTicks);

            const reached = progress.reason === "ARRIVED";
            battle = projectile.update(battle, identity, {
                position: progress.position,
                state: {
                    ...self.state,
                    destination: progress.destination,
                    elapsedTicks: progress.elapsedTicks,
                    aftershockAt: reached ? battle.tick + delay : null,
                },
            });

            if (progress.reason === "EXPIRED") {
                return projectile.remove(battle, identity, "EXPIRED");
            }

            return reached ? hit(battle, identity.get(battle)!, 1) : battle;
        },
        onEnd(battle, self, reason) {
            if (reason === "ELIMINATED") {
                return battle;
            }
            if (self.state.aftershockAt === null) {
                battle = hit(battle, self, 1);
            }

            for (let index = 0; index < aftershocks.count; index++) {
                battle = hit(battle, self, aftershocks.scale);
            }

            return battle;
        },
    };

    return (
        battle: BattleState,
        source: Ref<Operator>,
        target: Ref<Target>,
        attackHit: AttackHit,
    ) => {
        const owner = source.get(battle);
        const victim = target.get(battle);
        if (
            owner?.lifecycle !== "ACTIVE" ||
            victim === undefined ||
            !canReceiveHp(battle, target)
        ) {
            return battle;
        }

        const result = projectile.initialize<ShotState, projectile.Slowable, Definition>(battle, {
            definition,
            move: { contributions: [] },
            side: owner.side.value,
            position: owner.position,
            state: {
                target,
                source,
                selectionSource: owner,
                attackHit,
                attack: resolveAttack(battle, owner),
                destination: victim.position,
                elapsedTicks: 0,
                aftershockAt: null,
            },
        });

        return projectile.add(result.state, result.value);
    };
}
