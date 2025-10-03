import { MongoClient } from "mongodb";

let clientPromise;
async function getDb(uri, dbName) {
  if (!uri) throw new Error("Missing DATABASE_URL env var");
  if (!clientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    });
    clientPromise = client.connect().catch((err) => {
      clientPromise = undefined;
      throw err;
    });
  }
  const client = await clientPromise;
  return client.db(dbName);
}

async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const c of req)
    chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST")
    return res.status(405).json({ error: "POST only" });

  const requiredKey = process.env.DATA_API_KEY; // optional shared secret
  if (requiredKey) {
    const k = req.headers["api-key"];
    if (!k || k !== requiredKey)
      return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const { collection, database, pipeline } = await readJson(req);
    if (!collection || !database)
      return res
        .status(400)
        .json({ error: "Missing 'collection' or 'database'" });

    const db = await getDb(process.env.DATABASE_URL, database);
    const agg = Array.isArray(pipeline) ? pipeline : [{ $limit: 256 }];
    const docs = await db.collection(collection).aggregate(agg).toArray();
    return res.status(200).json({ documents: docs });
  } catch (e) {
    return res.status(500).json({ error: e?.message || "Server error" });
  }
}
