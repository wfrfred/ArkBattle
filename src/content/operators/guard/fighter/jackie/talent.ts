import type { State } from "../../../../../core/battle/index.js";
import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { completed } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { compose, entered, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { physicalEvasion } from "../evasion.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Vitality & actions.ActionCapability & skills.SkillCapability;

export interface DodgeContribution {
    readonly evasion: (host: Ref<Host>) => ReceivingHook;
    readonly afterDodge: (state: State, host: Ref<Host>) => State;
}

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
    focus: DodgeContribution | null,
) {
    const { talent, moduleEvadeChance } = parameters;
    if (talent === null && moduleEvadeChance === 0 && focus === null) {
        return Hooks.empty();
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
            const evasions: ReceivingHook[] = [];
            if (talent !== null) {
                evasions.push(physicalEvasion("jackie/talent-evasion", talent.evadeChance));
            }
            if (moduleEvadeChance !== 0) {
                evasions.push(physicalEvasion("fighter/module-evasion", moduleEvadeChance));
            }
            if (focus !== null) {
                evasions.push(focus.evasion(host));
            }

            state = update(
                state,
                host,
                compose(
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
                                state: focus === null ? state : focus.afterDodge(state, host),
                                value: undefined,
                            };
                        },
                    }),
                    ...evasions.map((evasion) => setHook(receiving, evasion)),
                ),
            );

            return { state, value: undefined };
        },
    });
}
