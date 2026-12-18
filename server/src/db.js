import mongoose from 'mongoose';

let memoryServer;

export async function connectDb() {
  let uri = process.env.MONGODB_URI;
  if (!uri && process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI is required in production');
  if (!uri) {
    // Dev fallback: an in-memory MongoDB so the API runs without any setup.
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('nemo');
    console.warn('[db] MONGODB_URI not set: using in-memory MongoDB (data is lost on restart)');
  }
  await mongoose.connect(uri);
  console.log('[db] connected');
}

export async function disconnectDb() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
