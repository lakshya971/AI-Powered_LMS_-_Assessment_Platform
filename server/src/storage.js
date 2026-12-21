import { createClient } from '@supabase/supabase-js';

const BUCKET = 'materials';

// The secret key can open private files, so it is used only here on the server
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

// Create the private bucket if it is not there yet
export async function createBucket() {
  const { data } = await supabase.storage.getBucket(BUCKET);
  if (data) return;

  const { error } = await supabase.storage.createBucket(BUCKET, { public: false });
  if (error) throw error;
}

// Save a file in the bucket
export async function saveFile(name, buffer) {
  const { error } = await supabase.storage.from(BUCKET).upload(name, buffer, {
    contentType: 'application/octet-stream',
  });
  if (error) throw error;
}

// Read a file from the bucket
export async function readFile(name) {
  const { data, error } = await supabase.storage.from(BUCKET).download(name);
  if (error) throw error;
  return Buffer.from(await data.arrayBuffer());
}
