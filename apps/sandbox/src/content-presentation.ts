import { isContentEvent } from "arkbattle/core/battle/index.js";
import { ref } from "arkbattle/core/unit/index.js";
import {
    shieldConsumed,
    shieldRecharged,
} from "arkbattle/content/operators/defender/juggernaut/mudrock/event.js";
import { shieldLayers } from "arkbattle/content/operators/defender/juggernaut/mudrock/talent.js";
import { MACHINE_SHIELD } from "arkbattle/content/operators/supporter/artificer/roberta/summons/machine/effect.js";
import type { ContentPresentation } from "arkbattle-web/integration";

export async function loadBodyEffects(): Promise<ReadonlyMap<string, string>> {
    try {
        const response = await fetch("/unit-bodies.json", { signal: AbortSignal.timeout(10_000) });
        const bindings: unknown = response.ok ? await response.json() : null;
        if (!bindings || typeof bindings !== "object" || Array.isArray(bindings)) {
            return new Map();
        }
        const entries = Object.entries(bindings);
        return entries.every(([, key]) => typeof key === "string") ? new Map(entries) : new Map();
    } catch {
        return new Map();
    }
}

const enemiesWithHpAndAmmo = new Set([
    "enemy_10087_hlchgr",
    "enemy_10088_hlsnip",
    "enemy_10088_hlsnip_2",
    "enemy_1213_mtrsnp",
    "enemy_1216_cansld",
    "enemy_1219_mtrbty",
]);

export const contentPresentation: ContentPresentation = {
    effectFlags: new Map([[MACHINE_SHIELD, "SHIELD"]]),
    alwaysShowHp: enemiesWithHpAndAmmo,
    spAsAmmo: enemiesWithHpAndAmmo,
    loopEffects(battle, unit) {
        if (unit.definition.id !== "char_311_mudrok") {
            return [];
        }

        const layers = shieldLayers(battle, ref(unit));
        return layers > 0 ? [`mudrok_buff_0${layers}_start`] : [];
    },
    event(event, anchor) {
        if (isContentEvent(event, shieldRecharged) || isContentEvent(event, shieldConsumed)) {
            const { unit, position } = event.payload;
            return {
                type: "UNIT_EFFECT",
                effect:
                    event.key === shieldRecharged ? "mudrok_buff_01_begin" : "mudrok_buff_01_hit",
                target: anchor(unit, position),
            };
        }

        return undefined;
    },
};
