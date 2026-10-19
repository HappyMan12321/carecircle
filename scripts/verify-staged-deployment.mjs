import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function verifyStagedDeployment({
  deploymentUrl,
  env = process.env,
  request = fetch,
  log = console.log,
  pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  const target = new URL(deploymentUrl.trim());
  if (
    target.protocol !== 'https:' ||
    target.username ||
    target.password ||
    target.port ||
    target.search ||
    target.hash ||
    target.pathname !== '/' ||
    !/^carecircle-[a-z0-9]+-care-circle4\.vercel\.app$/.test(target.hostname)
  )
    throw new Error('Expected an immutable CareCircle deployment URL.');

  const { VERCEL_TOKEN: token, VERCEL_PROJECT_ID: projectId, VERCEL_ORG_ID: teamId } = env;
  if (!token || !projectId || !teamId) throw new Error('Missing project deployment credentials.');

  async function projectRequest(version, suffix = '', method = 'GET') {
    const url = new URL(
      `https://api.vercel.com/${version}/projects/${encodeURIComponent(projectId)}${suffix}`,
    );
    url.searchParams.set('teamId', teamId);
    let response;
    try {
      response = await request(url, {
        method,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        ...(method === 'PATCH' ? { body: '{}' } : {}),
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new Error('Vercel project API could not be reached.');
    }
    if (!response.ok) throw new Error(`Vercel project API returned HTTP ${response.status}.`);
    try {
      return await response.json();
    } catch {
      throw new Error('Vercel project API returned invalid JSON.');
    }
  }

  function automationSecret(project) {
    return Object.entries(project.protectionBypass || {}).find(
      ([, value]) => value.scope === 'automation-bypass',
    )?.[0];
  }

  const project = await projectRequest('v9');
  if (project.id !== projectId || project.name !== 'carecircle')
    throw new Error('Vercel returned an unexpected project.');
  let bypass = automationSecret(project);
  if (!bypass) {
    bypass = automationSecret(await projectRequest('v1', '/protection-bypass', 'PATCH'));
    if (!bypass) throw new Error('Vercel did not return an automation credential.');
    await pause(1000);
  }

  async function check(path, expectedStatus, accepts) {
    let response;
    try {
      response = await request(new URL(path, target), {
        headers: { 'x-vercel-protection-bypass': bypass },
        redirect: 'manual',
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new Error(`Staged ${path} could not be reached.`);
    }
    if (response.status !== expectedStatus)
      throw new Error(
        `Staged ${path} returned HTTP ${response.status}; expected ${expectedStatus}.`,
      );
    let body;
    try {
      body = await response.json();
    } catch {
      throw new Error(`Staged ${path} did not return application JSON.`);
    }
    if (!accepts(body))
      throw new Error(`Staged ${path} returned an unexpected application response.`);
    log(`Staged ${path} passed (HTTP ${expectedStatus}).`);
  }

  await check('/api/health', 200, (body) => body.data?.status === 'ok' && body.error === null);
  await check('/api/circles', 401, (body) => body.error?.code === 'UNAUTHENTICATED');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await verifyStagedDeployment({
      deploymentUrl: readFileSync(process.argv[2] || 'deployment-url.txt', 'utf8'),
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Staged verification failed.');
    process.exitCode = 1;
  }
}
