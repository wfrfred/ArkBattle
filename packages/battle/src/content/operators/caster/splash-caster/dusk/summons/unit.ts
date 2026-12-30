import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { heal } from "../../../../../../core/battle/resource/hp/healing/index.js";
import * as effects from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import {
    blocker,
    sides,
    type Blocker,
} from "../../../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import type { Facing } from "../../../../../../core/unit/capability/facing/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../../../core/unit/capability/range/index.js";
import { hasSkill, recover } from "../../../../../../core/unit/capability/skill/index.js";
import {
    resolveMaxHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    remove,
    setHook,
    tick,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import { create as attack, faceTarget, roundHit } from "../../../../../common/actions/attack.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { melee } from "../../../../../common/targeting.js";
import { normalSite, matchingPlacement } from "../../../../common/summon-placement.js";
import { summoner } from "../../../../common/summon-owner.js";
import { artsHit } from "../../attack.js";
import { tokenId, type Parameters, type Freeling } from "../parameters.js";
import { mastery } from "../talent.js";

type Host = Unit &
    Blocker &
    Sided &
    Vitality &
    Offense &
    Facing &
    Range &
    Occupancy &
    ActionCapability;

function createNormal() {
    return attack<Host>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        hitType: "ARTS",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: null,
        },
        select(battle, host) {
            const source = host.get(battle)!;

            return { state: battle, value: melee(battle, source, resolveRange(source), 1) };
        },
        onStart: faceTarget,
        output: (battle, host, self) =>
            artsHit(
                battle,
                host,
                ref(self),
                self.state.round.targets[0],
                1,
                roundHit(self.state.round),
            ),
    });
}

const lifetime: effects.Definition<object, Unit> = {
    id: "dusk/freeling-lifetime",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self, reason) =>
        reason === "EXPIRED" ? remove(battle, self.ref.host, { reason: "EXPIRED" }) : battle,
};

export function renew(battle: BattleState, unit: Unit & Vitality, durationTicks: number) {
    const target = ref(unit);
    const timer = effects.forHost(battle, target).find((effect) => effect.definition === lifetime);
    const power = resolveMaxHp(unit.definition.vitality, unit.vitality);
    battle = heal(battle, { source: target, target, parameters: { power, multiplier: 1 } }).state;

    return timer && ref(timer).get(battle)?.lifecycle === "ACTIVE"
        ? effects.setExpiration(battle, ref(timer), {
              type: "DEADLINE",
              tick: battle.tick + durationTicks,
          })
        : battle;
}

export function create(token: Freeling, talent: Parameters["mastery"]) {
    const { attributes, groupTags, position, range, durationTicks, recovery } = token;
    const hooks = mastery(talent).set(entered, {
        id: "dusk/freeling",
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);
            const born = battle.tick;
            const initial = {
                source: host,
                scopes: [],
                enabled: true,
                durable: true,
                resistable: false,
            };
            battle = effects.install(battle, host, healFree, {
                ...initial,
                expiration: { type: "INFINITE" },
            }).state;

            if (host.get(battle)?.lifecycle === "ACTIVE") {
                battle = effects.install(battle, host, lifetime, {
                    ...initial,
                    expiration: { type: "DEADLINE", tick: born + durationTicks },
                }).state;
            }
            if (recovery !== null && host.get(battle)?.lifecycle === "ACTIVE") {
                battle = update(
                    battle,
                    host,
                    setHook(tick, {
                        id: "dusk/freeling-recovery",
                        priority: 0,
                        accepts: (state) =>
                            state.tick > born && (state.tick - born) % recovery.intervalTicks === 0,
                        invoke(state, self) {
                            const dusk = summoner(state, self)?.get(state);

                            return {
                                state:
                                    dusk && hasSkill(dusk)
                                        ? recover(state, ref(dusk), "EXTERNAL", recovery.sp).state
                                        : state,
                                value: undefined,
                            };
                        },
                    }),
                );
            }

            return { state: battle, value: undefined };
        },
    });

    return {
        id: tokenId,
        hooks,
        side: { value: "ALLY" },
        ownership: {},
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        layer: { type: "GROUND" },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        facing: { restrictions: [] },
        range: { tiles: range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        action: {
            engagementAttack: null,
            ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [createNormal()],
        },
        deployable: {
            placement: position,
            placementRestrictions: [normalSite, matchingPlacement(position)],
            retreatRestrictions: [],
            refund: null,
        },
    } as const;
}
