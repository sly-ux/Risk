"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const server_1 = require("./server");
const seed_1 = require("./seed");
async function main() {
    const port = Number(process.env.PORT ?? 4000);
    const app = (0, server_1.createServer)();
    await (0, seed_1.ensureSeeded)();
    app.listen(port, () => {
        // eslint-disable-next-line no-console
        console.log(`[api] listening on :${port}`);
    });
}
void main();
