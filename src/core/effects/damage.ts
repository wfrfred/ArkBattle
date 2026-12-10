import { output } from "../battle/resource/hp/damage/index.js";
import { assertNonnegativeNumber } from "../common/assert.js";
import { ref, type Definition } from "../effect/index.js";
import { removeHook, setHook, update, type Unit } from "../unit/index.js";

export type ArtsDamageEnhanceDefinition = Definition<object, Unit>;

export function artsDamageEnhance(ratio: number, priority = 0): ArtsDamageEnhanceDefinition {
    assertNonnegativeNumber(ratio, "arts damage enhance ratio");

    const id = "damage/arts-enhance";

    return {
        id,
        group: { id, type: "DEFAULT", priority: ratio },
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(output, {
                    id: `@effect/${self.id}/${id}`,
                    priority,
                    invoke(current, context, amount) {
                        return {
                            state: current,
                            value:
                                reference.get(current)?.lifecycle === "ACTIVE" &&
                                context.type === "ARTS" &&
                                context.request.nature !== "LOSS"
                                    ? amount * (1 + ratio)
                                    : amount,
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(battle, self.ref.host, removeHook(output, `@effect/${self.id}/${id}`)),
    };
}
