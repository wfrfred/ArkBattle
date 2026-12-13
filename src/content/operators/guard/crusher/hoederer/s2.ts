import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, optional, update, type Unit } from "../../../../../core/unit/index.js";
import { create, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { initialChange } from "../../../common/card.js";
import { modeAttack, normalTiming, stunningStrike } from "./attack.js";
import type { S2 } from "./parameters.js";
import type { Hoederer } from "./unit.js";

export function passive(skill: S2) {
    const id = "hoederer/embers";
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });

    return initialChange(id, optional(offense.hasOffense, bonus));
}

export function createS2(skill: S2, normal: string) {
    const opening = startup.create("hoederer/s2-toggle", 6);
    const attack = create<Hoederer>({
        ...modeAttack,
        id: "hoederer/s2-attack",
        timing: { ...normalTiming, triggers: [{ type: "RELEASE", offsetTicks: 23 }] },
        output: stunningStrike(skill.stunTicks, null),
    });

    const id = "hoederer/heavy-stance";
    const bonus = compose(
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.block }],
        }),
    );
    const clear = compose(
        actions.removeIntervalContribution(id),
        blocker.removeCapacityContribution(id),
    );
    const stance: effects.Definition<object, Hoederer> = {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({}),
        onEnable: (battle, self) => update(battle, self.ref.host, bonus),
        onDisable: (battle, self) => update(battle, self.ref.host, clear),
    };
    const current = (battle: BattleState, host: Ref<Unit>) =>
        effects
            .forHost(battle, host)
            .find((effect) => effect.definition === stance && effect.lifecycle !== "ENDING");
    const definition: Definition<object, object, Hoederer> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(battle, host, self) {
                const previous = current(battle, host);
                battle = previous
                    ? effects.remove(battle, ref(previous), "TOGGLED")
                    : effects.install(battle, host, stance, {
                          source: host,
                          scopes: [],
                          expiration: { type: "INFINITE" },
                          enabled: true,
                          resistable: false,
                          durable: true,
                      }).state;

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, previous ? normal : attack)
                    : battle;
            },
        },
    };
    const select: NonNullable<actions.CapabilityDefinition<Hoederer>["select"]> = (
        battle,
        self,
    ) => ({
        state: battle,
        value: [current(battle, ref(self))?.lifecycle === "ACTIVE" ? attack.id : normal],
    });

    return { skill: definition, opening, attack, select };
}
