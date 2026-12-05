import { update } from "../../unit/operations.js";
import { TICKS_PER_SECOND } from "../../tick.js";
import { assertPositiveSafeInteger } from "../../common/assert.js";
import type { State as BattleState } from "../../battle/state.js";
import { blockSkillActivation, blockSpRecovery } from "../abnormal/skill-restrictions.js";
import * as modifier from "../../common/modifier.js";
import * as effects from "../../effect/operations.js";
import * as units from "../../unit/query.js";
import { modify } from "../../unit/capability/skill/sp.js";
import {
    hasOffense,
    setAttackContribution,
    removeAttackContribution,
} from "../../unit/capability/offense/capability.js";
import { hasSkill } from "../../unit/capability/skill/capability.js";
import { Type } from "../../unit/capability/elemental/capability.js";
import { hurt } from "./damage.js";
import {
    create,
    availableHost,
    ref,
    type Definition,
    type Burst,
    type State,
} from "../../unit/capability/elemental/burst.js";

export interface SpDrainParameters {
    readonly durationTicks: number;
    readonly damagePerSecond: number;
    readonly spDrainPerSecond: number;
}

export interface AttackReductionParameters {
    readonly durationTicks: number;
    readonly damagePerSecond: number;
    readonly attackReductionRatio: number;
    readonly attackReductionDurationTicks: number;
}

interface ClockState extends State {
    readonly elapsedTicks: number;
}

function advanceClock(
    battle: BattleState,
    self: Burst<ClockState>,
    elapsedTicks: number,
): BattleState {
    return effects.setState(battle, ref(self), { ...self.state, elapsedTicks });
}

export function createSpDrain(parameters: SpDrainParameters): Definition<ClockState> {
    return create<ClockState>({
        id: "elemental/necrosis/sp-drain",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NECROSIS, elapsedTicks: 0 }),
        onInstall(battle, self) {
            const reference = ref(self);
            const scopes = [reference];

            for (const control of [blockSkillActivation, blockSpRecovery]) {
                if (availableHost(battle, reference) === undefined) {
                    return battle;
                }

                battle = effects.install(battle, self.ref.host, control, {
                    source: null,
                    scopes,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }

            return battle;
        },
        onTick(battle, self) {
            const reference = ref(self);
            const elapsedTicks = self.state.elapsedTicks + 1;
            battle = advanceClock(battle, self, elapsedTicks);

            if (elapsedTicks % TICKS_PER_SECOND !== 0) {
                return battle;
            }

            const host = self.ref.host.get(battle)!;
            if (hasSkill(host)) {
                battle = modify(battle, units.ref(host), -parameters.spDrainPerSecond, false).state;
            }

            const unit = availableHost(battle, reference);

            return unit === undefined
                ? battle
                : hurt(battle, unit, "ARTS", parameters.damagePerSecond, "BUFF", false);
        },
    });
}

export function createAttackReduction(
    parameters: AttackReductionParameters,
): Definition<ClockState> {
    assertPositiveSafeInteger(
        parameters.attackReductionDurationTicks,
        "necrosis attack reduction duration",
    );

    function updateAttack(
        battle: BattleState,
        self: Burst<ClockState>,
        elapsedTicks: number | null,
    ): BattleState {
        const unit = self.ref.host.get(battle)!;
        if (!hasOffense(unit)) {
            return battle;
        }

        const id = `@effect/${self.id}/attack`;
        if (elapsedTicks === null || elapsedTicks >= parameters.attackReductionDurationTicks) {
            return update(battle, units.ref(unit), removeAttackContribution(id));
        }

        const scaler =
            1 -
            parameters.attackReductionRatio *
                (1 - elapsedTicks / parameters.attackReductionDurationTicks);

        return update(
            battle,
            units.ref(unit),
            setAttackContribution({
                id,
                group: null,
                value: [modifier.create({ finalScaler: scaler })],
            }),
        );
    }

    return create<ClockState>({
        id: "elemental/necrosis/attack-reduction",
        durationTicks: parameters.durationTicks,
        initialize: () => ({ type: Type.NECROSIS, elapsedTicks: 0 }),
        onEnable: (battle, self) =>
            updateAttack(
                battle,
                self,
                self.state.elapsedTicks >= parameters.attackReductionDurationTicks
                    ? null
                    : Math.floor(self.state.elapsedTicks / TICKS_PER_SECOND) * TICKS_PER_SECOND,
            ),
        onDisable: (battle, self) => updateAttack(battle, self, null),
        onTick(battle, self) {
            const reference = ref(self);
            const elapsedTicks = self.state.elapsedTicks + 1;
            battle = advanceClock(battle, self, elapsedTicks);
            const pulse = elapsedTicks % TICKS_PER_SECOND === 0;
            if (pulse) {
                battle = hurt(
                    battle,
                    self.ref.host.get(battle)!,
                    "ELEMENTAL",
                    parameters.damagePerSecond,
                    "BUFF",
                    false,
                );
            }

            const wasReducingAttack =
                self.state.elapsedTicks < parameters.attackReductionDurationTicks;
            const reachedReductionEnd = elapsedTicks >= parameters.attackReductionDurationTicks;
            if (!wasReducingAttack || (!pulse && !reachedReductionEnd)) {
                return battle;
            }
            if (pulse && availableHost(battle, reference) === undefined) {
                return battle;
            }

            return updateAttack(battle, self, elapsedTicks);
        },
    });
}
