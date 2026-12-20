import type { JsonObject } from "arkbattle/data/json.js";

export interface SandboxData {
    readonly version: string;
    readonly contentVersion: string;
    readonly deploymentLimit: number;
    readonly maps: readonly SandboxMap[];
    readonly templates: readonly Template[];
    readonly groups: readonly EnemyGroup[];
    readonly enemies: readonly EnemyOption[];
    readonly power: Readonly<Record<string, number>>;
    readonly factors: Readonly<Record<string, number>>;
}

export interface SandboxMap {
    readonly stageId: string;
    readonly id: string;
    readonly label: string;
    readonly weight: number;
    readonly notes: readonly string[];
}

export interface Template {
    readonly id: string;
    readonly round: number;
    readonly routes: readonly JsonObject[];
    readonly actions: readonly TemplateAction[];
}

export interface TemplateAction {
    readonly enemyId: string;
    readonly slot: "normal" | "elite" | "special" | null;
    readonly routeIndex: number;
    readonly count: number;
    readonly interval: number;
    readonly time: number;
}

export interface EnemyGroup {
    readonly id: string;
    readonly label: string;
    readonly weight: number;
    readonly firstHalf: boolean;
    readonly normal: readonly string[];
    readonly elite: readonly string[];
    readonly fly: boolean;
}

export interface EnemyOption {
    readonly id: string;
    readonly label: string;
    readonly levels: readonly number[];
    readonly fly: boolean;
}
