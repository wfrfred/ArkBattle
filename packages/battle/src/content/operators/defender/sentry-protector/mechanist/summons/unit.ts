import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import * as card from "../../../../../../core/battle/deployment/deck/card/index.js";
import { initialCard, type State as BattleState } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../core/hook.js";
import { available } from "../../../../../../core/lifetime/index.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../../../core/unit/capability/classification/index.js";
import {
    hasDeployable,
    type Deployable,
    type PlacementRestriction,
} from "../../../../../../core/unit/capability/deployable/index.js";
import { hasOffense } from "../../../../../../core/unit/capability/offense/index.js";
import {
    hasSkill,
    type SkillCapability,
} from "../../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../../../core/unit/index.js";
import {
    normalSite,
    matchingPlacement,
    lowland,
    requireDirection,
} from "../../../../common/summon-placement.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { forceRetreat } from "../../../../common/forced-retreat.js";
import { createMeleeAttack } from "../../../../common/attack.js";
import {
    associatedCard,
    ownerOf,
    requireActiveOwner,
    summoner,
} from "../../../../common/summon-owner.js";
import type { Shooter } from "../projectile.js";
import { grantBarrier } from "../barrier.js";
import { tokenId, type Parameters } from "../parameters.js";

type Token = NonNullable<Parameters["token"]>;

const activeOwner: PlacementRestriction = {
    allows: (_field, { owner }) => owner?.lifecycle === "ACTIVE",
};

export type Source = Shooter & SkillCapability;

type Entry = (battle: BattleState, source: Ref<Source>, token: Ref<Unit & Vitality>) => BattleState;

export function currentToken(battle: BattleState, host: Ref<Unit>) {
    const token = associatedCard(battle, ownerOf(battle, host), tokenId)?.units[0]?.get(battle);

    return token?.lifecycle === "ACTIVE" && hasVitality(token) ? token : undefined;
}

const withdrawal: effects.Definition<object, Unit & Deployable> = {
    id: "mechanist/withdrawal",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) => forceRetreat(battle, self.ref.host),
};

function createToken(token: Token, onManual?: Entry) {
    const { attributes } = token;
    const attack = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 21 }],
        },
    });
    const hooks = Hooks.empty().set(entered, {
        id: "mechanist/structural-principle",
        priority: 0,
        invoke(battle, self) {
            if (!hasDeployable(self) || !hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const source = summoner(battle, self);
            const landing = "mechanistLandingOwner" in self.definition;
            if (!source || (landing && self.definition.mechanistLandingOwner !== source)) {
                return { state: forceRetreat(battle, host), value: undefined };
            }

            const initial = {
                source: host,
                scopes: [],
                resistable: false,
                durable: false,
                enabled: true,
            };
            const lifetime = effects.install(battle, host, withdrawal, {
                ...initial,
                scopes: [source],
                durable: true,
                expiration: effects.duration(token.durationTicks),
            });
            battle = lifetime.state;

            if (!lifetime.value || !available(battle, lifetime.value)) {
                return { state: forceRetreat(battle, host), value: undefined };
            }

            battle = effects.install(battle, host, healFree, {
                ...initial,
                expiration: { type: "INFINITE" },
            }).state;

            if (token.shield !== null) {
                battle = grantBarrier(battle, host, host, token.shield, () => source);
            }

            const unit = source.get(battle);
            if (
                onManual &&
                self.deployable.card !== null &&
                !landing &&
                unit?.lifecycle === "ACTIVE" &&
                hasSkill(unit) &&
                hasSide(unit) &&
                hasOffense(unit) &&
                unit.skill.activation?.lifecycle === "ACTIVE" &&
                host.get(battle)?.lifecycle === "ACTIVE"
            ) {
                battle = onManual(battle, ref(unit), host);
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
        tags: { groups: token.groupTags, filters: [] },
        layer: { type: "GROUND" },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: token.range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        vitality: capabilities.vitality(attributes),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        offense: capabilities.offense(attributes.attack),
        deployable: {
            placement: token.position,
            placementRestrictions: [
                normalSite,
                matchingPlacement(token.position),
                lowland,
                requireDirection,
                { id: "mechanist/active-owner", group: null, value: activeOwner },
            ],
            retreatRestrictions: [],
            refund: null,
        },
        action: {
            ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [attack],
        },
    } as const;
}

function supply(token: Token): card.Definition<object, "UNIQUE"> {
    return {
        policy: "UNIQUE",
        slot: 0,
        dp: { parameters: card.dp.create({ cost: token.attributes.cost }), increase: false },
        supply: {
            stock: 1,
            consumption: 1,
            stockLimit: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(token.attributes.redeployTime),
        },
        selectionRestrictions: [requireActiveOwner],
        deployment: card.standardDeployment,
        deploymentRestrictions: [],
        initialize: (battle) => ({ state: battle, value: {} }),
        hooks: Hooks.empty(),
    };
}

export function tokenCard(token: Token, onManual?: Entry) {
    return initialCard({
        definition: supply(token),
        unitDefinition: createToken(token, onManual),
    });
}

export function talents({ token, shield }: Parameters) {
    if (token === null || shield === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(entered, {
        id: "mechanist/talents",
        priority: 0,
        invoke(battle, self) {
            if (hasVitality(self)) {
                battle = grantBarrier(battle, ref(self), ref(self), shield, (current) => {
                    const token = currentToken(current, ref(self));

                    return token && ref(token);
                });
            }

            return { state: battle, value: undefined };
        },
    });
}
