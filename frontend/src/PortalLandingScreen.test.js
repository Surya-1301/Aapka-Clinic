import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('renders clinic workspace landing page and sign-in action', async (t) => {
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

  assert.match(markup, /Run every clinic day with clarity\./);
  assert.match(markup, /Clinic workspace/);
  assert.match(markup, /Sign in to workspace/);
  assert.doesNotMatch(markup, /Continue as patient/);
  assert.doesNotMatch(markup, /TV display/);
  assert.doesNotMatch(markup, /Waiting-room display/);

  const signInButton = markup.match(/<button[^>]*>Sign in to workspace/);
  assert.ok(signInButton);
  assert.match(signInButton[0], /\bbg-blue-700\b/);
});
