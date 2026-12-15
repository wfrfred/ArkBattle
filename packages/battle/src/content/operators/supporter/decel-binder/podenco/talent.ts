import { inCategories } from "../../../../../core/battle/targeting/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide, profession } from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import {
    hasOffense,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as units from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

const supporterProfession = profession(["SUPPORTER"], false);
const inDefaultCategory = inCategories(["DEFAULT"]);

const id = "podenco/gardener";

function gardener(talent: NonNullable<Parameters["gardener"]>) {
    const grantSpeed: (
        battle: BattleState,
        host: Ref<units.Unit>,
        contributionId: string,
    ) => BattleState =
        talent.speed === 0
            ? (battle) => battle
            : (battle, host, contributionId) => {
                  const current = host.get(battle);

                  return current !== undefined && actions.hasAction(current)
                      ? units.update(
                            battle,
                            ref(current),
                            actions.setSpeedContribution({
                                id: contributionId,
                                group: null,
                                value: [modifier({ addition: talent.speed })],
                            }),
                        )
                      : battle;
              };
    const revokeSpeed: typeof grantSpeed =
        talent.speed === 0
            ? (battle) => battle
            : (battle, host, contributionId) => {
                  const current = host.get(battle);

                  return current !== undefined && actions.hasAction(current)
                      ? units.update(
                            battle,
                            ref(current),
                            actions.removeSpeedContribution(contributionId),
                        )
                      : battle;
              };

    const child = {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable(battle, self) {
            const target = self.ref.host.get(battle);
            const contributionId = `${id}/${self.id}`;
            if (target !== undefined && hasOffense(target)) {
                battle = units.update(
                    battle,
                    ref(target),
                    setAttackContribution({
                        id: contributionId,
                        group: null,
                        value: [modifier({ multiplier: talent.attack })],
                    }),
                );
            }

            return grantSpeed(battle, self.ref.host, contributionId);
        },
        onDisable(battle, self) {
            const target = self.ref.host.get(battle);
            const contributionId = `${id}/${self.id}`;
            if (target !== undefined && hasOffense(target)) {
                battle = units.update(
                    battle,
                    ref(target),
                    removeAttackContribution(contributionId),
                );
            }

            return revokeSpeed(battle, self.ref.host, contributionId);
        },
    } satisfies Definition<object, units.Unit>;

    return entryAura(
        `${id}/aura`,
        child,
        (battle, source, target): target is units.Unit =>
            hasSide(source) &&
            isPresent(target) &&
            hasSide(target) &&
            target.side.value === source.side.value &&
            supporterProfession(target) &&
            hasLayer(target) &&
            inDefaultCategory(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

export function hooks({ gardener: talent }: Parameters) {
    if (talent === null) {
        return Hooks.empty();
    }

    const aura = gardener(talent);

    return Hooks.empty().set(units.entered, {
        id: "podenco/talents",
        priority: 0,
        invoke(battle, self) {
            const source = ref(self);

            return {
                state:
                    source.get(battle)?.lifecycle === "ACTIVE"
                        ? install(battle, source, aura, {
                              source,
                              scopes: [],
                              enabled: true,
                              resistable: false,
                              durable: false,
                              expiration: { type: "INFINITE" },
                          }).state
                        : battle,
                value: undefined,
            };
        },
    });
}
