import serverless from 'serverless-http';
import { createApp } from './app-factory.js';

let handler: ReturnType<typeof serverless> | undefined;

export async function lambdaHandler(event: object, context: object) {
  handler ??= serverless((await createApp()).getHttpAdapter().getInstance());
  return handler(event, context);
}
