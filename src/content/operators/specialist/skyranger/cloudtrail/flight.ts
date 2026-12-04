import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { forHost, install, remove, type Effect } from "../../../../../core/effect/index.js";
import { liftoff } from "../../../../../core/effects/liftoff.js";
import { dodge } from "../../../../../core/effects/protection.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    removeAttackContribution,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import * as attack from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Cloudtrail } from "./unit.js";

type Phase = "GROUND" | "TAKEOFF" | "FLIGHT" | "LANDING";

export interface Mode {
    readonly phase: Phase;
    readonly flight: Ref<Effect> | null;
}

const mode = (self: Cloudtrail) => self.skill.state;
const modeRef = (self: Cloudtrail) => ref(self.skill);

export const airborne = (battle: BattleState, host: Ref<Unit>) =>
    forHost(battle, host).some(
        (effect) => effect.definition === liftoff && effect.lifecycle === "ACTIVE",
    );

const transitionTicks = secondsToTicks(1);

export function create(s: Parameters["skill"]) {
    const { ground: groundAttack, flight: airAttack } = attack.create(s);

    function transition(
        start: "TAKEOFF" | "LANDING",
        next: "FLIGHT" | "GROUND",
    ): actions.Definition<object, object, Cloudtrail> {
        const landing = next === "GROUND";
        const attack = landing ? groundAttack : airAttack;

        return {
            id: start.toLowerCase(),
            tags: [],
            period: { type: "FIXED", ticks: transitionTicks },
            applyWay: "NONE",
            initialize: (state) => ({ state, value: {} }),
            prepare: (battle, host) => ({
                state: battle,
                value: mode(host.get(battle)!).phase === start ? {} : null,
            }),
            onTick: (battle, _host, self) =>
                battle.tick >= self.startedAtTick + transitionTicks
                    ? actions.finish(battle, ref(self))
                    : battle,
            onEnd(battle, host) {
                const self = host.get(battle);
                if (self?.lifecycle !== "ACTIVE" || mode(self).phase !== start) {
                    return battle;
                }

                const flight = mode(self).flight;
                battle = skills.setState(battle, modeRef(self), {
                    phase: next,
                    flight: landing ? null : flight,
                });
                battle = update(
                    battle,
                    host,
                    setTiles(landing ? self.definition.range.tiles : s.range),
                );

                if (landing && flight !== null) {
                    battle = remove(battle, flight, "LANDED");
                }

                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE" || mode(current).phase !== next) {
                    return battle;
                }

                return actions.clearCooldown(battle, ref(current.action.actions.get(attack)!));
            },
        };
    }

    const takeoff = transition("TAKEOFF", "FLIGHT");
    const landing = transition("LANDING", "GROUND");

    function switchMode(battle: BattleState, host: Ref<Cloudtrail>, phase: "TAKEOFF" | "LANDING") {
        const self = host.get(battle)!;
        battle = skills.setState(battle, modeRef(self), { ...mode(self), phase });
        battle = update(battle, host, setTiles(s.range));
        battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
        const current = host.get(battle);
        if (current?.lifecycle !== "ACTIVE" || mode(current).phase !== phase) {
            return battle;
        }

        const action = current.action.actions.get(phase === "TAKEOFF" ? takeoff : landing)!;

        return actions.clearCooldown(battle, ref(action));
    }

    const evade = s.type === "S1" ? dodge(s.dodge, ["PHYSICAL"]) : null;
    const afterTakeoff: NonNullable<
        NonNullable<skills.Definition<Mode, object, Cloudtrail>["activation"]>["onStart"]
    > =
        evade === null
            ? (battle) => battle
            : (battle, host, active) =>
                  install(battle, host, evade, {
                      source: host,
                      scopes: [ref(active)],
                      enabled: true,
                      resistable: false,
                      expiration: { type: "INFINITE" },
                  }).state;
    const cost = s.type === "S1" ? 0 : s.cost;
    const skill: skills.Definition<Mode, object, Cloudtrail> = {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: { phase: "GROUND", flight: null } }),
        activation: {
            trigger: s.type === "S1" ? "PASSIVE" : "MANUAL",
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active, skillRef) {
                battle = switchMode(battle, host, "TAKEOFF");
                const self = host.get(battle);
                if (
                    self?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE" ||
                    mode(self).phase !== "TAKEOFF"
                ) {
                    return battle;
                }
                if (mode(self).flight === null) {
                    const started = install(battle, host, liftoff, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        expiration: { type: "INFINITE" },
                    });
                    battle = started.state;
                    const current = host.get(battle);
                    if (
                        current?.lifecycle !== "ACTIVE" ||
                        ref(active).get(battle)?.lifecycle !== "ACTIVE" ||
                        mode(current).phase !== "TAKEOFF"
                    ) {
                        return started.value === null
                            ? battle
                            : remove(battle, started.value, "INTERRUPTED");
                    }

                    battle = skills.setState(battle, modeRef(current), {
                        phase: "TAKEOFF",
                        flight: started.value,
                    });
                }

                battle = update(
                    battle,
                    host,
                    setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier.create({ multiplier: s.attackBonus })],
                    }),
                );

                return afterTakeoff(battle, host, active, skillRef);
            },
            onEnd(battle, host) {
                battle = update(battle, host, removeAttackContribution(s.id));

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? switchMode(battle, host, "LANDING")
                    : battle;
            },
        },
    };

    return {
        skill,
        action: {
            definitions: [groundAttack, airAttack, takeoff, landing],
            select: (battle, self) => ({
                state: battle,
                value: [
                    {
                        GROUND: groundAttack.id,
                        TAKEOFF: takeoff.id,
                        FLIGHT: airAttack.id,
                        LANDING: landing.id,
                    }[mode(self).phase],
                ],
            }),
        } satisfies Pick<Cloudtrail["definition"]["action"], "definitions" | "select">,
    };
}
