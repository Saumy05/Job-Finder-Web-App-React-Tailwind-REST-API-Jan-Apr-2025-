import mongoose from 'mongoose';
import { createApp } from './app.js';
import { config } from './config.js';

await mongoose.connect(config.mongoUri);
console.log(`Connected to MongoDB at ${config.mongoUri.replace(/\/\/[^@/]*@/, '//***@')}`);

const server = createApp().listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));

const shutdown = async () => {
  server.close();
  await mongoose.disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
