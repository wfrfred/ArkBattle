import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    createWithState,
    faceTarget,
    type State as AttackState,
} from "../../../../common/actions/attack.js";
import { allows } from "../../../../../core/restriction.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";

import { candidates, targets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Greythroat } from "./unit.js";

interface Session {
    readonly inSession: boolean;
}

interface Volley {
    readonly starting: boolean;
    readonly offsets: readonly number[];
    readonly next: number;
    readonly activation: skills.ActivationRef | null;
    readonly scale: number;
}

const timing = {
    type: "ATTACK_SPEED",
    beginTicks: 5,
    durationTicks: 30,
    releaseTicks: 2,
    minScale: 0.1,
    maxScale: 1,
} as const;
const launch = createBolt<Greythroat, { readonly power: number; readonly scale: number }>(
    "projectile_swllow",
    10,
    (battle, host, target, snapshot) => {
        const source = host.get(battle);

        return normalDamage(battle, {
            source: source === undefined ? null : host,
            killer: source === undefined ? null : host,
            target,
            applyWay: "RANGED",
            type: "PHYSICAL",
            power: source === undefined ? snapshot.power : offense.resolveAttack(battle, source),
            multiplier: snapshot.scale,
        }).state;
    },
);

export function create(s: Parameters["skill"]) {
    const activate: (state: BattleState, unit: Greythroat) => ReturnType<typeof skills.activate> =
        s.type === "S1"
            ? (state: BattleState, unit: Greythroat) =>
                  skills.activate(state, ref(unit.skill), null)
            : (state: BattleState) => ({ state, value: null });
    const offsetsFor =
        s.type === "S1"
            ? ({ activation }: { unit: Greythroat; activation: skills.ActivationRef | null }) =>
                  activation === null ? [] : [6]
            : ({ unit }: { unit: Greythroat; activation: skills.ActivationRef | null }) =>
                  unit.skill.activation === null ? [] : [5, 10];
    const scale = s.type === "S1" ? s.scale : 1;
    const attack = createWithState<Session, Volley, Greythroat>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: (_state, _host, action) =>
            action.state.inSession ? { ...timing, beginTicks: 0 } : timing,
        initialize: (state) => ({ state, value: { inSession: false } }),
        prepare: (state) => ({
            state,
            value: { starting: true, offsets: [], next: 0, activation: null, scale: 1 },
        }),
        select: (state, host) => ({ state, value: targets(state, host.get(state)!) }),
        onStart(state, host, self, action) {
            state = actions.setState(state, action, { inSession: true });
            const unit = host.get(state)!;
            const activation = activate(state, unit);
            state = activation.state;
            const current = ref(self).get(state);
            const source = host.get(state);
            if (current?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
                return activation.value === null ? state : skills.finish(state, activation.value);
            }

            state = actions.setExecutionState(state, ref(current), {
                ...current.state,
                data: {
                    starting: false,
                    offsets: offsetsFor({ unit: source, activation: activation.value }),
                    next: 0,
                    activation: activation.value,
                    scale: activation.value !== null ? scale : 1,
                },
            });

            return faceTarget(state, host, current);
        },
        output(state, host, self) {
            return launch(state, host, self.state.targets[0], {
                power: offense.resolveAttack(state, host.get(state)!),
                scale: self.state.data.scale,
            });
        },
        onEnd(state, _host, self, action, end) {
            if (end.type === "CANCELLED") {
                state = actions.setState(state, action, { inSession: false });
            }

            return self.state.data.activation === null
                ? state
                : skills.finish(state, self.state.data.activation);
        },
    });
    const definition: typeof attack = {
        ...attack,
        onTick(state, host, self, action) {
            state = attack.onTick(state, host, self, action);
            const reference = ref(self);

            // The remaining animation release events belong to the same attack,
            // so ACTION SP is recovered only once via the first release hook.
            for (;;) {
                const current = reference.get(state);
                const source = host.get(state);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    source?.lifecycle !== "ACTIVE" ||
                    !current.state.released
                ) {
                    return state;
                }

                const { offsets, next, scale } = current.state.data;
                const offset = offsets[next];
                const at = current.state.timing.releaseAtTick;
                if (
                    offset === undefined ||
                    at === null ||
                    state.tick <
                        at +
                            (offset * current.state.timing.durationTicks) /
                                (current.state.timing.definition.type === "ATTACK_SPEED"
                                    ? current.state.timing.definition.beginTicks +
                                      current.state.timing.definition.durationTicks
                                    : 30)
                ) {
                    return state;
                }

                const progress: AttackState<Volley> = {
                    ...current.state,
                    data: { ...current.state.data, next: next + 1 },
                };
                state = actions.setExecutionState(state, reference, progress);
                state = launch(state, host, current.state.targets[0], {
                    power: offense.resolveAttack(state, source),
                    scale,
                });
            }
        },
    };

    return definition;
}

export function accepts(
    battle: BattleState,
    host: Ref<Greythroat>,
    attack: ReturnType<typeof create>,
) {
    return host.get(battle)!.action.actions.get(attack)!.execution?.state.data.starting === true;
}

export function reset(
    battle: BattleState,
    host: Ref<Greythroat>,
    attack: ReturnType<typeof create>,
) {
    const current = host.get(battle)!;
    const normal = ref(current.action.actions.get(attack)!);
    battle = actions.setState(battle, normal, { inSession: false });

    return actions.clearCooldown(battle, normal);
}

export function configure(attack: ReturnType<typeof create>) {
    return {
        definitions: [attack],
        select(battle: BattleState, self: Greythroat) {
            const current = self.action.actions.get(attack)!;
            if (
                !candidates(battle, self).some(() => true) ||
                !allows(battle, { self, definition: attack }, self.action.restrictions)
            ) {
                if (current.execution === null && current.state.inSession) {
                    battle = actions.setState(battle, ref(current), { inSession: false });
                }

                return { state: battle, value: [] };
            }

            return { state: battle, value: [attack.id] };
        },
    };
}
