import type { State as BattleState } from "../../../../../core/battle/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { bind } from "../../../../../core/lifetime/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { output } from "../action.js";
import { recipients, latest, type Target } from "../targeting.js";
import { slot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { attachment } from "./talent.js";
import type { Papyrus } from "./unit.js";

interface Focus {
    readonly anchor: Ref<Target> | null;
}

function availableAnchors(battle: BattleState, source: Papyrus) {
    return recipients(battle, source)
        .filter(targeting.inLayers(["GROUND"]))
        .filter(
            targeting.inRange(
                source.position,
                fromTiles(source.range.tiles, source.occupancy.direction),
            ),
        )
        .filter((target) => target.ref !== source.ref);
}

function anchor(battle: BattleState, source: Papyrus) {
    return (
        topK(
            availableAnchors(battle, source),
            1,
            chain(
                (left: Target, right: Target) =>
                    resolveMaxHp(right.definition.vitality, right.vitality) -
                    resolveMaxHp(left.definition.vitality, left.vitality),
                latest,
            ),
        ).map(ref)[0] ?? null
    );
}

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: Pick<actions.Definition, "id">,
) {
    const attack = createPrepared<Focus, object, Papyrus>({
        ...slot,
        id: "papyrus/focused-healing",
        initialize: (battle) => ({ state: battle, value: { anchor: null } }),
        prepare(battle, host, self) {
            const unit = host.get(battle)!;
            const locked = self.state.anchor;
            const durationTicks = Math.max(1, roundToEven(actions.resolveAttackPeriod(unit)));
            const target =
                locked === null
                    ? undefined
                    : availableAnchors(battle, unit).find((candidate) => candidate.ref === locked);

            return {
                state: battle,
                value:
                    target === undefined
                        ? null
                        : {
                              hitType: null,
                              targets: [ref(target)],
                              timing: {
                                  type: "FIXED",
                                  durationTicks,
                                  triggers: [
                                      { type: "RELEASE", offsetTicks: Math.min(20, durationTicks) },
                                  ],
                              },
                              data: {},
                          },
            };
        },
        output: output<Focus, object, Papyrus>({
            projectileId: "papyrus/focused-healing-chain",
            chain: {
                ...parameters.chain,
                maxTargets: parameters.chain.maxTargets + skill.extraTargets,
            },
            healingScale: 1,
            attach: attachment(parameters.talent, 1),
        }),
    });
    const bonus = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.intervalDeltaTicks })],
        }),
    );

    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => anchor(battle, host.get(battle)!) !== null,
            initialize: (battle, host) => ({
                state: { anchor: anchor(battle, host.get(battle)!) },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const reference = ref(self);
                const target = self.state.anchor;
                if (target === null) {
                    return skills.cancel(battle, reference, "NO_TARGET");
                }

                const bound = bind(battle, reference, target);
                if (!bound.value) {
                    return skills.cancel(bound.state, reference, "DEPENDENCY");
                }

                battle = resetAttack(bound.state, host, attack);
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    reference.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = actions.setState(battle, ref(current.action.actions.get(attack)!), {
                    anchor: target,
                });

                return update(battle, host, bonus);
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normal);
                const current = host.get(battle);
                if (current === undefined) {
                    return battle;
                }

                battle = actions.setState(battle, ref(current.action.actions.get(attack)!), {
                    anchor: null,
                });

                return update(
                    battle,
                    host,
                    compose(
                        offense.removeAttackContribution(skill.id),
                        actions.removeIntervalContribution(skill.id),
                    ),
                );
            },
        },
    } satisfies skills.Definition<object, Focus, Papyrus>;

    const select: NonNullable<Papyrus["definition"]["action"]["select"]> = (battle, self) => ({
        state: battle,
        value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
    });

    return { attack, skill: definition, select };
}
