import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import {
    push,
    shiftable,
    type Shifter,
} from "../../../../../../core/unit/capability/shifting/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import {
    Tile,
    type TilePosition,
    type WorldPosition,
} from "../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import {
    resolveAttack,
    type Offense,
} from "../../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import * as units from "../../../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../../../common/actions/attack.js";
import * as paidCast from "../../../../../common/actions/paid-cast.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import { necrosis } from "../module.js";

import type { Ebenholz } from "../unit.js";
import { tokenId, type Parameters } from "./parameters.js";

type Remnant = units.Unit &
    Sided &
    Offense &
    Shifter &
    ActionCapability<Remnant> &
    skills.SkillCapability<Remnant>;

interface Cast {
    readonly activation: skills.ActivationRef;
}

export function inBlast(position: WorldPosition) {
    return targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.35 }]);
}

function targets(battle: BattleState, remnant: Remnant) {
    return units
        .all(battle)
        .filter(targeting.damage(remnant)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(inBlast(remnant.position));
}

function detonation(owner: Ref<Ebenholz>, { scale, force }: Parameters) {
    const delay = secondsToTicks(0.93);

    return createRelease<object, Cast, Remnant>({
        id: "ebenholz/remnant-explosion",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const remnant = host.get(state)!;
            const active = remnant.skill.activation;
            const source = owner.get(state);
            if (active?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
                return { state, value: null };
            }

            return {
                state,
                value: {
                    timing: {
                        type: "FIXED",
                        durationTicks: delay,
                        triggers: [{ type: "RELEASE", offsetTicks: delay }],
                    },
                    hitType: "ARTS",
                    data: { activation: ref(active) },
                },
            };
        },
        output(battle, host, self) {
            const attackHit = roundHit(self.state.round);

            const recipients = targets(battle, host.get(battle)!).map(ref).toArray();

            for (const target of recipients) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const current = target.get(battle)!;
                if (shiftable.hasShiftable(current)) {
                    battle = push(battle, host, ref(current), {
                        forceLevel: force,
                        direction: Vec2.sub(host.get(battle)!.position, current.position),
                    }).state;
                }

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const caster = owner.get(battle);
                if (caster?.lifecycle !== "ACTIVE") {
                    break;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit,
                    applyWay: "MELEE",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, caster), multiplier: scale },
                    },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
}

function create(owner: Ref<Ebenholz>, parameters: Parameters, born: number) {
    const { id, sp, attributes, groupTags, lifetime } = parameters;
    const action = detonation(owner, parameters);
    const skill: skills.Definition<object, object, Remnant> = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts: (battle, host) => targets(battle, host.get(battle)!).some(() => true),
            onStart: (battle, host, active) =>
                paidCast.start(battle, host, ref(active), action, "INTERRUPTED"),
            onEnd(battle, host, active, _skill, end) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    action,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );

                return end.type === "FINISHED" && host.get(battle)?.lifecycle === "ACTIVE"
                    ? units.remove(battle, host, { reason: "RETREAT" })
                    : battle;
            },
        },
    };
    const hooks = necrosis(parameters.necrosis)
        .set(units.removing, {
            id: "ebenholz/unlink-remnant",
            priority: 0,
            invoke(state, { unit }) {
                const id = `ebenholz/remnant/${ref(unit).id}`;

                return {
                    state:
                        owner.get(state)?.lifecycle === "ACTIVE"
                            ? units.update(state, owner, units.removeHook(units.removing, id))
                            : state,
                    value: undefined,
                };
            },
        })
        .set(units.tick, {
            id: "ebenholz/remnant-expiry",
            priority: 0,
            accepts: (battle) => battle.tick >= born + lifetime,
            invoke: (battle, self) => ({
                state: units.remove(battle, ref(self), { reason: "EXPIRED" }),
                value: undefined,
            }),
        });

    return {
        id: tokenId,
        side: { value: "ALLY" },
        ownership: {},
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: capabilities.targetable("DEVICE", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: "ALL",
            refund: null,
            placementRestrictions: [],
            retreatRestrictions: [],
        },
        vitality: capabilities.vitality(attributes),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        offense: capabilities.offense(attributes.attack),
        action: {
            engagementAttack: null,
            ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [action],
            select: (state: BattleState) => ({ state, value: [] }),
        },
        skill: { definition: skill },
        hooks,
    } as const;
}

export function place(
    battle: BattleState,
    owner: Ref<Ebenholz>,
    tile: TilePosition,
    parameters: Parameters,
) {
    const remnant = units.initialize(battle, {
        definition: create(owner, parameters, battle.tick),
        position: Tile.center(tile),
        initial: { occupancy: { tile, direction: null } },
        hooks: Hooks.empty(),
    });
    const token = ref(remnant.value);
    const id = `ebenholz/remnant/${token.id}`;
    battle = units.update(
        remnant.state,
        owner,
        units.setHook(units.removing, {
            id,
            priority: 0,
            invoke: (state) => ({
                state: units.remove(state, token, { reason: "RETREAT" }),
                value: undefined,
            }),
        }),
    );

    const source = owner.get(battle);

    return units.add(battle, inheritOwnership(remnant.value, source));
}
