import { queryUnit } from "../../../../../../../core/battle/deployment/deck/card/index.js";
import type { State } from "../../../../../../../core/battle/index.js";
import * as damage from "../../../../../../../core/battle/resource/hp/damage/index.js";
import {
    inCategories,
    inLayers,
    inRange,
} from "../../../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../../../core/common/ref.js";
import { forHost } from "../../../../../../../core/effect/index.js";
import { isInvincible } from "../../../../../../../core/effects/protection/index.js";
import {
    allyUntargetableRestriction,
    invisible,
    untargetable,
} from "../../../../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../../../../core/tick.js";
import type { ActionCapability } from "../../../../../../../core/unit/capability/action/index.js";
import {
    side,
    type Sided,
} from "../../../../../../../core/unit/capability/classification/index.js";
import type { Facing } from "../../../../../../../core/unit/capability/facing/index.js";
import type { Occupancy } from "../../../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    resolveAttack,
} from "../../../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../../../core/unit/capability/presence/index.js";
import { resolveRange, type Range } from "../../../../../../../core/unit/capability/range/index.js";
import type {
    ActivationRef,
    Definition,
    SkillCapability,
} from "../../../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp, living } from "../../../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../../../common/actions/attack.js";
import * as paidCast from "../../../../../../common/actions/paid-cast.js";
import { actionAttributes } from "../../../../../../common/capabilities.js";
import * as projectileEvents from "../../../../../../common/projectiles/event.js";
import * as tracking from "../../../../../../common/projectiles/tracking.js";
import { hatred } from "../../../../../../common/targeting.js";
import { activeOwner, summonOwner, type Owner } from "../../../../../common/summon-owner.js";
import type { Prototype } from "../../parameters.js";
import { loseHealth } from "../loss.js";
import type { DeviceHost } from "../support.js";

export type Gunner = DeviceHost &
    Sided &
    Range &
    Occupancy &
    Facing &
    ActionCapability<Gunner> &
    SkillCapability<Gunner>;

const sameSide = side("ENEMY");

function candidates(battle: State, source: Unit) {
    const allowed = allowsRestrictions(
        battle,
        source,
        (restriction) => restriction === allyUntargetableRestriction,
    );

    return all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(sameSide)
        .filter(inCategories(["DEFAULT"]))
        .filter(inLayers(["GROUND", "AIR"]))
        .filter(
            (target) =>
                ref(target) !== ref(source) &&
                allowed(target) &&
                !isInvincible(battle, ref(target)) &&
                !forHost(battle, ref(target)).some(
                    (effect) =>
                        effect.lifecycle === "ACTIVE" &&
                        (effect.definition.id === invisible.id ||
                            effect.definition.id === untargetable.id),
                ),
        );
}

function targets(battle: State, source: Gunner) {
    const eligible = candidates(battle, source).filter(
        inRange(source.position, resolveRange(source)),
    );

    return topK(eligible, 1, hatred(battle)).map(ref);
}

function ownerAttack(battle: State, owner: Owner | null) {
    const unit = activeOwner(battle, owner)?.get(battle);
    if (unit !== undefined && hasOffense(unit)) {
        return resolveAttack(battle, unit);
    }

    return owner?.type === "CARD"
        ? queryUnit(battle, owner.reference, (dummy, host) =>
              hasOffense(host) ? resolveAttack(dummy, host) : undefined,
          )
        : undefined;
}

function projectile(shot: Prototype["shot"]) {
    function strike(
        battle: State,
        source: Ref<Gunner>,
        owner: Owner | null,
        target: Ref<DeviceHost>,
        multiplier: number,
    ) {
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const power = ownerAttack(battle, owner);
        if (power === undefined) {
            return battle;
        }

        return damage.deal(
            battle,
            damage.createRequest({
                source: source.get(battle) === undefined ? null : source,
                killer: source,
                target,
                applyWay: "RANGED",
                attackHit: null,
                parameters: { type: "PHYSICAL", attack: { power, multiplier } },
            }),
        ).state;
    }

    return tracking.standard<Gunner, DeviceHost, Gunner>(
        {
            id: "projectile_chr_ironmn_pile3",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, self, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            const { source, target, snapshot } = self.state;
            const owner = summonOwner(battle, snapshot);
            battle = projectileEvents.impact(
                battle,
                self,
                canReceiveHp(battle, target) ? target : null,
            );
            const area = inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.1 }]);
            const splash = candidates(battle, source.get(battle) ?? snapshot)
                .filter(area)
                .map(ref)
                .toArray();

            for (const other of splash) {
                if (other !== target) {
                    battle = strike(battle, source, owner, other, shot.splash);
                }
            }

            return strike(battle, source, owner, target, shot.primary);
        },
    );
}

export function artillery({
    shot,
    attributes,
}: Prototype): Pick<Gunner["definition"], "action" | "skill"> {
    const launch = projectile(shot);
    const cast = createPrepared<object, { readonly activation: ActivationRef }, Gunner>({
        id: "stainless/cannon",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    timing: {
                        type: "FIXED",
                        durationTicks: 10,
                        triggers: [{ type: "RELEASE", offsetTicks: 2 }],
                    },
                    hitType: null,
                    targets: targets(battle, unit),
                    data: { activation: ref(active) },
                },
            };
        },
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], host.get(battle)!).state,
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: Definition<object, object, Gunner> = {
        id: shot.id,
        sp: shot.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            ignoreRestrictions: [],
            accepts: (battle, host) => targets(battle, host.get(battle)!).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = loseHealth(battle, host, shot.hpRatio);

                return paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
            },
            onEnd: (battle, host, active) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                ),
        },
    };

    return {
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [cast],
            select: (battle: State) => ({ state: battle, value: [] }),
        },
        skill: { definition },
    };
}
