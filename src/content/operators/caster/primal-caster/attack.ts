import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function selectTargets(battle: BattleState, self: Operator, maxTargets: number) {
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
        maxTargets,
        hatred(battle),
    ).map(ref);
}

type BeforeHit<H extends Operator> = (
    battle: BattleState,
    source: Ref<H>,
    target: Ref<Unit & Vitality>,
    attackHit: AttackHit,
) => BattleState;

export function releaseArts<H extends Operator>(
    parameters: singleTarget.Parameters,
    beforeHit?: BeforeHit<H>,
) {
    const launch = singleTarget.create<
        H,
        { readonly attack: number; readonly attackHit: AttackHit }
    >(parameters, (battle, host, target, snapshot) => {
        battle = beforeHit?.(battle, host, target, snapshot.attackHit) ?? battle;
        const source = host.get(battle);
        const request = damage.createRequest({
            attackHit: snapshot.attackHit,
            source: source === undefined ? null : host,
            target,
            applyWay: "RANGED",
            parameters: {
                type: "ARTS",
                attack: {
                    power: source === undefined ? snapshot.attack : resolveAttack(battle, source),
                },
            },
        });

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    });

    return (
        battle: BattleState,
        host: Ref<H>,
        target: Ref<Unit & Vitality>,
        attackHit: AttackHit,
    ) => {
        const source = host.get(battle);

        return source?.lifecycle === "ACTIVE"
            ? launch(battle, host, target, { attack: resolveAttack(battle, source), attackHit })
            : battle;
    };
}

interface AttackConfig<H extends Operator> {
    readonly id: string;
    readonly timing: ScaledAttackTiming;
    readonly projectile: singleTarget.Parameters;
    readonly maxTargets: number;
    readonly beforeHit?: BeforeHit<H>;
}

export function createAttack<H extends Operator>(config: AttackConfig<H>) {
    const release = releaseArts(config.projectile, config.beforeHit);

    return createPrepared<object, object, H>({
        id: config.id,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: {} }),
        onStart: faceTarget,
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "ARTS",
                targets: selectTargets(battle, host.get(battle)!, config.maxTargets),
                timing: config.timing,
                data: {},
            },
        }),
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = release(battle, ref<H>(source), target, roundHit(self.state.round));
            }

            return battle;
        },
    });
}
