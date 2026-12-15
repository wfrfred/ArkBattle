import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { chain, sort } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { hatred } from "../../../../common/targeting.js";
import { rangedAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { enter, recover } from "./talent.js";
import type { Amiya } from "./unit.js";

type Empathy = Extract<Parameters["skill"], { type: "S1" }>;

function empathy(
    host: Ref<Amiya>,
    active: skills.ActivationRef,
    skill: Empathy,
): damage.SourceFormulaHook {
    return {
        id: skill.id,
        priority: 0,
        accepts: (_battle, { request }) =>
            request.attackType === "NORMAL" && request.nature === "DAMAGE",
        invoke(battle, _context, value) {
            const owner = host.get(battle)!;
            const range = fromTiles(skill.healRange, owner.occupancy.direction);
            const targets = sort(
                all(battle)
                    .filter(targeting.healing(owner)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(targeting.inRange(owner.position, range)),
                chain(targeting.hpRatio, hatred(battle)),
            ).map(ref);

            for (const target of targets) {
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE" || active.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (canReceiveHp(battle, target)) {
                    battle = heal(battle, {
                        source: host,
                        target,
                        parameters: {
                            power: resolveAttack(battle, source),
                            multiplier: skill.healScale,
                        },
                    }).state;
                }
            }

            return { state: battle, value };
        },
    };
}

export function createS1(p: Parameters, skill: Empathy) {
    const front = startup.create("amiya-medic/empathy-begin", 5);
    const back = startup.create(front.id, 7);
    const opening: actions.Definition<object, object, Amiya> = {
        ...front,
        onTick(battle, host, self, action) {
            const animation = host.get(battle)!.occupancy.direction === "UP" ? back : front;

            return animation.onTick(battle, host, self, action);
        },
    };
    const attack = rangedAttack("amiya-medic/empathy", "projectile_chr_amiya3_s1", 30, 13);
    const definition: skills.Definition<object, object, Amiya> = {
        id: skill.id,
        sp: skill.sp,
        onEnter: enter(p),
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attack);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        actions.setSpeedContribution({
                            id: skill.id,
                            group: null,
                            value: [modifier({ addition: skill.attackSpeed })],
                        }),
                        setHook(damage.sourceFormula, empathy(host, ref(active), skill)),
                    ),
                );

                return recover(battle, host, ref(active), p.talent);
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        actions.removeSpeedContribution(skill.id),
                        removeHook(damage.sourceFormula, skill.id),
                    ),
                );

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };

    return { definition, opening, attack };
}
