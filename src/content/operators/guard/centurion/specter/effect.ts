import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { update, setHook, removeHook, type Unit } from "../../../../../core/unit/index.js";
import { alliedGroup, groupAura } from "../../common/group-aura.js";

const id = "specter/abyssal-experience";

export function abyssalAura(scale: number) {
    const child: Definition<object, Unit> = {
        id: `${id}/recipient`,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(damage.output, {
                    id: `@effect/${self.id}/damage`,
                    priority: 0,
                    accepts(state, { request }) {
                        const source = self.source?.get(state);

                        return (
                            request.nature !== "LOSS" &&
                            source?.lifecycle === "ACTIVE" &&
                            isPresent(source)
                        );
                    },
                    invoke: (state, _context, amount) => ({ state, value: amount * scale }),
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(damage.output, `@effect/${self.id}/damage`)),
    };

    return groupAura(id, child, (target): target is Unit => alliedGroup(target, "abyssal"));
}
