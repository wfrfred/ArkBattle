import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import {
    createPrepared,
    faceTarget,
    type Attack,
    type PreparedDefinition,
    type State as AttackState,
} from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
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
    readonly offsets: readonly number[];
    readonly next: number;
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
const slot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: { inSession: false } }),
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

function hasTarget(battle: BattleState, unit: Greythroat): boolean {
    return candidates(battle, unit).some(() => true);
}

function prepare(
    battle: BattleState,
    unit: Greythroat,
    session: Session,
    offsets: readonly number[],
    scale: number,
) {
    return {
        state: battle,
        value: {
            targets: targets(battle, unit),
            timing: session.inSession ? { ...timing, beginTicks: 0 } : timing,
            data: { offsets, next: 0, scale },
        },
    };
}

function callbacks<E extends Volley>(): Pick<
    PreparedDefinition<Session, E, Greythroat>,
    "onStart" | "output" | "onEnd"
> {
    return {
        onStart(battle, host, self, action) {
            battle = actions.setState(battle, action, { inSession: true });

            return faceTarget(battle, host, self);
        },
        output(battle, host, self) {
            return launch(battle, host, self.state.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                scale: self.state.data.scale,
            });
        },
        onEnd(battle, _host, _self, action, end) {
            return end.type === "CANCELLED"
                ? actions.setState(battle, action, { inSession: false })
                : battle;
        },
    };
}

export function createS1(s: Extract<Parameters["skill"], { type: "S1" }>) {
    const shared = callbacks<replacement.Round<Volley>>();
    const result = replacement.create<Session, Volley, Greythroat>({
        ...slot,
        skill: s,
        normal: {
            ...shared,
            prepare: (battle, host, self) => prepare(battle, host.get(battle)!, self.state, [], 1),
        },
        enhanced: {
            ...shared,
            hasTarget,
            prepare: (battle, host, self) =>
                prepare(battle, host.get(battle)!, self.state, [6], s.scale),
        },
    });

    return { action: configure(withVolleyTicks(result.action)), skill: result.skill };
}

export function createS2() {
    return withVolleyTicks(
        createPrepared<Session, Volley, Greythroat>({
            ...slot,
            ...callbacks<Volley>(),
            prepare(battle, host, self) {
                const unit = host.get(battle)!;

                return prepare(
                    battle,
                    unit,
                    self.state,
                    unit.skill.activation === null ? [] : [5, 10],
                    1,
                );
            },
        }),
    );
}

function withVolleyTicks<E extends Volley>(
    attack: Attack<Session, E, Greythroat>,
): Attack<Session, E, Greythroat> {
    return {
        ...attack,
        onTick(battle, host, self, action) {
            battle = attack.onTick(battle, host, self, action);
            const reference = ref(self);

            // The remaining animation release events belong to the same attack,
            // so ACTION SP is recovered only once via the first release hook.
            for (;;) {
                const current = reference.get(battle);
                const source = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    source?.lifecycle !== "ACTIVE" ||
                    !current.state.released
                ) {
                    return battle;
                }

                const { offsets, next, scale } = current.state.data;
                const offset = offsets[next];
                const at = current.state.timing.releaseAtTick;
                if (
                    offset === undefined ||
                    at === null ||
                    battle.tick <
                        at +
                            (offset * current.state.timing.durationTicks) /
                                (current.state.timing.definition.type === "ATTACK_SPEED"
                                    ? current.state.timing.definition.beginTicks +
                                      current.state.timing.definition.durationTicks
                                    : 30)
                ) {
                    return battle;
                }

                const progress: AttackState<E> = {
                    ...current.state,
                    data: { ...current.state.data, next: next + 1 },
                };
                battle = actions.setExecutionState(battle, reference, progress);
                battle = launch(battle, host, current.state.targets[0], {
                    power: offense.resolveAttack(battle, source),
                    scale,
                });
            }
        },
    };
}

export function reset(
    battle: BattleState,
    host: Ref<Greythroat>,
    attack: ReturnType<typeof createS2>,
) {
    const current = host.get(battle)!;
    const normal = ref(current.action.actions.get(attack)!);
    battle = actions.setState(battle, normal, { inSession: false });

    return actions.clearCooldown(battle, normal);
}

export function configure<E extends Volley>(attack: Attack<Session, E, Greythroat>) {
    return {
        definitions: [attack],
        select(battle: BattleState, self: Greythroat) {
            const current = self.action.actions.get(attack)!;
            if (
                !hasTarget(battle, self) ||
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
