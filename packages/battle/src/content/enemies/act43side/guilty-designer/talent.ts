import { install, remove, setState, type Definition } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { blockable, type Blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import { deal } from "../../common/elemental-damage.js";

export function neuralDamage(ratio: number) {
    const pulse: Definition<{ next: number }, Unit & Blockable> = {
        id: "guilty-designer/block",
        group: null,
        initialize: (battle) => ({ next: battle.tick + TICKS_PER_SECOND }),
        onInstall(battle, self) {
            const pulseRef = ref(self);
            const relation = self.ref.host.get(battle)!.blockable.relation;

            return update(
                battle,
                self.ref.host,
                setHook(blockable.released, {
                    id: `@effect/${self.id}/release`,
                    priority: 0,
                    invoke: (state, released) => ({
                        state:
                            released.relation === relation
                                ? remove(state, pulseRef, "RELEASED")
                                : state,
                        value: undefined,
                    }),
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(blockable.released, `@effect/${self.id}/release`),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = setState(battle, ref(self), { next: battle.tick + TICKS_PER_SECOND });
            const owner = self.ref.host.get(battle)!;
            const blocker = owner.blockable.relation?.blocker.get(battle);

            return blocker !== undefined && living(blocker) && hasOffense(owner)
                ? deal(
                      battle,
                      self.ref.host,
                      ref(blocker),
                      "NEURAL",
                      resolveAttack(battle, owner) * ratio,
                  )
                : battle;
        },
    };

    return Hooks.empty().set(blockable.acquired, {
        id: pulse.id,
        priority: 0,
        invoke(battle, { host, relation }) {
            if (host.get(battle)?.blockable.relation !== relation) {
                return { state: battle, value: undefined };
            }

            const { state } = install(battle, host, pulse, {
                source: host,
                scopes: [relation.blocker],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "INFINITE" },
            });

            return { state, value: undefined };
        },
    });
}
