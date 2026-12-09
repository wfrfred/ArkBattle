import type { State } from "../../../../../core/battle/index.js";
import { completed } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { entered, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { dodge } from "../../../../../core/effects/protection/damage.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Vitality & actions.ActionCapability & skills.SkillCapability;

export type DodgeReaction = (state: State, host: Ref<Host>) => State;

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
    parameters: Pick<Parameters, "talent" | "moduleEvadeChance">,
    afterDodge: DodgeReaction | null,
) {
    const { talent, moduleEvadeChance } = parameters;
    if (talent === null && moduleEvadeChance === 0 && afterDodge === null) {
        return Hooks.empty();
    }

    const evasions: ReturnType<typeof dodge>[] = [];
    if (talent !== null) {
        evasions.push(dodge(talent.evadeChance, ["PHYSICAL"]));
    }
    if (moduleEvadeChance !== 0) {
        evasions.push(dodge(moduleEvadeChance, ["PHYSICAL"]));
    }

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
                          durable: false,
                          expiration: { type: "DEADLINE", tick: state.tick + talent.durationTicks },
                          enabled: true,
                      }).state;
              })();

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

                        return {
                            state: afterDodge === null ? state : afterDodge(state, host),
                            value: undefined,
                        };
                    },
                }),
            );

            for (const evasion of evasions) {
                state = install(state, host, evasion, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }

            return { state, value: undefined };
        },
    });
}
