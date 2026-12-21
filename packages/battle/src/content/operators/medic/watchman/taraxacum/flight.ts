import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install, remove, type Effect } from "../../../../../core/effect/index.js";
import { liftoff } from "../../../../../core/effects/liftoff.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, update, type Change } from "../../../../../core/unit/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resetAttack, type Attack } from "../../../../common/actions/attack.js";
import { reportAction } from "../../../../common/actions/event.js";
import type { Parameters } from "./parameters.js";
import type { Taraxacum } from "./unit.js";

type Phase = "GROUND" | "TAKEOFF" | "FLIGHT" | "LANDING";

export interface Mode {
    readonly phase: Phase;
    readonly flight: Ref<Effect> | null;
}

const durationTicks = secondsToTicks(1);

export function createFlight(
    s: Parameters["skill"],
    ground: Attack<object, object, Taraxacum>,
    air: Attack<object, object, Taraxacum>,
    bonus: Change<Taraxacum>,
    clearBonus: Change<Taraxacum>,
) {
    function switchMode(battle: BattleState, host: Ref<Taraxacum>, phase: Phase, id: string) {
        const self = host.get(battle);
        if (self?.lifecycle !== "ACTIVE") {
            return battle;
        }

        battle = skills.setState(battle, ref(self.skill), { ...self.skill.state, phase });

        return resetAttack(battle, host, id);
    }

    function transition(
        phase: "TAKEOFF" | "LANDING",
        next: "FLIGHT" | "GROUND",
        id: string,
    ): actions.Definition<object, object, Taraxacum> {
        return {
            id,
            normalAttack: false,
            applyWay: "NONE",
            period: { type: "FIXED", ticks: durationTicks },
            initialize: (state) => ({ state, value: {} }),
            prepare: (state, host) => ({
                state,
                value: host.get(state)!.skill.state.phase === phase ? {} : null,
            }),
            onStart(battle, host, execution) {
                battle = reportAction(battle, execution, 1, s.id);
                const self = host.get(battle)!;
                if (phase !== "TAKEOFF" || self.skill.state.flight !== null) {
                    return battle;
                }

                const installed = install(battle, host, liftoff, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    enabled: true,
                    expiration: { type: "INFINITE" },
                });
                battle = installed.state;
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(execution).get(battle)?.lifecycle !== "ACTIVE" ||
                    current.skill.state.phase !== phase
                ) {
                    return installed.value === null ? battle : remove(battle, installed.value);
                }

                return skills.setState(battle, ref(current.skill), {
                    phase,
                    flight: installed.value,
                });
            },
            onTick: (battle, _host, execution) =>
                battle.tick >= execution.startedAtTick + durationTicks
                    ? actions.finish(battle, ref(execution))
                    : battle,
            onEnd(battle, host) {
                const self = host.get(battle);
                if (self?.lifecycle !== "ACTIVE" || self.skill.state.phase !== phase) {
                    return battle;
                }

                const flight = self.skill.state.flight;
                battle = skills.setState(battle, ref(self.skill), {
                    phase: next,
                    flight: next === "GROUND" ? null : flight,
                });

                if (next === "GROUND" && flight !== null) {
                    battle = remove(battle, flight, "LANDED");
                }

                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE" || current.skill.state.phase !== next) {
                    return battle;
                }

                return actions.clearCooldown(
                    battle,
                    ref(current.action.actions.get(next === "GROUND" ? ground.id : air.id)!),
                );
            },
        };
    }

    const takeoff = transition("TAKEOFF", "FLIGHT", "taraxacum/takeoff");
    const landing = transition("LANDING", "GROUND", "taraxacum/landing");
    const skill: skills.Definition<Mode, object, Taraxacum> = {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: { phase: "GROUND", flight: null } }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, activation) {
                battle = switchMode(battle, host, "TAKEOFF", takeoff.id);
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(activation).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                return update(battle, host, bonus);
            },
            onEnd(battle, host) {
                battle = update(battle, host, clearBonus);

                return switchMode(battle, host, "LANDING", landing.id);
            },
        },
    };

    return {
        skill,
        action: {
            definitions: [ground, air, takeoff, landing],
            select: (state, self) => ({
                state,
                value: [
                    {
                        GROUND: ground.id,
                        TAKEOFF: takeoff.id,
                        FLIGHT: air.id,
                        LANDING: landing.id,
                    }[self.skill.state.phase],
                ],
            }),
        } satisfies Pick<Taraxacum["definition"]["action"], "definitions" | "select">,
    };
}
