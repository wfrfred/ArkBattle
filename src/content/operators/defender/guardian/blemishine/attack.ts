import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import {
    isSleeping,
    sleepHpDamageRestriction,
    sleepTargetRestriction,
} from "../../../../../core/effects/abnormal/index.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type SingleScaledAttackTiming,
    type State,
} from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../common/attack.js";

export const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    minScale: 0.1,
    maxScale: 2,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
};

type MeleeHost = Unit & Sided & Occupancy & Blocker & Range;

export function sleepingFirst(battle: BattleState, source: MeleeHost, preferNearby: boolean) {
    const eligible = targeting.damage(
        source,
        (restriction) => restriction === sleepTargetRestriction,
    )(battle);
    const inRange = targeting.inRange(source.position, resolveRange(source));
    const radius = blocker.resolveRadius(source.blocker);

    const priority = (target: Unit) => {
        if (!isSleeping(battle, ref(target))) {
            return 0;
        }

        return preferNearby &&
            Vec2.distanceSquared(source.position, target.position) <= radius * radius
            ? 2
            : 1;
    };

    const candidates = blockedUnits(battle, ref(source))
        .filter(eligible)
        .concat(() =>
            all(battle)
                .filter(eligible)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter((target) => inRange(target) || priority(target) === 2),
        )
        .distinct(ref);

    return topK(
        candidates,
        1,
        chain(
            (left: Unit, right: Unit) => priority(right) - priority(left),
            targeting.blockedFirst(source),
            hatred(battle),
        ),
    ).map(ref);
}

const mercyOptions: damage.ApplyOptions = {
    exclude: [],
    forbidden: new Set(),
    ignore: (restriction) => restriction === sleepHpDamageRestriction,
};

export function applyMercy(formulated: damage.Stage<damage.Formulated>) {
    const output = damage.output(formulated);
    const { state, request } = output;
    const target = request.target.get(state);
    const source = request.source?.get(state);
    // Sleep grants a damage exception only while the other TargetFree checks still pass.
    const allowed =
        source !== undefined &&
        target !== undefined &&
        hasTargetable(target) &&
        isSleeping(state, request.target) &&
        isPresent(target) &&
        allowsRestrictions(state, source, (rule) => rule === sleepTargetRestriction)(target);

    return damage.apply(output, allowed ? mercyOptions : null).state;
}

export function strike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    self: Execution<State>,
    scale: number,
) {
    const target = self.state.round.targets[0];
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const request = damage.createRequest({
        source: host,
        target,
        attackHit: roundHit(self.state.round),
        applyWay: "MELEE",
        parameters: {
            type: "PHYSICAL",
            attack: { power: resolveAttack(battle, host.get(battle)!), multiplier: scale },
        },
    });

    return applyMercy(damage.formula(battle, request, host));
}

export function createNormal(preferNearby: boolean) {
    return create<MeleeHost & Offense>({
        ...normalMeleeSlot,
        id: preferNearby ? "blemishine/s2-attack" : normalMeleeSlot.id,
        hitType: "PHYSICAL",
        timing,
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: sleepingFirst(battle, host.get(battle)!, preferNearby),
        }),
        output: (battle, host, self) => strike(battle, host, self, 1),
    });
}
