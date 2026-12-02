import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import EmbeddedPostgres from 'embedded-postgres'
import nock from 'nock'

test('scheduled application lifecycle in an isolated PostgreSQL cluster', async (t) => {
  const socket = createServer().listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => socket.once('listening', resolve))
  const port = (socket.address() as { port: number }).port
  await new Promise<void>((resolve) => socket.close(() => resolve()))
  const databaseDir = await mkdtemp(join(tmpdir(), 'jobflow-test-'))
  const password = randomUUID()
  const pg = new EmbeddedPostgres({
    databaseDir,
    user: 'postgres',
    password,
    port,
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: process.env.DEBUG_PG ? console.log : () => {},
    initdbFlags: ['--encoding=UTF8'],
  })
  await pg.initialise()
  const pgCtl = join(
    process.cwd(),
    'node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe',
  )
  if (process.platform === 'win32') {
    execFileSync(
      pgCtl,
      [
        'start',
        '-D',
        databaseDir,
        '-o',
        '-p ' + port + ' -h 127.0.0.1',
        '-l',
        join(databaseDir, 'server.log'),
        '-w',
      ],
      { windowsHide: true, stdio: 'ignore' },
    )
  } else await pg.start()
  console.log('PostgreSQL ready')
  let disconnect = async () => {}
  t.after(async () => {
    await disconnect()
    nock.cleanAll()
    nock.enableNetConnect()
    if (process.platform === 'win32') {
      execFileSync(pgCtl, ['stop', '-D', databaseDir, '-m', 'fast', '-w'], {
        windowsHide: true,
        stdio: 'ignore',
      })
      await rm(databaseDir, { recursive: true })
    } else await pg.stop()
  })
  const domain = 'sandbox123.mailgun.org',
    recipient = 'fixture@training.test'
  Object.assign(process.env, {
    DATABASE_URL:
      'postgresql://postgres:' + password + '@127.0.0.1:' + port + '/postgres?sslmode=disable',
    MAIL_MODE: 'sandbox',
    MAILGUN_DOMAIN: domain,
    MAILGUN_API_KEY: 'fixture',
    MAILGUN_WEBHOOK_SIGNING_KEY: 'fixture-signing',
    MAILGUN_TEST_RECIPIENT: recipient,
    GROK_API_KEY: 'fixture',
    GROK_BASE_URL: 'https://fixture-ai.test/v1',
    CRON_SECRET: 'fixture-cron',
  })
  execFileSync(
    process.execPath,
    [
      'node_modules/prisma/build/index.js',
      'db',
      'push',
      '--schema',
      'tests/fixtures/legacy.prisma',
      '--skip-generate',
    ],
    { stdio: 'pipe' },
  )
  const legacy = pg.getPgClient('postgres', '127.0.0.1')
  await legacy.connect()
  try {
    await legacy.query(
      'INSERT INTO "User" (id,"clerkId",email,"updatedAt","autoHunt") VALUES (\'legacy\',\'legacy\',\'legacy@example.test\',NOW(),true)',
    )
    await legacy.query(await readFile('prisma/upgrade-auto-hunt.sql', 'utf8'))
    for (let i = 0; i < 2; i++)
      await legacy.query(await readFile('prisma/upgrade-daily-drafts.sql', 'utf8'))
    const old = await legacy.query('SELECT * FROM "User" WHERE id=\'legacy\'')
    assert.equal(old.rows[0].autoHunt, false)
    assert.equal(old.rows[0].dailyQuota, 3)
  } finally {
    await legacy.end()
  }
  console.log('Legacy upgrade passed')
  const { prisma } = await import('../lib/prisma')
  disconnect = () => prisma.$disconnect()
  const { storeResume, downloadResume } = await import('../lib/resume-storage')
  const { GET: cron } = await import('../app/api/cron/hunt/route')
  const { POST: webhook } = await import('../app/api/webhooks/mailgun/route')
  const { dispatch } = await import('../lib/dispatch')
  const [a, b] = await Promise.all(
    ['alpha', 'beta'].map((id) =>
      prisma.user.create({ data: { clerkId: id, email: id + '@example.test' } }),
    ),
  )
  const evidence = 'I documented Windows printer tickets in a school lab.'
  for (const ext of ['txt', 'pdf', 'docx']) {
    const bytes = await readFile(join('tests', 'fixtures', 'cv.' + ext))
    console.log('Checking', ext)
    const cv = await storeResume(a.id, new File([new Uint8Array(bytes)], 'cv.' + ext))
    assert.ok('success' in cv, ext + ' extraction')
    assert.ok(cv.preview.includes(evidence))
    assert.deepEqual((await downloadResume(a.clerkId, null))?.bytes, bytes)
  }
  console.log('PDF, DOCX and TXT round-tripped')
  const version = (await prisma.profile.findUniqueOrThrow({ where: { userId: a.id } }))
    .currentResumeId!
  assert.equal(await downloadResume(b.clerkId, version), null)
  const bad = await storeResume(a.id, new File(['invalid'], 'bad.pdf'))
  assert.ok('error' in bad)
  assert.equal((await downloadResume(a.clerkId, null))?.filename, 'cv.docx')
  const replacement = await storeResume(a.id, new File([evidence + ' Updated.'], 'new.txt'))
  assert.ok('success' in replacement)
  const settings = { autoHunt: true, dailyQuota: 1, huntResumeId: version }
  await prisma.user.update({ where: { id: a.id }, data: settings })

  const listing = {
    id: 1,
    title: 'Junior IT Support',
    company_name: 'Fixture One',
    candidate_required_location: 'Worldwide',
    description:
      'Junior IT support training, no experience required. Send your CV to ' + recipient + '.',
    url: 'https://training.test/open',
  }
  const listings = [
    listing,
    { ...listing, id: 2, company_name: 'Fixture Two' },
    { ...listing, id: 3, company_name: 'Portal', description: 'Training. Use our portal.' },
    { ...listing, id: 4, company_name: 'Unclear', candidate_required_location: 'Remote' },
    { ...listing, id: 5, company_name: 'Expired', expiration_date: '2020-01-01' },
    {
      ...listing,
      id: 6,
      company_name: 'Same contact',
      description: 'Email privacy@training.test about data protection.',
    },
  ]
  listings.forEach((job) => {
    job.url += '/' + job.id
  })
  listings.push({
    ...listings[0],
    title: 'Junior IT Support (copy)',
    url: listings[0].url + '?utm_source=feed',
  })
  nock.disableNetConnect()
  nock('https://remotive.com')
    .persist()
    .get('/api/remote-jobs')
    .query(true)
    .reply(200, { jobs: listings })
  nock('https://www.myjobmag.com')
    .persist()
    .get('/feeds/ng/jobsxml_by_categories.xml')
    .reply(
      200,
      '<rss><channel><item><title>Junior IT Support at Actual Employer</title><position>Junior IT Support</position><company>Expired XML</company><link>https://training.test/closed</link><expiryDate>2020-01-01</expiryDate><description>Closed</description></item></channel></rss>',
    )
  nock('https://boards-api.greenhouse.io').persist().get(/.*/).reply(200, { jobs: [] })
  nock('https://api.lever.co').persist().get(/.*/).reply(200, [])
  nock('https://remoteok.com').persist().get('/api').reply(200, [])
  nock('https://www.arbeitnow.com').persist().get('/api/job-board-api').reply(200, { data: [] })
  nock('https://jobicy.com').persist().get(/.*/).reply(200, { jobs: [] })
  nock('https://fixture-ai.test')
    .persist()
    .post('/v1/chat/completions')
    .reply(200, async (request: Request) => {
      assert.ok((await request.text()).includes(evidence))
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                letter: evidence + ' I would welcome the opportunity to contribute.',
                missing: [],
                evidence: [evidence],
              }),
            },
          },
        ],
      }
    })
  let sends = 0
  let sentBody = Buffer.alloc(0)
  const attachment = await readFile('tests/fixtures/cv.docx')
  nock('https://api.mailgun.net')
    .persist()
    .post('/v3/' + domain + '/messages')
    .reply(200, async (request: Request) => {
      sentBody = Buffer.from(await request.arrayBuffer())
      sends++
      return { id: '<accepted-' + sends + '@' + domain + '>', message: 'Queued' }
    })
  const tick = () =>
    cron(
      new Request('http://localhost/api/cron/hunt', {
        headers: { authorization: 'Bearer fixture-cron' },
      }),
    )
  assert.equal((await cron(new Request('http://localhost/api/cron/hunt'))).status, 401)
  console.log('Starting overlapping cron requests')
  const runs = await Promise.all([tick(), tick()])
  console.log('Overlapping runs completed')
  for (const run of runs) assert.equal(run.status, 200, JSON.stringify(await run.json()))
  assert.equal(
    sends,
    1,
    JSON.stringify(
      await prisma.application.findMany({
        select: { company: true, delivery: true, reviewReason: true, applyEmail: true },
      }),
    ),
  )
  assert.ok(sentBody.includes(attachment), 'exact pinned CV bytes')
  for (const value of [recipient, 'filename="cv.docx"', evidence, 'reply-'])
    assert.ok(sentBody.includes(value), value)
  assert.equal((await tick()).status, 200)
  assert.equal(sends, 1)
  const apps = await prisma.application.findMany({ where: { userId: a.id } })
  assert.equal(apps.length, 5)
  assert.ok(apps.every((app) => app.coverLetter.includes(evidence)))
  const submitted = apps.find((app) => app.delivery === 'submitted')!
  assert.ok(submitted.submittedAt)
  assert.equal(submitted.resumeId, version)
  assert.ok(apps.find((app) => app.company === 'Portal')?.reviewReason)
  assert.ok(apps.find((app) => app.company === 'Unclear')?.reviewReason)
  assert.equal(await dispatch(b.id, submitted.id, false), 'Application unavailable.')
  assert.equal(await prisma.application.count({ where: { userId: b.id } }), 0)
  const sig = () => {
    const timestamp = String(Math.floor(Date.now() / 1000)),
      token = randomUUID()
    return {
      timestamp,
      token,
      signature: createHmac('sha256', 'fixture-signing')
        .update(timestamp + token)
        .digest('hex'),
    }
  }
  const reply = (signature = sig()) =>
    webhook(
      new Request('http://localhost/webhook', {
        method: 'POST',
        body: new URLSearchParams({
          ...signature,
          sender: recipient,
          recipient: 'reply-' + submitted.id + '@' + domain,
          subject: 'Interview',
          'body-plain': 'Can we meet?',
          'Message-Id': '<fixture-reply@test>',
        }),
      }),
    )
  assert.equal((await reply({ ...sig(), signature: 'invalid' })).status, 403)
  assert.equal((await reply()).status, 200)
  await reply()
  assert.equal(
    await prisma.email.count({
      where: { userId: a.id, applicationId: submitted.id, direction: 'inbound' },
    }),
    1,
  )
  assert.equal(await prisma.email.count({ where: { userId: b.id } }), 0)
  await webhook(
    new Request('http://localhost/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        signature: sig(),
        'event-data': { event: 'delivered', 'user-variables': { attempt: submitted.attemptKey } },
      }),
    }),
  )
  assert.equal(
    (await prisma.application.findUniqueOrThrow({ where: { id: submitted.id } })).delivery,
    'delivered',
  )
  await prisma.user.update({ where: { id: a.id }, data: { autoHunt: false, dailyQuota: 3 } })
  assert.equal((await tick()).status, 200)
  assert.equal(sends, 1)
  const second =
    apps.find((app) => app.company === 'Fixture Two' && !app.submittedAt) ||
    apps.find((app) => app.company === 'Fixture One' && !app.submittedAt)!
  assert.equal(await dispatch(a.id, second.id, true), 'Paused or needs review.')
  await prisma.application.update({
    where: { id: second.id },
    data: {
      delivery: 'queued',
      attemptedAt: new Date(Date.now() - 120_000),
      attemptKey: 'uncertain',
    },
  })
  nock('https://api.mailgun.net')
    .get('/v3/' + domain + '/events')
    .query({ 'message-id': 'uncertain@' + domain })
    .reply(200, { items: [{ event: 'accepted' }], paging: {} })
  assert.equal((await tick()).status, 200)
  assert.equal(
    (await prisma.application.findUniqueOrThrow({ where: { id: second.id } })).delivery,
    'submitted',
  )
  assert.equal(sends, 1)
  const { assess } = await import('../lib/discovery')
  const { fetchNigeriaJobs } = await import('../lib/nigeria-jobs')
  const [conflict] = await fetchNigeriaJobs()
  assert.equal(conflict.company, 'Actual Employer')
  assert.match(assess(conflict, null)!.reason, /Conflicting employer/)
  const { localDraft } = await import('../lib/local-draft')
  const vacancy = {
    title: 'Marketing Intern',
    location: 'Nigeria',
    company: 'T',
    remote: false,
    url: listing.url,
    description: 'Training',
  }
  assert.ok(assess(vacancy, null)?.dailyCandidate)
  assert.ok(assess({ ...vacancy, title: 'Graduate Programme' }, null)?.dailyCandidate)
  assert.equal(
    assess({ ...vacancy, title: 'Senior Engineer', description: 'Mentor interns' }, null),
    null,
  )
  assert.equal(
    assess({ ...vacancy, title: 'Customer Support', description: 'Keep it simple' }, null),
    null,
  )
  assert.equal(assess({ ...vacancy, remote: true, location: 'USA' }, null)?.dailyCandidate, false)
  assert.match(assess({ ...vacancy, remote: true, location: '' }, null)!.reason, /eligibility/)
  const allStates = assess(
    { ...vacancy, source: 'myjobmag', location: 'All', title: 'Project Manager (Intern)' },
    null,
  )
  assert.ok(allStates?.dailyCandidate && allStates.needsReview)
  const excerpt = 'I completed marketing training at school.'
  const starter = localDraft(excerpt + '\nContact skills@private.test', vacancy)
  assert.ok(starter.includes(excerpt) && !starter.includes('@'))
  await storeResume(b.id, new File([evidence], 'pinned.txt'))
  const pinned = (await prisma.profile.findUniqueOrThrow({ where: { userId: b.id } }))
    .currentResumeId
  await storeResume(b.id, new File(['Newer CV for this test account only.'], 'latest.txt'))
  await prisma.user.update({
    where: { id: b.id },
    data: { draftHunt: true, huntResumeId: pinned, dailyQuota: 2 },
  })
  process.env.MAIL_MODE = 'off'
  const daily = await Promise.all([tick(), tick()])
  for (const run of daily) assert.equal(run.status, 200)
  const saved = await prisma.application.findMany({ where: { userId: b.id } })
  assert.equal(saved.length, 2)
  assert.ok(
    saved.every(
      (d) =>
        d.resumeId === pinned &&
        d.source === 'daily-draft' &&
        d.coverLetter.includes(evidence) &&
        d.reviewReason &&
        !d.submittedAt,
    ),
  )
  assert.equal((await (await tick()).json()).processed, 0)
  process.env.MAIL_MODE = 'sandbox'
  await prisma.user.update({ where: { id: b.id }, data: { draftDay: '2000-01-01', dailyQuota: 1 } })
  assert.equal((await (await tick()).json()).processed, 1)
  assert.equal(sends, 1)
  await prisma.user.update({ where: { id: b.id }, data: { draftHunt: false, dailyQuota: 3 } })
  assert.equal((await (await tick()).json()).processed, 0)
  const manual = apps.find((app) => app.company === 'Unclear')!
  nock.cleanAll()
  nock('https://api.mailgun.net')
    .post('/v3/' + domain + '/messages')
    .reply(403, { message: 'Recipient rejected' })
  assert.equal(await dispatch(a.id, manual.id, false), 'Provider rejected the send.')
  const failed = await prisma.application.findUniqueOrThrow({ where: { id: manual.id } })
  assert.equal(failed.delivery, 'failed')
  assert.equal(failed.submittedAt, null)
  nock('https://api.mailgun.net')
    .get('/v3/' + domain + '/events')
    .query(true)
    .reply(200, { items: [], paging: {} })
  nock('https://api.mailgun.net')
    .post('/v3/' + domain + '/messages')
    .reply(200, { id: '<manual@test>', message: 'Queued' })
  await Promise.all([dispatch(a.id, manual.id, false), dispatch(a.id, manual.id, false)])
  assert.equal(
    (await prisma.application.findUniqueOrThrow({ where: { id: manual.id } })).delivery,
    'submitted',
  )
  assert.equal(
    await prisma.email.count({ where: { applicationId: manual.id, direction: 'outbound' } }),
    1,
  )
})
