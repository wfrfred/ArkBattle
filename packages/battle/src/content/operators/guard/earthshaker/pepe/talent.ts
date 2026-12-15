import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { inCategories, inLayers } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { profession, side } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

const enemy = side("ENEMY");
const ally = side("ALLY");
const guard = profession(["GUARD"], false);

function lotusAura(attack: number) {
    const child = {
        id: "pepe/lotus-attack",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ multiplier: attack })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    } satisfies effects.Definition<object, Unit & offense.Offense>;

    return entryAura(
        "pepe/lotus",
        child,
        (battle, source, target): target is Unit & offense.Offense =>
            ally(target) &&
            guard(target) &&
            offense.hasOffense(target) &&
            isPresent(target) &&
            inCategories(["DEFAULT"])(target) &&
            inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

function legacyBonus(
    talent: NonNullable<Parameters["legacy"]>,
    activation: skills.ActivationRef,
): effects.Definition<{ readonly points: number }, Unit & skills.SkillCapability> {
    return {
        id: "pepe/legacy",
        group: null,
        initialize: () => ({ points: 0 }),
        onEnable(battle, self) {
            const identity = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(targetKilled, {
                    id: `@effect/${self.id}/kill`,
                    priority: 0,
                    accepts: (_battle, { unit }) => enemy(unit),
                    invoke(battle) {
                        const current = identity.get(battle);
                        if (
                            current?.lifecycle === "ACTIVE" &&
                            activation.get(battle)?.lifecycle === "ACTIVE"
                        ) {
                            battle = effects.setState(battle, identity, {
                                points: Math.min(talent.limit, current.state.points + talent.sp),
                            });
                        }

                        return { state: battle, value: undefined };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(targetKilled, `@effect/${self.id}/kill`)),
        onEnd: (battle, self) =>
            activation.get(battle)?.lifecycle === "ENDING" && self.state.points > 0
                ? skills.modify(battle, self.ref.host, self.state.points, true).state
                : battle,
    };
}

export function createHooks({ legacy, lotus }: Parameters) {
    let hooks = Hooks.empty();
    if (legacy !== null) {
        hooks = hooks.set(skills.activationStarted, {
            id: "pepe/legacy",
            priority: 0,
            invoke: (battle, { host, event }) => ({
                state: effects.install(battle, host, legacyBonus(legacy, event.ref), {
                    source: host,
                    scopes: [event.ref],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state,
                value: undefined,
            }),
        });
    }
    if (lotus !== null) {
        const aura = lotusAura(lotus);
        hooks = hooks.set(entered, {
            id: "pepe/lotus",
            priority: 0,
            invoke: (battle, self) => ({
                state: effects.install(battle, ref(self), aura, {
                    source: ref(self),
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state,
                value: undefined,
            }),
        });
    }

    return hooks;
}
