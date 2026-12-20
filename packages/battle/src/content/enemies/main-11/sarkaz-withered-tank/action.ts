import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { topK } from "../../../../core/common/collection/order.js";
import { World, type WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import {
    create as createAttack,
    createPrepared,
    faceTarget,
    roundHit,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { blockerStrike, type Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import type { Parameters } from "./parameters.js";
import { barrage, shell } from "./projectile.js";

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: 1,
};

function select(battle: BattleState, source: Unit & Host, radius: number) {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(
            (target) =>
                get(battle.battlefield.map, World.toTile(target.position))?.state.elevation ===
                "LOWLAND",
        )
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));

    return topK(candidates, 1, hatred(battle)).map(ref);
}

export function createActions(parameters: Parameters) {
    const melee = createAttack<Host>({
        ...blockerStrike("melee", "PHYSICAL", { durationTicks: 30, releaseTicks: 11, maxScale: 1 }),
        output(battle, host, self) {
            const { round } = self.state;
            const source = host.get(battle)!;

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target: round.targets[0],
                    attackHit: roundHit(round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: parameters.meleeScale,
                        },
                    },
                }),
            ).state;
        },
    });
    const ranged = createAttack<Host>({
        id: "ranged",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing,
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: select(battle, host.get(battle)!, parameters.rangeRadius),
        }),
        output: trackingOutput(shell, "PHYSICAL"),
    });
    const launch = barrage(parameters);
    const shot = createPrepared<
        object,
        { readonly input: WorldPosition },
        Host & skills.SkillCapability
    >({
        id: "polluted-ranged-attack",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            if (!skills.hasSp(source) || source.skill.sp.value < parameters.cost) {
                return { state: battle, value: null };
            }

            const targets = select(battle, source, parameters.skillRadius);
            const input = targets[0]?.get(battle)?.position;
            if (input === undefined) {
                return { state: battle, value: null };
            }

            const paid = skills.pay(battle, host, parameters.cost);

            return {
                state: paid.state,
                value:
                    paid.value.type === "APPLIED"
                        ? { targets, data: { input }, timing, hitType: "PHYSICAL" }
                        : null,
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            return launch(
                battle,
                host.get(battle)!,
                round.targets[0],
                round.data.input,
                roundHit(round),
            );
        },
    });
    const skill: skills.Definition = {
        id: shot.id,
        activation: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        sp: {
            initial: parameters.initial,
            capacity: parameters.capacity,
            recovery: { type: "ACTION", amount: parameters.increment },
            recoverySpeed: { default: 0, min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        },
        onEnter: (battle, host) =>
            update(
                battle,
                host,
                skills.setRestriction("recoveryRestrictions", {
                    id: "sarkaz-withered-tank/normal-recovery",
                    group: null,
                    value: {
                        allows: (battle, { self, source }) =>
                            source !== "ACTION" ||
                            !actions.hasAction(self) ||
                            !actions.hasExecution(battle, ref(self), shot.id),
                    },
                }),
            ),
    };

    return { melee, ranged, skill, shot };
}
