import type { State as BattleState, ContentEvent } from "arkbattle/core/battle/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import type { Unit } from "arkbattle/core/unit/index.js";
import type { ActionStart } from "arkbattle/content/common/actions/event.js";
import type { GiantBossHud } from "../scene/index.js";
import type { ContentPresentation } from "./events.js";
import type { FlagStatusKind } from "./battle.js";
import { loaders as enemies } from "./content/enemies/index.js";
import { loaders as operators } from "./content/operators/index.js";

interface Transition {
    readonly host: Ref<Unit>;
    readonly mode: string;
}

export interface PresentationModule extends Pick<
    ContentPresentation,
    "effectFlags" | "event" | "loopEffects"
> {
    readonly bodyEffect?: (battle: BattleState, unit: Unit) => string;
    readonly giantBossHud?: GiantBossHud & { readonly delaySeconds: number };
    readonly mode?: (battle: BattleState, unit: Unit) => string | null;
    readonly actionMode?: (start: ActionStart) => string | null | undefined;
    readonly transition?: (event: ContentEvent) => Transition | undefined;
    readonly skillEndsAtTick?: (battle: BattleState, unit: Unit) => number | null | undefined;
    readonly endOnRelease?: (start: ActionStart) => boolean;
}

const loaders = new Map([...operators, ...enemies]);

export async function loadPresentation(ids: Iterable<string>): Promise<ContentPresentation> {
    const modules = new Map<string, PresentationModule>();
    const requests = new Map<() => Promise<PresentationModule>, string[]>();
    for (const id of new Set(ids)) {
        const load = loaders.get(id);
        if (!load) {
            continue;
        }
        const selected = requests.get(load);
        if (selected) {
            selected.push(id);
        } else {
            requests.set(load, [id]);
        }
    }

    const loaded = await Promise.all(
        Array.from(requests, async ([load, definitions]) => {
            try {
                return { module: await load(), definitions };
            } catch (cause) {
                throw new Error(`Failed to load presentation for ${definitions.join(", ")}`, {
                    cause,
                });
            }
        }),
    );

    const effectFlags = new Map<string, FlagStatusKind>();
    const handlers: NonNullable<ContentPresentation["event"]>[] = [];
    const transitions: NonNullable<PresentationModule["transition"]>[] = [];
    for (const { module, definitions } of loaded) {
        for (const id of definitions) {
            modules.set(id, module);
        }
        for (const [id, flag] of module.effectFlags ?? []) {
            effectFlags.set(id, flag);
        }
        if (module.event) {
            handlers.push(module.event);
        }
        if (module.transition) {
            transitions.push(module.transition);
        }
    }

    return {
        modules,
        effectFlags,
        loopEffects: (battle, unit) =>
            modules.get(unit.definition.id)?.loopEffects?.(battle, unit) ?? [],
        event(event, anchor) {
            for (const handle of handlers) {
                const result = handle(event, anchor);
                if (result) {
                    return result;
                }
            }
            return undefined;
        },
        transition(event) {
            for (const handle of transitions) {
                const result = handle(event);
                if (result) {
                    return result;
                }
            }
            return undefined;
        },
    };
}
