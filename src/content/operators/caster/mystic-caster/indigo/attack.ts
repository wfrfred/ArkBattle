import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { install } from "../../../../../core/effect/index.js";
import { bind, isBound } from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import {
    roundHit,
    create as createAttack,
    faceTarget,
    type SingleAttackTiming,
} from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { chargeAction } from "../charge.js";
import type { Parameters } from "./parameters.js";
import type { Indigo } from "./unit.js";

function createTargets(talent: Parameters["talent"]) {
    function candidates(battle: BattleState, unit: Indigo) {
        return all(battle)
            .filter(targeting.damage(unit)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    unit.position,
                    fromTiles(unit.range.tiles, unit.occupancy.direction),
                ),
            );
    }

    return talent === null
        ? candidates
        : (battle: BattleState, unit: Indigo) =>
              candidates(battle, unit).filter((target) => !isBound(battle, ref(target)));
}

export function createProjectile(id: string, multiplier: number, talent: Parameters["talent"]) {
    function hit(
        battle: BattleState,
        host: Ref<Indigo>,
        target: Ref<Unit & Vitality>,
        snapshot: { readonly attack: number; readonly attackHit: AttackHit },
    ) {
        const attacker = host.get(battle);
        const request = damage.createRequest({
            attackHit: snapshot.attackHit,
            source: attacker === undefined ? null : host,
            target,
            applyWay: "RANGED",
            parameters: {
                type: "ARTS",
                attack: {
                    power:
                        attacker === undefined ? snapshot.attack : resolveAttack(battle, attacker),
                    multiplier,
                },
            },
        });

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    }

    return singleTarget.create<Indigo, { readonly attack: number; readonly attackHit: AttackHit }>(
        { id, speedPerSecond: 20, lifetimeTicks: secondsToTicks(10) },
        talent === null
            ? hit
            : (battle, host, target, snapshot) => {
                  const roll = rng.chance(battle, talent.chance);
                  battle = roll.state;

                  if (roll.value) {
                      battle = install(battle, target, bind, {
                          source: host,
                          scopes: [],
                          enabled: true,
                          resistable: false,
                          durable: false,
                          expiration: {
                              type: "DEADLINE",
                              tick: battle.tick + talent.durationTicks,
                          },
                      }).state;
                  }

                  return hit(battle, host, target, snapshot);
              },
    );
}

export interface Mode {
    readonly launch: ReturnType<typeof createProjectile>;
    readonly timing: (unit: Indigo, charging: boolean) => SingleAttackTiming;
}

export function createNormal(parameters: Parameters): Mode {
    return {
        launch: createProjectile("projectile_chr_indigo", 1, parameters.talent),
        timing: (_unit, charging) => ({
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 55,
            triggers: [{ type: "RELEASE", offsetTicks: charging ? 35 : 25 }],
            minScale: 0.1,
            maxScale: 1,
        }),
    };
}

export function skillTiming(unit: Indigo): SingleAttackTiming {
    const durationTicks = Math.max(1, roundToEven(actions.resolveAttackPeriod(unit)));

    return {
        type: "FIXED",
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks: Math.min(12, durationTicks) }],
    };
}

export function createAttacks(parameters: Parameters, mode: (unit: Indigo) => Mode) {
    const targets = createTargets(parameters.talent);
    const charge = chargeAction<Indigo>(
        "indigo/charge",
        parameters.maxEnergy,
        (battle, unit) => targets(battle, unit).some(() => true),
        (unit) => mode(unit).timing(unit, true),
    );
    const attack = createAttack<Indigo>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing(battle, host) {
            const unit = host.get(battle)!;

            return mode(unit).timing(unit, false);
        },
        onStart: faceTarget,
        select(battle, host) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value: topK(targets(battle, unit), 1, hatred(battle)).map(ref),
            };
        },
        output(battle, host, self) {
            const unit = host.get(battle)!;
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const stored = unit.action.actions.get(charge)!;
            const { energy } = stored.state;
            const { launch } = mode(unit);
            battle = actions.setState(battle, ref(stored), { energy: 0 });

            for (let i = 0; i <= energy; i++) {
                battle = launch(battle, host, target, {
                    attack: resolveAttack(battle, unit),
                    attackHit: roundHit(self.state.round),
                });
            }

            return battle;
        },
    });

    return {
        definitions: [attack, charge],
        select(battle: BattleState, unit: Indigo) {
            // Both actions spend the same attack interval, including an interrupted windup.
            const busy = unit.action.actions
                .values()
                .some((a) => a.execution !== null || a.cooldown.readyAtTick > battle.tick);

            return { state: battle, value: busy ? [] : [attack.id, charge.id] };
        },
    };
}
