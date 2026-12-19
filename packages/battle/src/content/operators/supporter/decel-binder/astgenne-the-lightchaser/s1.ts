import * as targeting from "../../../../../core/battle/targeting/index.js";
import { chain as compare, topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import {
    create as attack,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as chain from "../../../../common/chain.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { hatred } from "../../../../common/targeting.js";
import type { Operator } from "../../../common/unit.js";
import { selectTargets } from "../action.js";
import { enemies, strike, timing, type Snapshot, type Target } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Astgenne } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

export function createS1(skill: Skill, slowTicks: number, normalId: string) {
    const launch = tracking.standard<Operator, Target, Snapshot & { readonly selector: Operator }>(
        { id: "projectile_chr_halo2_s1", speedPerSecond: 15, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason !== "ARRIVED") {
                return battle;
            }

            const { source, snapshot } = self.state;
            const candidates = enemies(battle, source.get(battle) ?? snapshot.selector);
            const nearby = (point: WorldPosition) =>
                candidates.filter(
                    targeting.inRange(point, [
                        { type: "CIRCLE", offset: [0, 0], radius: skill.radius },
                    ]),
                );
            const order = (point: WorldPosition) =>
                compare(targeting.distance(point), hatred(battle));
            const [first] = topK(nearby(self.position), 1, order(self.position));
            if (!first) {
                return battle;
            }

            const path = chain.path(
                first,
                (previous, history) =>
                    chain.selectPreferUnvisited(
                        nearby(previous.position),
                        order(previous.position),
                        history,
                    ),
                skill.maxTargets,
            );

            for (const target of path) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = projectileEvents.impact(
                    battle,
                    self,
                    target,
                    target.get(battle)!.position,
                );
                battle = strike(battle, source, target, snapshot, slowTicks, 1, "RANGED");
            }

            return battle;
        },
    );
    const chainAttack = attack<Astgenne>({
        id: "astgenne-the-lightchaser/s1",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: timing(57, 17),
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: selectTargets(battle, host.get(battle)!, 1),
        }),
        output(battle, host, self) {
            const owner = host.get(battle)!;

            return launch(battle, host, self.state.round.targets[0], {
                selector: owner,
                attack: offense.resolveAttack(battle, owner),
                attackHit: roundHit(self.state.round),
            }).state;
        },
    });
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition: Definition<object, object, Astgenne> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, bonus);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, chainAttack)
                    : battle;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normalId,
                ),
        },
    };

    return { attack: chainAttack, skill: definition, opening: null };
}
