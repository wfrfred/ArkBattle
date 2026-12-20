import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown, setState } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import {
    create as createAttack,
    createPrepared,
    faceTarget,
    roundHit,
} from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker, selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { bombard, highestHp } from "./projectile.js";

export function createNormal({ rangeRadius, rangedScale }: Parameters) {
    const launch = singleTarget.create<Unit & Host, { power: number; attackHit: damage.AttackHit }>(
        { id: "projectile_enemy_vtsk", speedPerSecond: 4, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, shot) => {
            const source = host.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: source === undefined ? null : host,
                    killer: host,
                    target,
                    attackHit: shot.attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power:
                                source === undefined ? shot.power : resolveAttack(battle, source),
                            multiplier: rangedScale,
                        },
                    },
                }),
            ).state;
        },
    );

    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 60,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 34 }],
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, rangeRadius, ["GROUND"]),
        }),
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                attackHit: roundHit(round),
                power: resolveAttack(battle, host.get(battle)!),
            });
        },
    });
}

export function selectOpening(battle: BattleState, source: Unit & Host) {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));

    return topK(candidates, 1, highestHp).map(ref);
}

export function createOpening({ hits }: Parameters) {
    return createPrepared<{ readonly spent: boolean }, object, Host>({
        id: "Appear",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: { spent: false } }),
        prepare(battle, host, action) {
            if (action.state.spent) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: selectOpening(battle, host.get(battle)!),
                    data: {},
                    hitType: "PHYSICAL",
                    timing: {
                        type: "FIXED",
                        durationTicks: 181,
                        triggers: [{ type: "RELEASE", offsetTicks: 31 }],
                    },
                },
            };
        },
        onStart(battle, host, self, action) {
            const { round } = self.state;
            const center = round.targets[0].get(battle)!.position;
            battle = setState(battle, action, { spent: true });
            battle = faceTarget(battle, host, self);

            return bombard(battle, host.get(battle)!, center, roundHit(round), hits);
        },
        // The parallel Skill_1 release emits empty projectiles. Only the anchored selector deals damage.
        output: (battle) => battle,
    });
}

export function createSpecial({ cooldownTicks }: Parameters) {
    return silenceableAction(
        createAttack<Host>({
            id: "MultiCombat",
            normalAttack: false,
            applyWay: "MELEE",
            hitType: "PHYSICAL",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            timing: {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 149,
                minScale: 0.1,
                maxScale: 1,
                triggers: [
                    { type: "RELEASE", offsetTicks: 91 },
                    { type: "OUTPUT", offsetTicks: 94 },
                    { type: "OUTPUT", offsetTicks: 97 },
                ],
            },
            select: (battle, host) => ({
                state: battle,
                value: selectBlocker(battle, host.get(battle)!),
            }),
            onStart: faceTarget,
            output: meleeOutput("PHYSICAL"),
            onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
