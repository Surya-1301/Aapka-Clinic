import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('links the clinic logo to the public portal home', async (t) => {
  const vite = await createServer({
    configFile: path.resolve('frontend/vite.config.js'),
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  t.after(() => vite.close());

  const { default: ClinicAppShell } = await vite.ssrLoadModule(
    '/src/Admin/ClinicAppShell.jsx'
  );
  const markup = renderToStaticMarkup(
    React.createElement(ClinicAppShell, {
      clinicName: 'Aapka Clinic',
      staffUser: { role: 'clinic_admin' },
      activeScreen: 10,
      onNavigate: () => {},
      onLogout: () => {},
      children: 'Clinic content',
    })
  );

  assert.match(markup, /<a href="\/" aria-label="Go to portal home"[^>]*><img src="\/logo\.png"/);
});
