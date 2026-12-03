import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('renders clear patient, clinic team, and waiting room actions', async (t) => {
  const vite = await createServer({
    configFile: path.resolve('frontend/vite.config.js'),
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  t.after(() => vite.close());

  const { default: PortalLandingScreen } = await vite.ssrLoadModule(
    '/src/PortalLandingScreen.jsx'
  );
  const markup = renderToStaticMarkup(
    React.createElement(PortalLandingScreen, { onNavigate: () => {} })
  );

  assert.match(markup, /Your clinic visit, made simpler\./);
  assert.match(markup, /Continue as patient/);
  assert.match(markup, /Staff sign in/);
  assert.doesNotMatch(markup, /TV display/);
  assert.doesNotMatch(markup, /Waiting-room display/);

  const patientButton = markup.match(/<button[^>]*>Continue as patient/);
  const staffButton = markup.match(/<button[^>]*>Staff sign in/);
  assert.ok(patientButton);
  assert.ok(staffButton);
  assert.match(patientButton[0], /\bbg-emerald-800\b/);
  assert.match(staffButton[0], /\bbg-blue-700\b/);
});
