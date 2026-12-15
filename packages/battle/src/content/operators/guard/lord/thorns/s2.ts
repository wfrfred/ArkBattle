import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { create, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { withPoison } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Attachment } from "./poison.js";
import type { Thorns } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function counter(skill: Skill, scale: number, poison: Attachment | null) {
    const hit = withPoison(poison);
    const delay = secondsToTicks(0.5);

    return create<Thorns>({
        id: "thorns/counter",
        normalAttack: false,
        applyWay: "MELEE",
        hitType: "PHYSICAL",
        period: { type: "FIXED", ticks: skill.cooldownTicks },
        timing: {
            type: "FIXED",
            durationTicks: delay,
            triggers: [{ type: "RELEASE", offsetTicks: delay }],
        },
        select(battle, host) {
            const source = host.get(battle)!;
            const range = fromTiles(skill.range, source.occupancy.direction);
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(source.position, range));

            return { state: battle, value: topK(targets, skill.count, hatred(battle)).map(ref) };
        },
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = hit(
                    battle,
                    host,
                    target,
                    {
                        attackHit: roundHit(self.state.round),
                        type: "PHYSICAL",
                        way: "MELEE",
                        scale,
                        power: offense.resolveAttack(battle, source),
                    },
                    ref(self),
                );
            }

            return battle;
        },
    });
}

export function createS2(skill: Skill, scale: number, poison: Attachment | null) {
    const attack = counter(skill, scale, poison);
    const { id, cost, sp } = skill;
    const enemy = side("ENEMY");
    const bonus = compose(
        setTiles([]),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        actions.setRestriction({
            id,
            group: null,
            value: { allows: (_battle, { definition }) => !definition.normalAttack },
        }),
    );
    const hook = "thorns/trigger-counter";
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        actions.removeRestriction(id),
        removeHook(decrease.receiving, hook),
    );
    const definition: Definition<object, object, Thorns> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                const trigger = setHook(decrease.receiving, {
                    id: hook,
                    priority: 0,
                    invoke(battle, context, value) {
                        if (
                            context.type === "DAMAGE" &&
                            context.request.nature !== "LOSS" &&
                            context.request.attackType === "NORMAL" &&
                            active.get(battle)?.lifecycle === "ACTIVE"
                        ) {
                            const source = context.request.source?.get(battle);
                            if (source !== undefined && enemy(source)) {
                                const action = host.get(battle)!.action.actions.get(attack)!;
                                battle = actions.start(battle, ref(action)).state;
                            }
                        }

                        return { state: battle, value };
                    },
                });

                return resetAttack(update(battle, host, compose(bonus, trigger)), host, attack);
            },
            onEnd(battle, host) {
                const restore = setTiles(host.get(battle)!.definition.range.tiles);

                return resetAttack(
                    update(battle, host, compose(clear, restore)),
                    host,
                    "normal-attack",
                );
            },
        },
    };

    return { attack, skill: definition };
}
