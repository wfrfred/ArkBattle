import type { State } from "../../../../../core/battle/index.js";
import { cancel, receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { completed } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { createRng } from "../../../../../core/common/rng.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { compose, entered, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Parameters } from "./parameters.js";
import type { createCounter } from "./action.js";

type Host = Unit & Vitality & actions.ActionCapability & skills.SkillCapability;

function speedBonus(amount: number): Definition<object, Host> {
    const id = "jackie/dodge-speed";

    return {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                actions.setSpeedContribution({
                    id,
                    group: null,
                    value: [modifier.create({ addition: amount })],
                }),
            ),
        onDisable: (state, self) =>
            update(state, self.ref.host, actions.removeSpeedContribution(id)),
    };
}

export function createHooks(
    parameters: Parameters,
    counter: ReturnType<typeof createCounter> | null,
) {
    const { talent, moduleEvadeChance, skill } = parameters;
    if (talent === null && moduleEvadeChance === 0 && skill.type !== "S2") {
        return Hooks.empty();
    }

    const focusedChance =
        skill.type === "S2"
            ? (state: State, host: Ref<Host>) =>
                  host.get(state)?.skill.activation?.lifecycle === "ACTIVE" ? skill.evadeChance : 0
            : () => 0;
    const reward =
        talent === null
            ? (state: State) => state
            : (() => {
                  const speed = speedBonus(talent.attackSpeed);

                  return (state: State, host: Ref<Host>) =>
                      install(state, host, speed, {
                          source: host,
                          scopes: [],
                          resistable: false,
                          expiration: { type: "DEADLINE", tick: state.tick + talent.durationTicks },
                          enabled: true,
                      }).state;
              })();

    const counterAttack =
        counter === null
            ? (state: State) => state
            : (state: State, host: Ref<Host>) => {
                  const unit = host.get(state);
                  if (unit?.skill.activation?.lifecycle !== "ACTIVE") {
                      return state;
                  }

                  return actions.start(state, ref(unit.action.actions.get(counter)!)).state;
              };

    return Hooks.empty().set(entered, {
        id: "jackie/dodge",
        priority: 0,
        invoke(state, unit) {
            if (!hasVitality(unit) || !actions.hasAction(unit) || !skills.hasSkill(unit)) {
                return { state, value: undefined };
            }

            const host = ref(unit);
            state = update(
                state,
                host,
                compose(
                    setHook(receiving, {
                        id: "jackie/physical-dodge",
                        priority: 0,
                        accepts: (_state, context, pending) =>
                            context.type === "DAMAGE" &&
                            context.request.nature !== "LOSS" &&
                            context.calculated.type === "PHYSICAL" &&
                            pending.type !== "CANCELLED",
                        invoke(state, context, pending) {
                            const rng = createRng(state.execution.rngState);

                            for (const chance of [
                                talent?.evadeChance ?? 0,
                                moduleEvadeChance,
                                focusedChance(state, host),
                            ]) {
                                if (chance > 0 && rng.chance(chance)) {
                                    const result = cancel(pending, "MISS", context.forbidden);
                                    if (result.type === "CANCELLED") {
                                        return {
                                            state: replaceIn(
                                                state,
                                                ["execution", "rngState"],
                                                rng.state(),
                                            ),
                                            value: result,
                                        };
                                    }
                                }
                            }

                            return {
                                state: replaceIn(state, ["execution", "rngState"], rng.state()),
                                value: pending,
                            };
                        },
                    }),
                    setHook(completed, {
                        id: "jackie/after-dodge",
                        priority: 0,
                        accepts: (_state, { request, outcome }) =>
                            request.target === host &&
                            outcome.type === "CANCELLED" &&
                            outcome.received.type === "CANCELLED" &&
                            outcome.received.reason === "MISS",
                        invoke(state) {
                            state = reward(state, host);

                            return { state: counterAttack(state, host), value: undefined };
                        },
                    }),
                ),
            );

            return { state, value: undefined };
        },
    });
}
