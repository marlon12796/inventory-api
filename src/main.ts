import { createApp } from './app-factory.js';

const app = await createApp();
const port = process.env.PORT ?? 3000;

await app.listen(port);
console.log(`🚀 Inventory API lista en http://localhost:${port}`);
console.log(`📄 Swagger OpenAPI disponible en http://localhost:${port}/docs`);
