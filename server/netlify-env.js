// Imported first by the Netlify functions (before server/app.js loads), so storage and jobs use Netlify mode.
process.env.LABELLED_STORAGE = 'blobs';
process.env.LABELLED_JOBS = '1';
