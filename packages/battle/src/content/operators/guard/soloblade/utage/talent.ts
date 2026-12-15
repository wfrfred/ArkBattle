import { create as modifier } from "../../../../../core/common/modifier.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { install, type Initial, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as units from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { belowHp } from "../effect.js";
import type { Parameters } from "./parameters.js";

const initial = (host: units.Unit): Initial => ({
    source: units.ref(host),
    scopes: [],
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
    enabled: true,
});

function coldBlood(
    parameters: NonNullable<Parameters["coldBlood"]>,
): Definition<object, Unit & vitality.Vitality & offense.Offense> {
    const id = "utage/cold-blood";

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/${id}`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.setAttackContribution({
                        id: key,
                        group: null,
                        value: [modifier({ multiplier: parameters.attack })],
                    }),
                    vitality.setContribution("defense", {
                        id: key,
                        group: null,
                        value: [modifier({ multiplier: parameters.defense })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/${id}`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(key),
                    vitality.removeContribution("defense", key),
                ),
            );
        },
    };
}

export function coldBloodHooks(parameters: Parameters["coldBlood"]): Hooks {
    if (parameters === null) {
        return Hooks.empty();
    }

    const bonus = belowHp(parameters.threshold, coldBlood(parameters));

    return Hooks.empty().set(units.entered, {
        id: "utage/cold-blood",
        priority: 0,
        invoke: (battle, self) => ({
            state:
                vitality.hasVitality(self) && offense.hasOffense(self)
                    ? install(battle, units.ref(self), bonus, initial(self)).state
                    : battle,
            value: undefined,
        }),
    });
}
