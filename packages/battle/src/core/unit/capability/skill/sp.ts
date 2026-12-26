import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
    assertSafeInteger,
} from "../../../common/assert.js";
import type { Ref } from "../../../common/ref.js";
import type { Result, State as BattleState } from "../../../battle/state.js";
import { TICKS_PER_SECOND } from "../../../tick.js";
import type { Unit } from "../../unit.js";
import * as units from "../../query.js";
import * as contribution from "../../../common/contribution.js";
import * as attribute from "../../attribute.js";
import { hasVitality } from "../vitality/capability.js";
import { isAlive } from "../vitality/query.js";
import type { Skill } from "./capability.js";
import { replace as replaceUnits } from "../../operations.js";
import { dispatch, spRecovered, spPaid, spModified } from "./hook.js";
import { allows } from "../../../restriction.js";
import { createChange, type Change } from "../../change.js";
import { replaceIn } from "../../../common/object.js";

export type Source = "TIME" | "ACTION" | "HIT" | "EXTERNAL";

export type Input = attribute.Input<Unit & Skill>;

export type Parameter = "cost" | "recoverySpeed" | "recoveryMultiplier";

export type Recovery =
    | { readonly type: "TIME" }
    | { readonly type: "ACTION" | "HIT"; readonly amount: number }
    | { readonly type: "NONE" };

interface BaseDefinition {
    readonly initial: number;
    readonly recovery: Recovery;
    readonly recoverySpeed: attribute.Definition;
    readonly recoveryMultiplier: attribute.Definition;
}

export interface ChargedDefinition extends BaseDefinition {
    readonly cost: attribute.Definition;
    readonly maxCharges: number;
    readonly capacity?: never;
}

export interface PoolDefinition extends BaseDefinition {
    readonly capacity: number;
    readonly cost?: never;
    readonly maxCharges?: never;
}

export type Definition = ChargedDefinition | PoolDefinition;

export interface Timer {
    readonly periodTicks: number;
    readonly remainingTicks: number;
}

export interface State {
    readonly value: number;
    readonly recovery: Timer | null;
    readonly cost: attribute.State<Input> | null;
    readonly recoverySpeed: attribute.State<Input>;
    readonly recoveryMultiplier: attribute.State<Input>;
}

type WithSp = Unit &
    Skill & {
        readonly skill: {
            readonly sp: State;
            readonly definition: { readonly sp: Definition };
        };
    };

export function hasSp<U extends Unit & Skill>(self: U): self is U & WithSp {
    return self.skill.sp !== null;
}

export interface Recovered {
    readonly source: Source;
    readonly amount: number;
    readonly previous: number;
    readonly current: number;
}

export interface Paid {
    readonly amount: number;
    readonly previous: number;
    readonly current: number;
}

export interface Modified {
    readonly delta: number;
    readonly amount: number;
    readonly forced: boolean;
    readonly previous: number;
    readonly current: number;
}

export type Outcome =
    | { readonly type: "APPLIED"; readonly amount: number }
    | {
          readonly type: "REJECTED";
          readonly reason:
              "UNAVAILABLE" | "NO_SP" | "RULE" | "WRONG_SOURCE" | "FULL" | "INSUFFICIENT_SP";
      };

function changeParameter(
    key: Parameter,
    change: (
        state: attribute.State<Input>,
        definition: attribute.Definition,
    ) => attribute.State<Input>,
): Change<Unit & Skill> {
    return createChange<Unit & Skill>((self) => {
        if (!hasSp(self)) {
            return self;
        }

        const parameter = self.skill.definition.sp[key];
        const sp = self.skill.sp;
        const current = sp[key];
        if (current === null || parameter === undefined) {
            return self;
        }

        const updated = change(current, parameter);

        return updated === current
            ? self
            : { ...self, skill: { ...self.skill, sp: { ...sp, [key]: updated } } };
    });
}

export function setContribution(
    key: Parameter,
    entry: contribution.Contribution<Input>,
): Change<Unit & Skill> {
    return changeParameter(key, (state) => attribute.setContribution(state, entry));
}

export function removeContribution(key: Parameter, id: string): Change<Unit & Skill> {
    return changeParameter(key, (state) => attribute.removeContribution(state, id));
}

export function setRange(key: Parameter, range: attribute.Range): Change<Unit & Skill> {
    return changeParameter(key, (state, definition) =>
        attribute.setRange(definition, state, range),
    );
}

export function clearRange(key: Parameter): Change<Unit & Skill> {
    return changeParameter(key, (state, definition) => attribute.clearRange(definition, state));
}

function capacity(cost: number, maxCharges: number): number {
    const value = cost * maxCharges;
    assertPositiveSafeInteger(value, "skill SP capacity");

    return value;
}

export function validateDefinition(definition: Definition): void {
    assertNonnegativeSafeInteger(definition.initial, "skill initial SP");
    let maximum: number;
    if (definition.capacity !== undefined) {
        if ("cost" in definition || "maxCharges" in definition) {
            throw new TypeError("fixed SP pools cannot define charges");
        }

        assertNonnegativeSafeInteger(definition.capacity, "skill SP capacity");
        maximum = definition.capacity;
    } else {
        assertPositiveSafeInteger(definition.cost.default, "skill SP cost");
        assertPositiveSafeInteger(definition.maxCharges, "skill maximum charges");
        maximum = capacity(definition.cost.default, definition.maxCharges);
    }

    if (definition.initial > maximum) {
        throw new RangeError("skill initial SP exceeds capacity");
    }

    const recovery = definition.recovery;
    if (recovery.type === "ACTION" || recovery.type === "HIT") {
        assertNonnegativeSafeInteger(recovery.amount, "skill SP recovery amount");
    }
}

export function initialize(definition: Definition): State {
    const recoverySpeed = attribute.initialize(definition.recoverySpeed);
    const recoveryMultiplier = attribute.initialize(definition.recoveryMultiplier);
    const rate =
        attribute.resolve(definition.recoverySpeed, recoverySpeed) *
        attribute.resolve(definition.recoveryMultiplier, recoveryMultiplier);
    const periodTicks = rate > 0 ? TICKS_PER_SECOND / rate : null;

    return {
        value: definition.initial,
        cost: definition.cost === undefined ? null : attribute.initialize<Input>(definition.cost),
        recovery:
            definition.recovery.type === "TIME" && periodTicks !== null
                ? { periodTicks, remainingTicks: periodTicks }
                : null,
        recoverySpeed,
        recoveryMultiplier,
    };
}

export function resolveCost(battle: BattleState, self: Unit & Skill): number {
    const definition = self.skill.definition.sp?.cost;
    if (definition === undefined) {
        return 0;
    }

    const value = attribute.resolve(definition, self.skill.sp!.cost!, battle, self);
    const cost = Math.max(1, Math.ceil(value));
    assertPositiveSafeInteger(cost, "skill SP cost");

    return cost;
}

export function resolveCapacity(battle: BattleState, self: Unit & Skill): number {
    const definition = self.skill.definition.sp;
    if (definition === null) {
        return 0;
    }

    return definition.capacity ?? capacity(resolveCost(battle, self), definition.maxCharges);
}

export function resolveRecoverySpeed(battle: BattleState, self: WithSp): number {
    return resolve(battle, self, "recoverySpeed");
}

export function resolveRecoveryMultiplier(battle: BattleState, self: WithSp): number {
    return resolve(battle, self, "recoveryMultiplier");
}

export function recover(
    battle: BattleState,
    ref: Ref<Unit & Skill>,
    source: Source,
    amount: number | null,
): Result<Outcome> {
    if (amount !== null) {
        assertNonnegativeSafeInteger(amount, "skill SP recovery amount");
    }

    const self = ref.get(battle);
    if (self === undefined) {
        return rejected(battle, "UNAVAILABLE");
    }

    if (!available(self)) {
        return rejected(battle, "UNAVAILABLE");
    }

    if (!hasSp(self)) {
        return rejected(battle, "NO_SP");
    }

    const state = self.skill.sp;
    const definition = self.skill.definition.sp;
    if (source !== "EXTERNAL" && definition.recovery.type !== source) {
        return rejected(battle, "WRONG_SOURCE");
    }
    if (!allowsRecovery(battle, self, source)) {
        return rejected(battle, "RULE");
    }

    const requested =
        amount ??
        ((source === "ACTION" || source === "HIT") && definition.recovery.type === source
            ? definition.recovery.amount
            : 1);
    const capacity = resolveCapacity(battle, self);
    const gained = Math.min(requested, Math.max(0, capacity - state.value));
    if (gained === 0 && requested !== 0) {
        return rejected(battle, "FULL");
    }
    if (gained === 0) {
        return applied(battle, 0);
    }

    const event: Recovered = {
        source,
        amount: gained,
        previous: state.value,
        current: state.value + gained,
    };
    battle = replaceUnits(battle, [replaceIn(self, ["skill", "sp", "value"], event.current)]);

    return applied(dispatch(battle, units.ref(self), spRecovered, event), gained);
}

export function pay(battle: BattleState, ref: Ref<Unit & Skill>, amount: number): Result<Outcome> {
    assertNonnegativeSafeInteger(amount, "skill SP payment amount");

    const self = ref.get(battle);
    if (self === undefined) {
        return rejected(battle, "UNAVAILABLE");
    }

    if (!available(self)) {
        return rejected(battle, "UNAVAILABLE");
    }

    if (!hasSp(self)) {
        return rejected(battle, "NO_SP");
    }

    const state = self.skill.sp;
    if (state.value < amount) {
        return rejected(battle, "INSUFFICIENT_SP");
    }

    const event: Paid = {
        amount,
        previous: state.value,
        current: state.value - amount,
    };
    battle = replaceUnits(battle, [replaceIn(self, ["skill", "sp", "value"], event.current)]);

    return applied(dispatch(battle, units.ref(self), spPaid, event), amount);
}

export function modify(
    battle: BattleState,
    ref: Ref<Unit & Skill>,
    delta: number,
    forced: boolean,
): Result<Outcome> {
    assertSafeInteger(delta, "skill SP modification");

    const self = ref.get(battle);
    if (self === undefined) {
        return rejected(battle, "UNAVAILABLE");
    }

    if (!available(self)) {
        return rejected(battle, "UNAVAILABLE");
    }

    if (!hasSp(self)) {
        return rejected(battle, "NO_SP");
    }

    const state = self.skill.sp;
    if (delta > 0 && !forced && !allowsRecovery(battle, self, "EXTERNAL")) {
        return rejected(battle, "RULE");
    }

    const amount =
        delta > 0
            ? Math.min(delta, Math.max(0, resolveCapacity(battle, self) - state.value))
            : Math.max(delta, -state.value);
    if (amount === 0) {
        return applied(battle, 0);
    }

    const current = state.value + amount;
    const event: Modified = { delta, amount, forced, previous: state.value, current };
    battle = replaceUnits(battle, [replaceIn(self, ["skill", "sp", "value"], current)]);

    return applied(dispatch(battle, units.ref(self), spModified, event), amount);
}

export function resetRecovery(battle: BattleState, ref: Ref<Unit & Skill>): BattleState {
    const self = ref.get(battle);
    if (
        self === undefined ||
        !available(self) ||
        !hasSp(self) ||
        self.skill.definition.sp.recovery.type !== "TIME"
    ) {
        return battle;
    }

    const rate = resolveRecoverySpeed(battle, self) * resolveRecoveryMultiplier(battle, self);
    const previous = self.skill.sp.recovery;
    const periodTicks = rate > 0 ? TICKS_PER_SECOND / rate : null;
    if (
        periodTicks === null
            ? previous === null
            : previous?.periodTicks === periodTicks && previous.remainingTicks === periodTicks
    ) {
        return battle;
    }

    const recovery = periodTicks === null ? null : { periodTicks, remainingTicks: periodTicks };

    return replaceUnits(battle, [replaceIn(self, ["skill", "sp", "recovery"], recovery)]);
}

export function advance(battle: BattleState, ref: Ref<Unit & Skill>): BattleState {
    const self = ref.get(battle);
    if (self === undefined) {
        return battle;
    }
    if (self.lifecycle !== "ACTIVE" || !hasSp(self)) {
        return battle;
    }

    const state = self.skill.sp;
    const definition = self.skill.definition.sp;
    if (definition.recovery.type !== "TIME") {
        return battle;
    }

    const rate = resolveRecoverySpeed(battle, self) * resolveRecoveryMultiplier(battle, self);
    const previous = state.recovery;
    let recovery: Timer | null = null;
    let pulses = 0;

    if (rate > 0) {
        const periodTicks = TICKS_PER_SECOND / rate;
        let remainingTicks =
            previous === null
                ? periodTicks
                : Math.max(0, periodTicks - (previous.periodTicks - previous.remainingTicks));

        const capacity = resolveCapacity(battle, self);
        if (
            previous !== null &&
            available(self) &&
            state.value < capacity &&
            allowsRecovery(battle, self, "TIME")
        ) {
            remainingTicks -= 1;

            if (remainingTicks <= 1e-8) {
                const duePulses = Math.floor((-remainingTicks + 1e-8) / periodTicks) + 1;
                const capacityRemaining = capacity - state.value;
                pulses = Math.min(duePulses, capacityRemaining);
                remainingTicks =
                    pulses === capacityRemaining
                        ? periodTicks
                        : Math.max(0, remainingTicks + pulses * periodTicks);
            }
        }

        recovery =
            previous !== null &&
            previous.periodTicks === periodTicks &&
            previous.remainingTicks === remainingTicks
                ? previous
                : { periodTicks, remainingTicks };
    }

    if (recovery !== previous) {
        battle = replaceUnits(battle, [replaceIn(self, ["skill", "sp", "recovery"], recovery)]);
    }

    return pulses === 0 ? battle : recover(battle, ref, "TIME", pulses).state;
}

function resolve(
    battle: BattleState,
    self: WithSp,
    key: "recoverySpeed" | "recoveryMultiplier",
): number {
    return attribute.resolve(self.skill.definition.sp[key], self.skill.sp[key], battle, self);
}

function allowsRecovery(battle: BattleState, self: Unit & Skill, source: Source): boolean {
    return allows(battle, { self, source }, self.skill.recoveryRestrictions);
}

function available(self: Unit): boolean {
    return self.lifecycle === "ACTIVE" && (!hasVitality(self) || isAlive(self));
}
function applied(state: BattleState, amount: number): Result<Outcome> {
    return { state, value: { type: "APPLIED", amount } };
}
function rejected(
    state: BattleState,
    reason: Extract<Outcome, { readonly type: "REJECTED" }>["reason"],
): Result<Outcome> {
    return { state, value: { type: "REJECTED", reason } };
}
