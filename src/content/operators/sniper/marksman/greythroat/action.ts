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
} from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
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
    readonly scale: number;
}

const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 5,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 2 }],
    minScale: 0.1,
    maxScale: 1,
};
const s1Timing: AttackSpeedTiming = {
    ...normalTiming,
    triggers: [
        { type: "RELEASE", offsetTicks: 2 },
        { type: "OUTPUT", offsetTicks: 8 },
    ],
};
const s2Timing: AttackSpeedTiming = {
    ...normalTiming,
    triggers: [
        { type: "RELEASE", offsetTicks: 2 },
        { type: "OUTPUT", offsetTicks: 7 },
        { type: "OUTPUT", offsetTicks: 12 },
    ],
};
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
    timing: AttackSpeedTiming,
    scale: number,
) {
    return {
        state: battle,
        value: {
            targets: targets(battle, unit),
            timing: session.inSession ? { ...timing, beginTicks: 0 } : timing,
            data: { scale },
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
            prepare: (battle, host, self) =>
                prepare(battle, host.get(battle)!, self.state, normalTiming, 1),
        },
        enhanced: {
            ...shared,
            hasTarget,
            prepare: (battle, host, self) =>
                prepare(battle, host.get(battle)!, self.state, s1Timing, s.scale),
        },
    });

    return { action: configure(result.action), skill: result.skill };
}

export function createS2() {
    return createPrepared<Session, Volley, Greythroat>({
        ...slot,
        ...callbacks<Volley>(),
        prepare(battle, host, self) {
            const unit = host.get(battle)!;

            return prepare(
                battle,
                unit,
                self.state,
                unit.skill.activation === null ? normalTiming : s2Timing,
                1,
            );
        },
    });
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
