import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyStagedDeployment } from './verify-staged-deployment.mjs';

const deploymentUrl = 'https://carecircle-abc123-care-circle4.vercel.app';
const env = {
  VERCEL_TOKEN: 'fake-api-token',
  VERCEL_PROJECT_ID: 'prj_test',
  VERCEL_ORG_ID: 'team_test',
};
const bypass = { 'fake-bypass': { scope: 'automation-bypass' } };
const json = (body, status = 200) => Response.json(body, { status });

function fixture({ existing = true, healthStatus = 200, authStatus = 401, html = false } = {}) {
  const calls = [];
  const logs = [];
  const request = async (url, options) => {
    calls.push({ url: new URL(url), ...options });
    if (url.hostname === 'api.vercel.com') {
      assert.equal(options.headers.Authorization, 'Bearer fake-api-token');
      assert.equal(url.searchParams.get('teamId'), 'team_test');
      if (options.method === 'PATCH') return json({ protectionBypass: bypass });
      return json({ id: 'prj_test', name: 'carecircle', protectionBypass: existing ? bypass : {} });
    }
    assert.equal(options.headers['x-vercel-protection-bypass'], 'fake-bypass');
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(options.redirect, 'manual');
    if (url.pathname === '/api/health')
      return html
        ? new Response('<html>Sign in</html>')
        : json({ data: { status: 'ok' }, error: null }, healthStatus);
    return json({ data: null, error: { code: 'UNAUTHENTICATED' } }, authStatus);
  };
  return {
    calls,
    logs,
    options: { deploymentUrl, env, request, log: (line) => logs.push(line), pause: async () => {} },
  };
}

test('checks app health and denial using an existing project bypass without logging credentials', async () => {
  const f = fixture();
  await verifyStagedDeployment(f.options);
  assert.equal(f.calls.length, 3);
  assert.equal(f.calls[0].redirect, 'error');
  assert.equal(f.calls.filter((call) => call.method === 'PATCH').length, 0);
  assert.equal(f.logs.length, 2);
  assert.doesNotMatch(f.logs.join('\n'), /fake-api-token|fake-bypass/);
});

test('creates a project automation bypass only when missing', async () => {
  const f = fixture({ existing: false });
  await verifyStagedDeployment(f.options);
  const patch = f.calls.find((call) => call.method === 'PATCH');
  assert.equal(patch.url.pathname, '/v1/projects/prj_test/protection-bypass');
  assert.equal(patch.body, '{}');
});

test('rejects unsafe targets before transmitting credentials', async () => {
  for (const url of [
    'https://evil.example',
    `${deploymentUrl}.evil.example`,
    `${deploymentUrl}/other`,
    `${deploymentUrl}?next=evil`,
    deploymentUrl.replace('https:', 'http:'),
  ]) {
    let called = false;
    await assert.rejects(
      verifyStagedDeployment({
        deploymentUrl: url,
        env,
        request: async () => {
          called = true;
        },
      }),
    );
    assert.equal(called, false);
  }
});

test('fails closed for unhealthy, redirected, or unprotected application responses', async () => {
  for (const options of [
    { healthStatus: 500 },
    { authStatus: 200 },
    { authStatus: 307 },
    { html: true },
  ]) {
    await assert.rejects(verifyStagedDeployment(fixture(options).options), /Staged/);
  }
});

test('API failures stay safe and do not expose response bodies or credentials', async () => {
  await assert.rejects(
    verifyStagedDeployment({
      deploymentUrl,
      env,
      request: async () => new Response('private-api-detail', { status: 403 }),
    }),
    { message: 'Vercel project API returned HTTP 403.' },
  );
});
