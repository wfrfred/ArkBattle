import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { roundToEven } from "../../../../../core/common/math.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { replaceIn } from "../../../../../core/common/object.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { createRng } from "../../../../../core/common/rng.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    removeAttackContribution,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { createWithState } from "../../../../common/actions/attack.js";
import { candidates } from "../../attack.js";
import type { create as createNormal } from "./normal.js";
import { releaseVolcano } from "./projectile.js";
import type { Parameters, Volcano } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

export function createAction(parameters: Parameters, skill: Volcano) {
    function sample(battle: BattleState, host: Ref<Eyjafjalla>) {
        const unit = host.get(battle);
        if (unit === undefined) {
            return { state: battle, value: [] };
        }

        const rng = createRng(battle.execution.rngState);
        const targets = rng.sample(candidates(battle, unit, unit.range.tiles), skill.maxTargets);

        return {
            state: replaceIn(battle, ["execution", "rngState"], rng.state()),
            value: targets.map(ref),
        };
    }

    return createWithState<object, { readonly volley: readonly Ref<Unit>[] }, Eyjafjalla>({
        id: "eyjafjalla/volcano",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        timing: (battle, host) => ({
            type: "FIXED",
            // The mode has an empty animation key. Its OnAttack wait expires at the cached period.
            windupTicks: Math.max(1, roundToEven(actions.resolveAttackPeriod(host.get(battle)!))),
            recoveryTicks: 1,
        }),
        select(battle, host) {
            const trigger = sample(battle, host);

            return { state: trigger.state, value: trigger.value.slice(0, 1) };
        },
        prepare(battle, host) {
            const cast = sample(battle, host);

            return { state: cast.state, value: { volley: cast.value } };
        },
        output(battle, host, self) {
            const [primary] = self.state.targets;
            const { volley } = self.state.data;
            // The cast preserves its original input when the independent selector misses it.
            const targets = volley.includes(primary) ? volley : [...volley.slice(0, -1), primary];

            for (const target of targets) {
                battle = releaseVolcano(battle, host, target, parameters);
            }

            return battle;
        },
    });
}

function switchMode(battle: BattleState, host: Ref<Eyjafjalla>, previous: string, next: string) {
    const action = host.get(battle)?.action.actions.get(previous);
    if (action?.execution?.lifecycle === "ACTIVE") {
        battle = actions.cancel(battle, actions.ref(action.execution), "INTERRUPTED");
    }

    const current = host.get(battle)?.action.actions.get(next);

    return current === undefined ? battle : actions.clearCooldown(battle, actions.ref(current));
}

export function createSkill(
    skill: Volcano,
    normal: ReturnType<typeof createNormal>,
    attack: ReturnType<typeof createAction>,
) {
    const key = skill.id;

    return {
        id: key,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: skill.trigger,
            ignoreRestrictions: [],
            requirement: skill.cost,
            cost: skill.cost,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        setAttackContribution({
                            id: key,
                            group: null,
                            value: [modifier.create({ multiplier: skill.attackBonus })],
                        }),
                        compose(
                            actions.setIntervalContribution({
                                id: key,
                                group: null,
                                value: [
                                    modifier.create({
                                        addition: skill.baseAttackTimeDelta * TICKS_PER_SECOND,
                                    }),
                                ],
                            }),
                            setTiles(skill.range),
                        ),
                    ),
                );

                return switchMode(battle, host, normal.id, attack.id);
            },
            onEnd(battle, host) {
                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        removeAttackContribution(key),
                        compose(
                            actions.removeIntervalContribution(key),
                            setTiles(unit.definition.range.tiles),
                        ),
                    ),
                );

                return switchMode(battle, host, attack.id, normal.id);
            },
        },
    } satisfies Definition<object, object, Eyjafjalla>;
}
