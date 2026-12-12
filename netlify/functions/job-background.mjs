// Netlify Background Function (runs up to 15 minutes): does the live AI checks queued by the API,
// because normal function requests are cut off after about 10 seconds.
import '../../server/netlify-env.js'; // must stay the first import
// Direct imports so Netlify's bundler packs these libraries with the function (server/app.js requires them).
import 'express';
import '@netlify/blobs';
import labelled from '../../server/app.js';

const { runJob, store } = labelled;

export default async (req) => {
  let id = '';
  try { id = (await req.json()).id || ''; } catch (e) { /* bad body */ }
  if (!/^[a-f0-9]{24}$/.test(id)) return new Response('bad job id', { status: 400 });
  await store.load();
  await runJob(id);
  await store.flush();
  return new Response('ok');
};
