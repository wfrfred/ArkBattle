import * as effects from "../../../../../../core/effect/index.js";
import { healFree, invincible } from "../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../core/hook.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { hasTargetable } from "../../../../../../core/unit/capability/targetable/capability.js";
import { entered, ref, remove, type Unit } from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { normalSite, noDirection } from "../../../../common/summon-placement.js";
import { summoner } from "../../../../common/summon-owner.js";
import { initial } from "../../trait.js";
import { tokenId, type Parameters } from "../parameters.js";

export type Seaborn = NonNullable<Parameters["seaborn"]>;

const lifetime: effects.Definition<object, Unit> = {
    id: "seaborn/lifetime",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) =>
        self.ref.host.get(battle)?.lifecycle === "ACTIVE"
            ? remove(battle, self.ref.host, { reason: "DEATH", killer: null })
            : battle,
};

export function create({ attributes, range, durationTicks, skill }: Seaborn) {
    const resonance: skills.Definition = {
        ...skill,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "CONTENT",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                const source = summoner(battle, host.get(battle)!)?.get(battle);

                return (
                    source !== undefined &&
                    skills.hasSkill(source) &&
                    source.skill.activation?.lifecycle === "ACTIVE"
                );
            },
        },
    };
    const hooks = Hooks.empty().set(entered, {
        id: "seaborn/enter",
        priority: 0,
        invoke(battle, self) {
            const source = summoner(battle, self);
            if (!source || !hasTargetable(self) || !skills.hasSkill(self)) {
                return {
                    state: remove(battle, ref(self), { reason: "DEATH", killer: null }),
                    value: undefined,
                };
            }

            const host = ref(self);
            const permanent = { ...initial(source, []), durable: true };
            battle = effects.install(battle, host, invincible, permanent).state;
            battle = effects.install(battle, host, healFree, permanent).state;
            battle = effects.install(battle, host, lifetime, {
                ...permanent,
                scopes: [source],
                expiration: effects.duration(durationTicks),
            }).state;

            return {
                state: skills.activate(battle, ref(self.skill), null).state,
                value: undefined,
            };
        },
    });

    return {
        id: tokenId,
        hooks,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: [], filters: [] },
        layer: { type: "GROUND" },
        targetable: capabilities.targetable("DEVICE", "CREATION_ORDER", attributes.taunt),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: range },
        offense: capabilities.offense(attributes.attack),
        vitality: capabilities.vitality(attributes),
        deployable: {
            placement: "ALL",
            placementRestrictions: [normalSite, noDirection],
            retreatRestrictions: [],
            refund: null,
        },
        skill: { definition: resonance },
    } as const;
}
