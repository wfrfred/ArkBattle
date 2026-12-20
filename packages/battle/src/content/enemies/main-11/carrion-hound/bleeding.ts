import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as healing from "../../../../core/battle/resource/hp/healing/index.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { ref, remove, setState, type Definition } from "../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { lossCommitting, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";

export function bleeding(power: number): Definition<PeriodicTimer, Unit & Vitality> {
    return {
        id: "carrion-hound/bleeding",
        group: { id: "carrion-hound/bleeding", type: "DEFAULT", priority: 0 },
        initialize: () => periodic(TICKS_PER_SECOND),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(healing.beforeReceive, {
                    id: `@effect/${self.id}/healing`,
                    priority: 0,
                    invoke: (battle, _context, current) => ({
                        state: remove(battle, ref(self), "HEALED"),
                        value: current,
                    }),
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(healing.beforeReceive, `@effect/${self.id}/healing`),
            ),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const target = self.ref.host;
            const request = damage.createRequest({
                source: null,
                target,
                attackType: "BUFF",
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "ARTS", attack: { power } },
            });
            const id = `@effect/${self.id}/nonlethal`;
            // Cap only this settlement before lethal reactions, preserving existing HP debt.
            battle = update(
                battle,
                target,
                setHook(lossCommitting, {
                    id,
                    priority: 3000,
                    accepts: (_battle, context) => context.request === request,
                    invoke: (battle, { previous, received }, pending) => ({
                        state: battle,
                        value:
                            previous.hp - received.amount < 1
                                ? { hp: 1, minusHp: previous.minusHp }
                                : pending,
                    }),
                }),
            );
            battle = damage.deal(battle, request).state;

            return target.get(battle) === undefined
                ? battle
                : update(battle, target, removeHook(lossCommitting, id));
        },
    };
}
