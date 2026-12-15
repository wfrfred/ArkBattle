import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceOutput } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, optional, setHook, removeHook, update } from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import { initialChange } from "../../common/card.js";
import type { Talent } from "../../common/parameters/talent.js";
import type { Operator } from "../../common/unit.js";
import { enemies } from "./attack.js";

export function resolveTrait(trait: Blackboard, talents: readonly Talent[]) {
    const y = talents.find((t) => t.key === "10");
    const retained = trait.find((entry) => entry.key.endsWith("[buff].def"));

    return {
        normal: { defense: value(trait, "def"), resistance: value(trait, "magic_resistance") },
        partial: retained
            ? {
                  defense: value(trait, retained.key),
                  resistance: value(trait, retained.key.replace(/def$/, "magic_resistance")),
              }
            : null,
        output: y
            ? {
                  scale: value(y.blackboard, "damage_scale"),
                  limit: value(y.blackboard, "max_valid_stack_cnt"),
              }
            : null,
    };
}

type Trait = ReturnType<typeof resolveTrait>;

const id = "phalanx-caster/defenses";

export function defenses(bonus: Trait["partial"]) {
    return bonus === null
        ? compose(
              vitality.removeContribution("defense", id),
              vitality.removeContribution("resistance", id),
          )
        : compose(
              vitality.setContribution("defense", {
                  id,
                  group: null,
                  value: [modifier({ multiplier: bonus.defense })],
              }),
              vitality.setContribution("resistance", {
                  id,
                  group: null,
                  value: [modifier({ addition: bonus.resistance })],
              }),
          );
}

export function initialDefenses(trait: Trait) {
    return initialChange(id, optional(vitality.hasVitality, defenses(trait.normal)));
}

export function enter(battle: BattleState, host: Ref<Operator>, trait: Trait) {
    battle = update(battle, host, defenses(trait.normal));
    const output = trait.output;
    if (!output) {
        return battle;
    }

    const { limit } = output;

    function count(battle: BattleState) {
        return enemies(battle, host.get(battle)!).take(limit).toArray().length;
    }

    const aura: effects.Definition<{ readonly count: number }, Operator> = {
        id: "phalanx-caster/plx-y",
        group: null,
        initialize: (battle) => ({ count: count(battle) }),
        onEnable(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/damage`,
                    priority: 0,
                    accepts: (_battle, { request }) => request.nature !== "LOSS",
                    invoke(battle, _context, amount) {
                        const stacks = reference.get(battle)?.state.count ?? 0;

                        return { state: battle, value: amount * (1 + stacks * output.scale) };
                    },
                }),
            );
        },
        onTick(battle, self) {
            const current = count(battle);

            return current === self.state.count
                ? battle
                : effects.setState(battle, ref(self), { count: current });
        },
        onDisable: (battle, self) =>
            update(battle, host, removeHook(sourceOutput, `@effect/${self.id}/damage`)),
    };

    return effects.install(battle, host, aura, {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: true,
    }).state;
}
