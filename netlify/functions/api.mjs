// Netlify Function (modern API): the whole Labelled API, same Express app as the local server.
// Data lives in Netlify Blobs, so the website, phone app and extension share one account store.
import '../../server/netlify-env.js'; // must stay the first import
// Direct imports so Netlify's bundler packs these libraries with the function (server/app.js requires them).
import 'express';
import '@netlify/blobs';
import serverless from 'serverless-http';
import labelled from '../../server/app.js';

const { app, store } = labelled;
const handle = serverless(app, { binary: ['image/*', 'application/pdf', 'application/octet-stream'] });

export default async (req) => {
  const url = new URL(req.url);
  const buf = Buffer.from(await req.arrayBuffer());
  const headers = {};
  req.headers.forEach((v, k) => { headers[k] = v; });
  const query = {};
  url.searchParams.forEach((v, k) => { query[k] = v; });
  const event = {
    httpMethod: req.method,
    path: url.pathname,
    headers,
    queryStringParameters: query,
    body: buf.length ? buf.toString('base64') : null,
    isBase64Encoded: true,
    requestContext: {}
  };
  await store.load();
  const r = await handle(event, {});
  await store.flush();
  const out = new Headers();
  for (const [k, v] of Object.entries(r.headers || {})) out.set(k, String(v));
  for (const [k, list] of Object.entries(r.multiValueHeaders || {})) for (const v of list) out.append(k, String(v));
  const body = r.body == null ? null : (r.isBase64Encoded ? Buffer.from(r.body, 'base64') : r.body);
  return new Response(r.statusCode === 204 || r.statusCode === 304 ? null : body, { status: r.statusCode, headers: out });
};

export const config = { path: '/api/*' };
