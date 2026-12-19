import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type SingleAttackTiming,
} from "../../../../common/actions/attack.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates, timing } from "../attack.js";
import { ordinaryStorage, chargeAction, type ChargeStorage, type Charge } from "../charge.js";
import { stance, warArt, type Target } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Viy } from "./unit.js";

export interface Shot {
    readonly attack: number;
    readonly attackHit: AttackHit;
}

export function combat(p: Parameters) {
    const art = warArt(p.art);
    const refresh = stance(p);

    function targets(battle: BattleState, unit: Viy) {
        return candidates(battle, unit).filter(
            (target) => !art?.marked(battle, ref(unit), ref(target)),
        );
    }

    function contact(
        battle: BattleState,
        host: Ref<Viy>,
        target: Ref<Target>,
        shot: Shot,
        multiplier: number,
        stacks: number,
        way: "RANGED" | "NONE",
    ) {
        battle = art?.apply(battle, host, target, stacks) ?? battle;

        return damage.deal(
            battle,
            damage.createRequest({
                source: host.get(battle) ? host : null,
                target,
                attackHit: shot.attackHit,
                applyWay: way,
                parameters: { type: "ARTS", attack: { power: shot.attack, multiplier } },
            }),
        ).state;
    }

    function charge<P extends Charge>(active: SingleAttackTiming, storage: ChargeStorage<Viy, P>) {
        const normal = timing(90, 14);

        return chargeAction<Viy, P>(
            "viy/charge",
            p.capacity,
            (battle, unit) => targets(battle, unit).some(() => true),
            (unit) => (unit.skill.activation === null ? normal : active),
            {
                ...storage,
                afterOutput(battle, host, _self, action) {
                    return refresh(battle, host, action.get(battle)!.state.energy);
                },
            },
        );
    }

    return {
        merge: p.merge,
        refresh,
        charge,
        contact,
        select: (battle: BattleState, unit: Viy) =>
            topK(targets(battle, unit), 1, hatred(battle)).map(ref),
    };
}

export type Combat = ReturnType<typeof combat>;

type Storage<P extends Charge> = ReturnType<typeof chargeAction<Viy, P>>;

function projectile(id: string, combat: Combat, count: number) {
    return tracking.standard<Viy, Target, Shot>(
        { id, speedPerSecond: 10, lifetimeTicks: 300 },
        (battle, self, reason) => {
            const { source, target, snapshot } = self.state;

            return reason === "ELIMINATED" || !canReceiveHp(battle, target)
                ? battle
                : combat.contact(
                      projectileEvent.impact(battle, self, target),
                      source,
                      target,
                      snapshot,
                      count,
                      count,
                      "RANGED",
                  );
        },
    );
}

export function volley<P extends Charge, S extends object>(
    id: string,
    combat: Combat,
    charge: Storage<P>,
    clock: SingleAttackTiming,
    key: string,
    initial: S,
    afterLaunch?: (
        battle: BattleState,
        host: Ref<Viy>,
        action: Ref<actions.Action<S>>,
        count: number,
    ) => BattleState,
) {
    const merged = projectile(key + "_merged", combat, combat.merge);
    const mainWithMerge = projectile(key + "_merged_base", combat, 1);
    const main = projectile(key + "_base", combat, 1);
    const ordinary = projectile(key, combat, 1);

    return createPrepared<S, object, Viy>({
        id,
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: initial }),
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    timing: clock,
                    data: {},
                    hitType: "ARTS",
                    targets: combat.select(battle, host.get(battle)!),
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, action) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const stored = host.get(battle)!.action.actions.get(charge)!;
            const { energy } = stored.state;
            const mergedCount = Math.floor(energy / combat.merge);
            const launches = [
                ...Array.from({ length: mergedCount }, () => merged),
                mergedCount > 0 ? mainWithMerge : main,
                ...Array.from({ length: energy % combat.merge }, () => ordinary),
            ];
            const attackHit = roundHit(self.state.round);

            for (const launch of launches) {
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const result = launch(battle, host, target, {
                    attack: resolveAttack(battle, unit),
                    attackHit,
                });
                battle = result.state;

                if (result.value !== null && afterLaunch) {
                    battle = afterLaunch(
                        battle,
                        host,
                        action,
                        launch === merged ? combat.merge : 1,
                    );
                }
            }

            battle = actions.setState(battle, ref(stored), { ...stored.state, energy: 0 });

            return combat.refresh(battle, host, 0);
        },
    });
}
export function createNormal<P extends Charge>(combat: Combat, charge: Storage<P>) {
    return volley("normal-attack", combat, charge, timing(90, 9), "projectile_chr_veen", {});
}
export function ordinaryCharge(combat: Combat, clock: SingleAttackTiming) {
    return combat.charge<Charge>(clock, ordinaryStorage);
}
