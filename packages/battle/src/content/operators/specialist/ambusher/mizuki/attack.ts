import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { setExecutionState } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    roundHit,
    type PreparedAttackDefinition,
} from "../../../../common/actions/attack.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { strike, timing } from "../attack.js";
import { targets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Mizuki } from "./unit.js";

export interface Selection {
    readonly selected: readonly Ref<Unit & Vitality>[];
    readonly liveCount: number;
}

type Attack = PreparedAttackDefinition<object, Selection, Mizuki>;

export function behavior(
    trauma: Parameters["trauma"],
    durationTicks: number,
    physicalScale: number,
    control: { readonly effect: Definition<object, Unit>; readonly ticks: number } | null,
) {
    const schedule = timing(durationTicks, 16);

    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    timing: schedule,
                    hitType: "PHYSICAL",
                    targets: targets(battle, host.get(battle)!),
                    data: { selected: [], liveCount: 0 },
                },
            };
        },
        onRelease(battle, _host, self) {
            const { round } = self.state;
            const live = round.targets.filter((target) => canReceiveHp(battle, target));
            const selected = topK(
                live,
                trauma.targets,
                (a, b) => a.get(battle)!.vitality.health.hp - b.get(battle)!.vitality.health.hp,
            );

            return setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...round, data: { ...round.data, selected, liveCount: live.length } },
            });
        },
        output(battle, host, self) {
            const execution = ref(self);
            const { round } = self.state;

            for (const target of round.targets) {
                battle = strike(battle, host, self, target, physicalScale);
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    execution.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!round.data.selected.includes(target) || !canReceiveHp(battle, target)) {
                    continue;
                }

                battle = deal(
                    battle,
                    createRequest({
                        attackHit: roundHit(round),
                        source: host,
                        target,
                        applyWay: "NONE",
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power: resolveAttack(battle, source),
                                multiplier: trauma.scale,
                            },
                        },
                    }),
                ).state;

                if (
                    control !== null &&
                    execution.get(battle)?.lifecycle === "ACTIVE" &&
                    host.get(battle)?.lifecycle === "ACTIVE" &&
                    canReceiveHp(battle, target)
                ) {
                    battle = install(battle, target, control.effect, {
                        source: host,
                        scopes: [],
                        resistable: false,
                        durable: false,
                        expiration: { type: "DEADLINE", tick: battle.tick + control.ticks },
                        enabled: true,
                    }).state;
                }
            }

            return battle;
        },
    } satisfies Pick<Attack, "prepare" | "onRelease" | "output">;
}

export function normalBehavior(trauma: Parameters["trauma"]) {
    return behavior(trauma, 43, 1, null);
}

export function createNormal(trauma: Parameters["trauma"]) {
    return createPrepared<object, Selection, Mizuki>({
        ...normalMeleeSlot,
        ...normalBehavior(trauma),
    });
}
