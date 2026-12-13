import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(env.mongoUri);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  const { default: User } = await import('../models/User.js');
  const indexes = await User.collection.indexes();
  const emailIdx = indexes.find((idx) => idx.key?.email === 1 && Object.keys(idx.key).length === 1);
  if (emailIdx && !emailIdx.partialFilterExpression) await User.collection.dropIndex(emailIdx.name);
  await User.syncIndexes();
  return conn;
}
