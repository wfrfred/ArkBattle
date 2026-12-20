import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import * as movement from "../../../../core/unit/capability/locomotion/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { entryAura } from "../../../common/aura.js";
import { corruptedId, witheredId, type Parameters } from "./parameters.js";

type Survivor = Unit & actions.ActionCapability & movement.Locomotion & offense.Offense;

export function partnerAura({ id, rage }: Parameters) {
    const partner = id === corruptedId ? witheredId : corruptedId;
    const key = "corrupted-knights/rage";
    const boost: effects.Definition<object, Survivor> = {
        id: key,
        group: { id: key, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/rage`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.setAttackContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: rage.attack })],
                    }),
                    actions.setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ addition: rage.speed })],
                    }),
                    movement.setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: rage.movement })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/rage`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(id),
                    actions.removeSpeedContribution(id),
                    movement.removeSpeedContribution(id),
                ),
            );
        },
    };
    const mark: effects.Definition<object, Survivor> = {
        id: "corrupted-knights/trigger-rage",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self) {
            const owner = self.ref.host.get(battle);
            if (self.source?.get(battle)?.lifecycle === "ACTIVE" || !owner || !living(owner)) {
                return battle;
            }

            return effects.install(battle, self.ref.host, boost, {
                source: self.source,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    };
    const aura = entryAura(
        "corrupted-knights/partner",
        mark,
        (_battle, _source, target): target is Survivor =>
            target.definition.id === partner &&
            living(target) &&
            actions.hasAction(target) &&
            movement.hasLocomotion(target) &&
            offense.hasOffense(target),
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);

            return {
                state: effects.install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state,
                value: undefined,
            };
        },
    });
}
