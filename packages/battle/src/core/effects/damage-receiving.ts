import type { Result, State as BattleState } from "../battle/state.js";
import * as decrease from "../battle/resource/hp/decrease.js";
import type { State as PendingState, Pending, Next } from "../battle/resource/receiving.js";
import { ref, type Effect } from "../effect/effect.js";
import type { Definition } from "../effect/definition.js";
import type { Group } from "../effect/group.js";
import type { Vitality } from "../unit/capability/vitality/capability.js";
import { removeHook, setHook } from "../unit/hook.js";
import { update } from "../unit/operations.js";
import type { Unit } from "../unit/unit.js";

export type DamageReceivingHost = Unit & Vitality;

type Context = Extract<decrease.ReceivingContext, { readonly type: "DAMAGE" }>;

type Receive<S extends object> = <T extends PendingState, R extends decrease.Reason>(
    battle: BattleState,
    self: Effect<S, DamageReceivingHost>,
    context: Context,
    pending: Pending<R, T>,
) => Result<Next<T, R, decrease.Reason>>;

export function receivingEffect<S extends object>(
    id: string,
    group: Group | null,
    initialize: Definition<S, DamageReceivingHost>["initialize"],
    priority: number,
    receive: Receive<S>,
): Definition<S, DamageReceivingHost> &
    Required<Pick<Definition<S, DamageReceivingHost>, "onInstall">> {
    return {
        id,
        group,
        initialize,
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/${id}`,
                    priority,
                    invoke(current, context, pending) {
                        const active = reference.get(current);
                        if (
                            active?.lifecycle !== "ACTIVE" ||
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            pending.type === "CANCELLED"
                        ) {
                            return { state: current, value: pending };
                        }

                        return receive(current, active, context, pending);
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/${id}`),
            ),
    };
}
