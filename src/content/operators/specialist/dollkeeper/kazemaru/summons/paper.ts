import { create as modifier } from "../../../../../../core/common/modifier.js";
import * as effects from "../../../../../../core/effect/index.js";
import { Hooks } from "../../../../../../core/hook.js";
import {
    hasOffense,
    setAttackContribution,
    type Offense,
} from "../../../../../../core/unit/capability/offense/index.js";
import { entered, ref, update, type Unit } from "../../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../../common/capabilities.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import {
    hasSide,
    type Sided,
} from "../../../../../../core/unit/capability/classification/index.js";
import { createNormal } from "../attack.js";
import { tokenId, type Parameters } from "../parameters.js";
import { appearance } from "../talent.js";

type Paper = Unit & Sided & Offense;

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

export function createPaper(skill: Skill) {
    const { attributes, range, damageScale } = skill.paper;
    const appear = appearance(range, damageScale);
    const burst: effects.Definition<object, Paper> = {
        id: "kazemaru/paper-appearance",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            return reason === "EXPIRED" && self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                ? appear(battle, self.ref.host)
                : battle;
        },
    };

    return {
        id: tokenId,
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: [], filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        deployable: { placement: "MELEE", retreatRestrictions: [], refund: null },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [createNormal()],
        },
        hooks: Hooks.empty().set(entered, {
            id: "kazemaru/paper-appearance",
            priority: 0,
            invoke(battle, self) {
                if (!hasOffense(self) || !hasSide(self)) {
                    return { state: battle, value: undefined };
                }

                const host = ref(self);
                battle = update(
                    battle,
                    host,
                    setAttackContribution({
                        id: "kazemaru/paper-attack",
                        group: null,
                        value: [modifier({ multiplier: skill.attackBonus })],
                    }),
                );

                return {
                    state: effects.install(battle, host, burst, {
                        source: host,
                        scopes: [],
                        expiration: { type: "DEADLINE", tick: battle.tick + 6 },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state,
                    value: undefined,
                };
            },
        }),
    } as const;
}
