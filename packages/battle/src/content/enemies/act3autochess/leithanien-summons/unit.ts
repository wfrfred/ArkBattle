import type { State as BattleState } from "../../../../core/battle/index.js";
import { blockedUnits, calculateOffset } from "../../../../core/battle/blocking/index.js";
import * as effects from "../../../../core/effect/index.js";
import { healFree, isInvincible } from "../../../../core/effects/protection/index.js";
import type { Range } from "../../../../core/geometry/range.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import { blocker, sides, type Blocker } from "../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import {
    setRestriction,
    type Restriction,
} from "../../../../core/unit/capability/locomotion/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import { hasRoute, type Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import {
    resolveSpCost,
    type SkillCapability,
} from "../../../../core/unit/capability/skill/index.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { periodicMaxHpLoss, type LossState } from "../../../common/effects/hp-loss.js";
import { hasMelee } from "../../../common/targeting.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { pursuit } from "../../mechanics/pursuit.js";
import { createDoubleShot, createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";

export { leithanienBond, type Bond } from "./bond.js";

type Summon = Enemy & Blocker & Shiftable & Route & Presence;

export type Measure = Summon & ActionCapability<Measure>;

export type Ensemble = Summon & ActionCapability<Ensemble> & SkillCapability<Ensemble>;

export type Definition = Measure["definition"] | Ensemble["definition"];

const trace = pursuit({
    intervalTicks: TICKS_PER_SECOND,
    layer: "GROUND",
    offset: 0,
    preferUnengaged: false,
    clearOnMiss: false,
    clearOnArrival: true,
    fallback: "SELF",
});

function stopForCombat(range: Range): Restriction {
    return {
        allows(battle, { self }) {
            if (!blocker.hasBlocker(self) || !hasSide(self)) {
                return true;
            }

            const engaged = blockedUnits(battle, ref(self)).some(
                (target) => living(target) && !isInvincible(battle, ref(target)),
            );

            return !engaged && !hasMelee(battle, self, range);
        },
    };
}

function traits(parameters: Parameters, range: Range) {
    const bleeding: effects.Definition<LossState, Unit & Vitality> = {
        id: "leithanien-summons/bleeding",
        group: null,
        ...periodicMaxHpLoss(parameters.hpRatio, parameters.intervalTicks),
    };

    const restriction = setRestriction({
        id: "leithanien-summons/engagement",
        group: null,
        value: stopForCombat(range),
    });

    return innateImmunities(parameters.immunities)
        .merge(faceRouteOnEntry)
        .merge(stopDuringAction)
        .set(entered, {
            id: "leithanien-summons/entry",
            priority: 0,
            invoke(battle, self) {
                if (living(self) && hasSide(self) && hasRoute(self)) {
                    const host = ref(self);
                    const initial: effects.Initial = {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    };
                    battle = effects.install(battle, host, healFree, initial).state;
                    battle = effects.install(battle, host, bleeding, {
                        ...initial,
                        source: null,
                    }).state;
                    battle = effects.install(battle, host, trace, {
                        ...initial,
                        durable: true,
                    }).state;
                    battle = update(battle, host, restriction);
                }

                return { state: battle, value: undefined };
            },
        });
}

export function create(parameters: Parameters): Definition {
    const range: Range = [{ type: "CIRCLE", offset: [0, 0], radius: parameters.radius }];
    const base = {
        ...baseUnit(parameters),
        side: { value: "ALLY" },
        hooks: traits(parameters, range),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blocker: {
            calculateOffset,
            rule: blocker.ground,
            capacity: parameters.capacity,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
    } satisfies Summon["definition"];
    const normal = createNormal(range, parameters.applyWay);
    const action = {
        engagementAttack: normal.id,
        ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
        definitions: [normal],
    };
    if (parameters.skill === null) {
        return { ...base, action };
    }

    const { shot, skill } = createDoubleShot(range, parameters.skill);

    return {
        ...base,
        skill: { definition: skill },
        action: {
            ...action,
            definitions: [normal, shot],
            select(battle: BattleState, self: Ensemble) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                return {
                    state: battle,
                    value: [
                        (self.skill.sp?.value ?? 0) >= resolveSpCost(battle, self)
                            ? shot.id
                            : normal.id,
                    ],
                };
            },
        },
    };
}
