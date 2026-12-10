import type { ApplyWay, AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { roundToEven } from "../../../../../core/common/math.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    resolveAttackPeriod,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    type AttackDefinition,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { hatred } from "../../../../common/targeting.js";
import type { Operator } from "../../../common/unit.js";
import { moduleHit } from "../trait.js";
import type { Parameters } from "./parameters.js";

function selectTargets(battle: BattleState, self: Operator, targets: number) {
    return topK(
        all(battle)
            .filter(targeting.damage(self)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    self.position,
                    fromTiles(self.range.tiles, self.occupancy.direction),
                ),
            ),
        targets,
        hatred(battle),
    ).map(ref);
}

type HitParameters = Pick<Parameters, "module" | "cold">;

function createHit({ module, cold }: HitParameters, applyWay: ApplyWay) {
    const applyWeaken = moduleHit(module);

    const applyCold: (
        battle: BattleState,
        source: Ref<Unit> | null,
        target: Ref<Unit & Vitality>,
    ) => BattleState =
        cold === null
            ? (battle) => battle
            : (battle, source, target) => {
                  const roll = rng.chance(battle, cold.chance);

                  return roll.value
                      ? applyColdForEnemy(roll.state, target, source, cold.ticks)
                      : roll.state;
              };

    return (
        battle: BattleState,
        host: Ref<Operator>,
        target: Ref<Unit & Vitality>,
        snapshot: number,
        attackHit: AttackHit,
    ) => {
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const owner = host.get(battle);
        const source = owner === undefined ? null : host;
        battle = applyCold(applyWeaken(battle, source, target), source, target);

        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const current = host.get(battle);
        const request = damage.createRequest({
            attackHit,
            source: current === undefined ? null : host,
            target,
            applyWay,
            parameters: {
                type: "ARTS",
                attack: {
                    power: current === undefined ? snapshot : resolveAttack(battle, current),
                },
            },
        });

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    };
}

function createAttack(
    targets: number,
    configuration: Pick<AttackDefinition<Operator>, "id" | "applyWay" | "timing">,
    output: ReturnType<typeof createHit>,
) {
    return attack<Operator>({
        ...configuration,
        normalAttack: true,
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        select: (battle, host) => ({
            state: battle,
            value: selectTargets(battle, host.get(battle)!, targets),
        }),
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                const owner = host.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const power = resolveAttack(battle, owner);
                battle = output(battle, host, target, power, roundHit(self.state.round));
            }

            return battle;
        },
    });
}

export function createNormal(parameters: Pick<Parameters, "module" | "cold" | "targets">) {
    const hit = createHit(parameters, "RANGED");
    const launch = singleTarget.create<Operator, { attack: number; readonly attackHit: AttackHit }>(
        { id: "projectile_slbell", speedPerSecond: 6, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) =>
            hit(battle, host, target, snapshot.attack, snapshot.attackHit),
    );

    return createAttack(
        parameters.targets,
        {
            id: "normal-attack",
            applyWay: "RANGED",
            timing: {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 35,
                triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                minScale: 0.1,
                maxScale: 1,
            },
        },
        (battle, host, target, power, attackHit) =>
            launch(battle, host, target, { attack: power, attackHit }),
    );
}

export function createDirect(parameters: HitParameters, targets: number) {
    return createAttack(
        targets,
        {
            id: "pramanix/skill-attack",
            applyWay: "MELEE",
            timing: (battle, host: Ref<Operator & ActionCapability>) => {
                const period = Math.max(1, roundToEven(resolveAttackPeriod(host.get(battle)!)));

                return {
                    type: "FIXED",
                    durationTicks: period,
                    triggers: [{ type: "RELEASE", offsetTicks: Math.min(15, period) }],
                };
            },
        },
        createHit(parameters, "MELEE"),
    );
}
