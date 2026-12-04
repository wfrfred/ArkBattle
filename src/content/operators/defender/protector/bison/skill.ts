import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    setTauntContribution,
    removeTauntContribution,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { protectionAura } from "./effect.js";
import type { Parameters } from "./parameters.js";
import type { Bison } from "./unit.js";

export function createSkill(skill: Parameters["skill"]): skills.Definition<object, object, Bison> {
    const { id, sp, cost, durationTicks, defense } = skill;
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);
    const activation = {
        trigger: "MANUAL" as const,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };
    const initial = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            onStart: (state, host) => update(state, host, bonus),
            onEnd: (state, host) => update(state, host, clear),
        },
    } satisfies skills.Definition<object, object, Bison>;
    if (skill.type === "S1") {
        return initial;
    }

    const { formation } = skill;

    const aura = protectionAura(
        "bison/formation",
        formation.range,
        modifier({ multiplier: formation.defense }),
        () => true,
    );
    const start = compose(
        compose(bonus, range.setTiles([])),
        compose(
            setTauntContribution({
                id,
                group: null,
                value: [modifier({ addition: formation.taunt })],
            }),
            action.setRestriction({ id, group: null, value: { allows: () => false } }),
        ),
    );
    const end = compose(clear, compose(removeTauntContribution(id), action.removeRestriction(id)));

    return {
        ...initial,
        activation: {
            ...activation,
            onStart(state, host, activation) {
                state = update(state, host, start);
                state = action.cancelForUnit(state, host, "MODE_CHANGED");

                if (skills.ref(activation).get(state)?.lifecycle !== "ACTIVE") {
                    return state;
                }

                return install(state, host, aura, {
                    source: host,
                    scopes: [skills.ref(activation)],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd(state, host) {
                const unit = host.get(state)!;
                state = update(
                    state,
                    host,
                    compose(end, range.setTiles(unit.definition.range.tiles)),
                );
                const current = host.get(state);

                return current?.lifecycle === "ACTIVE"
                    ? action.clearCooldown(
                          state,
                          action.ref(current.action.actions.get("normal-attack")!),
                      )
                    : state;
            },
        },
    };
}
