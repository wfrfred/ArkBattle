import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { cancelForUnit, hasAction } from "../../../../core/unit/capability/action/index.js";
import { shiftable, unbalance } from "../../../../core/unit/capability/shifting/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { tick, ref, type Unit } from "../../../../core/unit/index.js";

const cooldown: effects.Definition<object, Unit> = {
    id: "snow-child/wall-cooldown",
    group: null,
    initialize: () => ({}),
};

export function hitWall(power: number) {
    return Hooks.empty()
        .set(tick, {
            id: "snow-child/unbalanced",
            priority: 0,
            invoke(state, previous) {
                const self = ref(previous).get(state)!;

                return {
                    state:
                        shiftable.isUnbalanced(self) && hasAction(self)
                            ? cancelForUnit(state, ref(self), "UNBALANCED")
                            : state,
                    value: undefined,
                };
            },
        })
        .set(unbalance.forcedMoved, {
            id: "snow-child/wall",
            priority: 0,
            invoke(battle, { unbalance: motion, contacts }) {
                const self = motion.host.get(battle);
                if (
                    self !== undefined &&
                    living(self) &&
                    shiftable.isUnbalanced(self) &&
                    self.shiftable.unbalance?.ref === motion &&
                    contacts.some(
                        ({ tile }) =>
                            get(battle.battlefield.map, tile)?.state.elevation === "HIGHLAND",
                    ) &&
                    !effects.forHost(battle, motion.host).some((e) => e.definition === cooldown)
                ) {
                    const host = ref(self);
                    const request = damage.createRequest({
                        source: host,
                        target: host,
                        attackHit: null,
                        applyWay: "NONE",
                        parameters: { type: "TRUE", attack: { power } },
                    });
                    battle = damage.apply(
                        damage.output(
                            damage.formula(battle, request, request.source, {
                                exclude: [[damage.sourceFormula, null]],
                            }),
                        ),
                    ).state;

                    if (host.get(battle)?.lifecycle === "ACTIVE") {
                        battle = effects.install(battle, host, cooldown, {
                            source: host,
                            scopes: [],
                            expiration: effects.duration(secondsToTicks(5)),
                            enabled: true,
                            resistable: false,
                            durable: false,
                        }).state;
                    }
                }

                return { state: battle, value: undefined };
            },
        });
}
