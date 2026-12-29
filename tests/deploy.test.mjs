import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { deploy, validateExport, verifyLive, resolveAwsLaunch } from '../scripts/deploy.mjs';
import { assertIdentityContent, assertRouteHeading, stripCommentsAndRawElements } from '../scripts/identity-html.mjs';

const contactApi = 'https://api.example.test';
const projects = `<section id="selected-projects"><h2>Selected projects</h2><p><strong>Loop Harness</strong> gives a coding agent one backlog item at a time. <a href="https://github.com/CaskeyCoding/loop-harness" rel="noopener">Inspect the protocol</a></p><p><strong>SpecSelf</strong> lets me keep principles in Markdown. <a href="https://specself.ai/start/?theme=dark" rel="noopener">Try the worked example</a></p></section>`;
const loopHarnessLink = '<a href="https://github.com/CaskeyCoding/loop-harness" rel="noopener">Inspect the protocol</a>';
const writing = `<section id="writing"><h2>Writing</h2><p>I write about the decisions behind the software. <a href="/writing">Browse selected writing</a></p></section>`;
const contact = `<section id="get-in-touch"><h2>Get in touch</h2><p>I read every message.</p><a href="/contact">Send me a note</a></section>`;
const identity = `<header data-identity="spec"><h1>Eric Caskey</h1><img src="/eric-caskey-avatar-160.jpg" width="80" height="80" alt="Eric Caskey"></header>`;
const metrics = `<article data-employer="Amazon"><p>1,500,000 cumulative safety checks on workflow executions</p><p>The monitoring platform owns 3 million monitors and 2,750+ application stages.</p></article><article data-employer="Prudential Financial"><p>18,000 uses; 200,000+ administrative actions; 60,000 corporate users.</p></article>`;
const person = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Person', '@id': 'https://ericcaskey.com/#person', image: 'https://ericcaskey.com/eric-caskey-1200.jpg' })}</script>`;
const home = `${identity}${projects}${writing}${contact}${person}`;
const assets = '<script src="/_next/static/app.js"></script><link rel="stylesheet" href="/_next/static/app.css">';
const document = body => `<html><body>${body}${assets}</body></html>`;
const discoveryCardPaths = ['/.well-known/mcp.json', '/.well-known/mcp/server-card.json'];
const discoveryCard = readFileSync(new URL('../public/.well-known/mcp.json', import.meta.url), 'utf8');

function liveFixture(config) {
  return async url => {
    if (url.endsWith('.js')) return new Response(readFileSync(join(config.outDir, '_next/static/app.js')), { headers: { 'content-type': 'text/javascript' } });
    if (url.endsWith('.css')) return new Response('body{}', { headers: { 'content-type': 'text/css' } });
    const path = new URL(url).pathname;
    if (discoveryCardPaths.includes(path)) {
      return new Response(readFileSync(join(config.outDir, path.slice(1))), { headers: { 'content-type': 'application/json' } });
    }
    return new Response(readFileSync(join(config.outDir, path === '/' ? 'index.html' : `${path.slice(1)}.html`)), { headers: { 'content-type': 'text/html' } });
  };
}
function fixture(t) {
  const outDir = mkdtempSync(join(tmpdir(), 'personal-deploy-'));
  t.after(() => rmSync(outDir, { recursive: true, force: true }));
  mkdirSync(join(outDir, '_next/static'), { recursive: true });
  writeFileSync(join(outDir, '_next/static/app.js'), `const api = '${contactApi}';`);
  writeFileSync(join(outDir, '_next/static/app.css'), 'body {color:black}');
  for (const path of discoveryCardPaths) {
    mkdirSync(dirname(join(outDir, path.slice(1))), { recursive: true });
    writeFileSync(join(outDir, path.slice(1)), discoveryCard);
  }
  for (const [file, title] of [['index', 'Eric Caskey'], ['about', 'About'], ['work', 'Work'], ['writing', 'Selected writing'], ['contact', 'Contact']]) {
    writeFileSync(join(outDir, `${file}.html`), document(file === 'index' ? home : `<h1>${title}</h1>`));
  }
  return { outDir, contactApi, distributionId: 'E123ABC' };
}

test('preflight refuses missing route, chunk or configuration before AWS', async t => {
  for (const fault of ['route', 'chunk', 'api', 'malformed-api', 'empty', 'escape']) {
    const config = fixture(t);
    if (fault === 'route') rmSync(join(config.outDir, 'about.html'));
    if (fault === 'chunk') rmSync(join(config.outDir, '_next/static/app.css'));
    if (fault === 'api') config.contactApi = '';
    if (fault === 'malformed-api') {
      config.contactApi = 'https://[';
      writeFileSync(join(config.outDir, '_next/static/app.js'), `const api = '${config.contactApi}';`);
    }
    if (fault === 'empty') writeFileSync(join(config.outDir, 'index.html'), '');
    if (fault === 'escape') writeFileSync(join(config.outDir, 'index.html'), document(home).replace('/_next/static/app.js', '/%2e%2e%2fsecret.js'));
    let calls = 0;
    await assert.rejects(deploy(config, { run: () => { calls++; } }));
    assert.equal(calls, 0, fault);
  }
});

for (const path of discoveryCardPaths) {
  test(`preflight refuses missing ${path} before AWS`, async t => {
    const config = fixture(t);
    rmSync(join(config.outDir, path.slice(1)));
    let calls = 0;
    await assert.rejects(deploy(config, { run: () => { calls++; } }), /missing or empty export file/);
    assert.equal(calls, 0);
  });
}

for (const fault of ['status', 'html', 'invalid-json', 'tools', 'resources', 'prompts', 'name']) {
  test(`live MCP discovery cards reject ${fault}`, async t => {
    const config = fixture(t);
    const card = JSON.parse(discoveryCard);
    let body = discoveryCard;
    let status = 200;
    let contentType = 'application/json';
    if (fault === 'status') status = 404;
    if (fault === 'html') contentType = 'text/html';
    if (fault === 'invalid-json') body = '<html>404</html>';
    if (['tools', 'resources', 'prompts'].includes(fault)) delete card.capabilities[fault];
    if (fault === 'name') card.name = 'com.example/wrong';
    if (['tools', 'resources', 'prompts', 'name'].includes(fault)) body = JSON.stringify(card);
    const baseFetcher = liveFixture(config);
    const fetcher = async url => {
      if (discoveryCardPaths.includes(new URL(url).pathname)) {
        return new Response(body, { status, headers: { 'content-type': contentType } });
      }
      return baseFetcher(url);
    };
    await assert.rejects(verifyLive(contactApi, fetcher), /discovery card/);
  });
}

test('uploads immutable assets first, retains old files, waits then verifies live references', async t => {
  const config = fixture(t);
  const calls = [];
  const run = args => { calls.push(args); return args.includes('create-invalidation') ? JSON.stringify({ Invalidation: { Id: 'I123' } }) : ''; };
  const fetcher = async url => {
    assert.equal(calls.at(-1)[1], 'wait');
    assert.ok(calls.at(-1).includes('I123'));
    if (url.endsWith('.js')) return new Response(`const api = '${contactApi}'`, { headers: { 'content-type': 'text/javascript' } });
    if (url.endsWith('.css')) return new Response('body{}', { headers: { 'content-type': 'text/css' } });
    const path = new URL(url).pathname;
    if (discoveryCardPaths.includes(path)) return new Response(discoveryCard, { headers: { 'content-type': 'application/json' } });
    const title = path === '/' ? 'Eric Caskey' : path.slice(1);
    return new Response(document(path === '/' ? home : `<h1>${title}</h1>`), { headers: { 'content-type': 'text/html' } });
  };
  await deploy(config, { run, fetcher });
  assert.equal(calls.length, 4);
  assert.ok(calls[0][2].endsWith('_next'));
  assert.ok(calls[0].includes('public, max-age=31536000, immutable'));
  assert.ok(calls[1].includes('_next/*'));
  assert.ok(calls[1].includes('public, max-age=0, s-maxage=3600, must-revalidate'));
  assert.ok(calls.every(args => !args.includes('--delete')));
});

test('validate-only cannot mutate; missing endpoint in JS is refused', async t => {
  const config = fixture(t);
  await deploy({ ...config, validateOnly: true }, { run: () => { throw Error('mutation'); } });
  writeFileSync(join(config.outDir, '_next/static/app.js'), 'const api = "wrong"');
  assert.throws(() => validateExport(config), /contact API/);
});

test('AWS errors, missing invalidation ID, and live HTML masquerading as JS fail', async t => {
  const config = fixture(t);
  await assert.rejects(deploy(config, { run: () => { throw Error('AWS failure'); } }), /AWS failure/);
  await assert.rejects(deploy(config, { run: () => '{}' }), /invalidation ID/);
  let count = 0;
  await assert.rejects(deploy(config, {
    run: () => ++count === 3 ? '{"Invalidation":{"Id":"I123"}}' : '',
    fetcher: async () => new Response(document(home), { headers: { 'content-type': 'text/html' } }),
  }), /asset/);
});

test('waiter failure prevents all live verification', async t => {
  let calls = 0;
  let fetched = false;
  await assert.rejects(deploy(fixture(t), {
    run: () => {
      if (++calls === 3) return '{"Invalidation":{"Id":"I123"}}';
      if (calls === 4) throw Error('waiter failed');
      return '';
    },
    fetcher: async () => { fetched = true; throw Error('unexpected fetch'); },
  }), /waiter failed/);
  assert.equal(fetched, false);
});

test('Windows native AWS is direct; shim arguments are quoted and injection refused', () => {
  const options = { platform: 'win32', pathEnv: 'C:/AWS', exists: p => /aws.cmd$/i.test(p) };
  const shim = resolveAwsLaunch(['s3', 'sync', 'C:/site export/out', 's3://ericcaskey.com'], options);
  assert.equal(shim.shell, true);
  assert.ok(shim.args.includes('"C:/site export/out"'));
  for (const dangerous of ['%PATH%', '!var!', 'x&whoami', 'x"y', 'x\ny']) {
    assert.throws(() => resolveAwsLaunch([dangerous], options), /unsafe/i);
  }
  const native = resolveAwsLaunch(['s3'], { ...options, exists: p => /aws.exe$/i.test(p) });
  assert.equal(native.shell, false);
});

// Each fault must reach both real content gates: a mocked HTTP boundary keeps
// this regression independent of production while retaining response parsing.
for (const [name, body, error] of [
  ['missing projects section', home.replace(projects, ''), /home link .*loop-harness/],
  ['script-only fake projects', home.replace(projects, `<script type="application/json">${JSON.stringify(projects)}</script>`), /home link .*loop-harness/],
  ['projects outside their section', home.replace('id="selected-projects"', 'id="other"'), /home link .*loop-harness/],
  ['Loop Harness link moved into #writing', home.replace(loopHarnessLink, '').replace('<a href="/writing">', `${loopHarnessLink}<a href="/writing">`), /home link .*loop-harness.*#selected-projects/],
  ['wrong SpecSelf destination', home.replace('https://specself.ai/start/?theme=dark', 'https://specself.ai/'), /home link .*specself/],
  ['empty SpecSelf anchor', home.replace('>Try the worked example<', '><'), /home link .*specself/],
  ['missing writing link', home.replace(writing, ''), /home link \/writing/],
  ['wrong writing destination', home.replace('href="/writing"', 'href="https://caskeycoding.com"'), /home link \/writing/],
  ['missing contact link', home.replace(contact, ''), /home link \/contact/],
  ['hero with no home sections', `${identity}${person}`, /home link/],
  ['missing identity marker', home.replace('data-identity="spec"', ''), /identity marker/],
  ['script-only heading', home.replace('<h1>Eric Caskey</h1>', '<script type="application/json">"<h1>Eric Caskey</h1>"</script>'), /heading/],
  ['changed full Person image', home.replace('eric-caskey-1200.jpg', 'avatar.jpg'), /Person image/],
  ['large avatar source', home.replace('/eric-caskey-avatar-160.jpg', '/eric-caskey-1200.jpg'), /avatar/],
  ...['1,500,000', '3 million', '2,750+', '18,000', '200,000+', '60,000'].map(metric => [`duplicate ${metric}`, `${home}${metrics}<p>${metric}</p>`, /metric.*at most once/]),
]) {
  test(`strict preflight and live check reject ${name}`, async t => {
    const config = fixture(t);
    writeFileSync(join(config.outDir, 'index.html'), document(body));
    await t.test('preflight', () => assert.throws(() => validateExport(config), error));
    await t.test('live response', () => assert.rejects(verifyLive(contactApi, liveFixture(config)), error));
  });
}

test('strict missing content cannot reach AWS', async t => {
  const config = fixture(t);
  writeFileSync(join(config.outDir, 'index.html'), document(home.replace(projects, '')));
  let commands = 0;
  await assert.rejects(deploy(config, { run: () => { commands++; } }));
  assert.equal(commands, 0, 'missing home project links must be refused before AWS');
});

test('script/schema metric copies do not count as visible duplicates', async t => {
  const config = fixture(t);
  writeFileSync(join(config.outDir, 'index.html'), document(`${home}${metrics}<script>self.__next_f.push(${JSON.stringify(metrics)})</script><style>/* 1,500,000 */</style><!-- 1,500,000 -->`));
  validateExport(config);
  await verifyLive(contactApi, liveFixture(config));
});

test('legacy content requires explicit opt-in for preflight and the same live deployment', async t => {
  const config = fixture(t);
  writeFileSync(join(config.outDir, 'index.html'), document('<h1>Eric Caskey</h1>'));
  assert.throws(() => validateExport(config), /identity marker/);
  await assert.rejects(verifyLive(contactApi, liveFixture(config)), /identity marker/);
  validateExport({ ...config, legacyContent: true });
  const calls = [];
  await deploy({ ...config, legacyContent: true }, {
    run: args => { calls.push(args); return args.includes('create-invalidation') ? '{"Invalidation":{"Id":"I123"}}' : ''; },
    fetcher: liveFixture(config),
  });
  assert.equal(calls.length, 4);
  assert.equal(calls.at(-1)[1], 'wait');
  assert.ok(calls.every(args => !args.includes('--delete')));
  const cli = spawnSync(process.execPath, ['scripts/deploy.mjs', '--validate-only', '--legacy-content', '--out-dir', config.outDir], {
    encoding: 'utf8', env: { ...process.env, NEXT_PUBLIC_CONTACT_API_URL: contactApi },
  });
  assert.equal(cli.status, 0, cli.stderr);
});

for (const fault of ['route', 'contact', 'asset']) {
  test(`legacy mode still refuses invalid ${fault} preflight and live responses`, async t => {
    const config = { ...fixture(t), legacyContent: true };
    writeFileSync(join(config.outDir, 'index.html'), document('<h1>Eric Caskey</h1>'));
    if (fault === 'route') writeFileSync(join(config.outDir, 'about.html'), document('<h1>Eric Caskey</h1>'));
    if (fault === 'contact') writeFileSync(join(config.outDir, '_next/static/app.js'), 'const wrong = true');
    if (fault === 'asset') writeFileSync(join(config.outDir, '_next/static/app.js'), '');
    assert.throws(() => validateExport(config));
    await assert.rejects(verifyLive(contactApi, liveFixture(config), { legacyContent: true }));
  });
}

test('identity-html strips nested scripts, nested comments, and malformed script end tags while preserving valid markup', () => {
  // Nested and overlapping <script> payloads must not leave residual <script markers.
  for (const payload of [
    '<scr<script></script>ipt><h1>Fake</h1></script>',
    '<scr<script>ipt><h1>Fake</h1></script>',
    '<scr<!-- comment -->ipt><h1>Fake</h1></script>',
    '<script><h1>Fake</h1></script\t\n bar>',
    '<SCRIPT type="text/javascript"><h1>Fake</h1></SCRIPT\t\n bar>',
    '<script data-expr="1>0"><h1>Fake</h1></script>',
    '<script src="x"',
    '<style>/* 1,500,000 */</style\t\n bar>',
    '<template><h1>Fake</h1></template\t\n bar>',
  ]) {
    const stripped = stripCommentsAndRawElements(payload);
    assert.doesNotMatch(stripped, /<script/i, payload);
    assert.doesNotMatch(stripped, /Fake/, payload);
    assert.throws(() => assertRouteHeading(`<html><body>${payload}</body></html>`, 'Fake'), /heading/);
  }

  // Unclosed script preserves preceding safe markup and strips the unclosed element to EOF.
  const unclosedScript = stripCommentsAndRawElements('<div>ok</div><script><h1>Fake</h1>');
  assert.equal(unclosedScript, '<div>ok</div>');
  assert.doesNotMatch(unclosedScript, /<script/i);
  assert.doesNotMatch(unclosedScript, /Fake/);

  // Nested, unclosed, and HTML5 edge-case comments must not leave residual <!-- markers.
  for (const payload of [
    '<!<!-- inner -->-- <h1>Fake</h1> -->',
    '<!<!-->-- <h1>Fake</h1> -->',
    '<!<!-->',
    '<!-- <h1>Fake</h1> --!>',
    '<!-- <h1>Fake</h1>',
  ]) {
    const stripped = stripCommentsAndRawElements(payload);
    assert.ok(!stripped.includes('<!--'), payload);
    assert.doesNotMatch(stripped, /Fake/, payload);
  }

  // Malformed </script\t\n bar> closing tags are still recognized on JSON-LD blocks
  // and normal valid identity markup passes intact.
  const malformedJsonLdPerson = person.replace('</script>', '</script\t\n bar>');
  const validWithNoise = document(
    `${identity}${projects}${writing}${contact}${malformedJsonLdPerson}` +
    '<!<!-- inner -->-- 1,500,000 -->' +
    '<scr<script></script>ipt>1,500,000</script\t\n bar>' +
    `${metrics}`,
  );
  assertIdentityContent(validWithNoise);
  assertRouteHeading(validWithNoise, 'Eric Caskey');
});
