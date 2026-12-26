declare module "virtual:sandbox-data" {
    export const sandboxData: import("./data.js").SandboxData;
}

declare module "virtual:arkbattle-content" {
    export const content: import("arkbattle/content/loader.js").Content;
    export const catalog: readonly import("./catalog.js").OperatorOption[];
}

declare module "virtual:sandbox-shop" {
    export const shopCatalog: import("./shop/catalog.js").ShopCatalog;
}
