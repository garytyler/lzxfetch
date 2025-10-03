import { MongoClient } from "mongodb";

let client;
export async function getDb(uri, dbName) {
  if (!client) {
    client = new MongoClient(uri);
    await client.connect();
  }
  return client.db(dbName);
}
