import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createApp, isConfiguredAdminEmail, validateMagicBytes } from '../server';

function makeToken(overrides: Partial<DecodedIdToken>): DecodedIdToken {
  return {
    aud: 'avian-iridium-54cnq',
    auth_time: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    firebase: { identities: {}, sign_in_provider: 'password' },
    iat: Math.floor(Date.now() / 1000),
    iss: 'https://securetoken.google.com/avian-iridium-54cnq',
    sub: overrides.uid || 'user_1',
    uid: overrides.uid || 'user_1',
    email: 'customer@example.com',
    email_verified: true,
    ...overrides,
  };
}

const VALID_PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex');
const VALID_PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF', 'utf8');

async function withServer(
  opts: Parameters<typeof createApp>[0],
  fn: (baseUrl: string, uploadsDir: string) => Promise<void>
) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sri-studio-test-'));
  const app = createApp({ ...opts, uploadsDir: tmpDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl, tmpDir);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('admin email verification enforces verified email flag', () => {
  assert.equal(isConfiguredAdminEmail('srxxeee.editz@gmail.com', true), true);
  assert.equal(isConfiguredAdminEmail('g03608160@gmail.com', true), true);
  assert.equal(isConfiguredAdminEmail('srxxeee.editz@gmail.com', false), false);
  assert.equal(isConfiguredAdminEmail('attacker@example.com', true), false);
});

test('validateMagicBytes blocks disguised HTML, SVG, and PE executables', () => {
  const htmlFake = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  assert.equal(validateMagicBytes(htmlFake, 'image/jpeg', 'photo.jpg').valid, false);

  const svgFake = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');
  assert.equal(validateMagicBytes(svgFake, 'image/png', 'icon.png').valid, false);

  const mzExe = Buffer.from('4d5a90000300000004000000ffff0000', 'hex');
  assert.equal(validateMagicBytes(mzExe, 'image/png', 'payload.exe').valid, false);

  assert.equal(validateMagicBytes(VALID_PNG, 'image/png', 'valid.png').valid, true);
  assert.equal(validateMagicBytes(VALID_PDF, 'application/pdf', 'brief.pdf').valid, true);
});

test('health, security headers, and CORS allowlist enforcement', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('x-powered-by'), null);

    // Allowed origin succeeds
    const allowedRes = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: 'https://sridhar2008.github.io' },
    });
    assert.equal(allowedRes.status, 200);
    assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'https://sridhar2008.github.io');

    // Disallowed origin rejected
    const blockedRes = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: 'https://evil-phishing.example' },
    });
    assert.equal(blockedRes.status, 403);
  });
});

test('authentication rejects missing/invalid Bearer tokens and blocks unverified admin spoofing', async () => {
  const tokens: Record<string, DecodedIdToken> = {
    cust_tok: makeToken({ uid: 'cust_1', email: 'cust@example.com', email_verified: true }),
    spoof_admin: makeToken({ uid: 'spoof_1', email: 'srxxeee.editz@gmail.com', email_verified: false }),
    real_admin: makeToken({ uid: 'admin_1', email: 'srxxeee.editz@gmail.com', email_verified: true }),
  };

  await withServer(
    {
      verifyIdToken: async (tok) => {
        if (!tokens[tok]) throw new Error('Invalid token');
        return tokens[tok];
      },
    },
    async (baseUrl) => {
      const noAuth = await fetch(`${baseUrl}/api/v1/auth/me`);
      assert.equal(noAuth.status, 401);

      const badAuth = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: 'Bearer forged_jwt' },
      });
      assert.equal(badAuth.status, 401);

      const custRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: 'Bearer cust_tok' },
      });
      const custBody = await custRes.json();
      assert.equal(custRes.status, 200);
      assert.equal(custBody.isAdmin, false);

      const spoofRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: 'Bearer spoof_admin' },
      });
      const spoofBody = await spoofRes.json();
      assert.equal(spoofRes.status, 200);
      assert.equal(spoofBody.isAdmin, false);

      const adminRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: 'Bearer real_admin' },
      });
      const adminBody = await adminRes.json();
      assert.equal(adminRes.status, 200);
      assert.equal(adminBody.isAdmin, true);
    }
  );
});

test('upload validation, atomic batch rollback, quota, signed media access, cross-user block, and deletion', async () => {
  const tokens: Record<string, DecodedIdToken> = {
    cust_a: makeToken({ uid: 'custA', email: 'a@example.com', email_verified: true }),
    cust_b: makeToken({ uid: 'custB', email: 'b@example.com', email_verified: true }),
    unverified: makeToken({ uid: 'unv1', email: 'unv@example.com', email_verified: false }),
    admin: makeToken({ uid: 'admin1', email: 'g03608160@gmail.com', email_verified: true }),
  };

  await withServer(
    {
      maxUserStorageBytes: 120, // Tiny quota for testing 413 cleanly
      mediaSigningSecret: 'test-signing-secret-0123456789abcdef',
      verifyIdToken: async (tok) => {
        if (!tokens[tok]) throw new Error('bad');
        return tokens[tok];
      },
    },
    async (baseUrl, uploadsDir) => {
      // 1. Unverified user upload rejected
      const unvForm = new FormData();
      unvForm.append('scope', 'proj_1');
      unvForm.append('files', new Blob([VALID_PNG], { type: 'image/png' }), 'test.png');
      const unvRes = await fetch(`${baseUrl}/api/v1/uploads`, {
        method: 'POST',
        headers: { Authorization: 'Bearer unverified' },
        body: unvForm,
      });
      assert.equal(unvRes.status, 403);

      // 2. Non-admin cannot upload into portfolio scope
      const portForm = new FormData();
      portForm.append('scope', 'portfolio');
      portForm.append('files', new Blob([VALID_PNG], { type: 'image/png' }), 'test.png');
      const portRes = await fetch(`${baseUrl}/api/v1/uploads`, {
        method: 'POST',
        headers: { Authorization: 'Bearer cust_a' },
        body: portForm,
      });
      assert.equal(portRes.status, 403);

      // 3. Atomic batch validation: 1 valid PNG + 1 disguised HTML -> fails 400 and leaves ZERO files on disk
      const mixedForm = new FormData();
      mixedForm.append('scope', 'proj_atomic');
      mixedForm.append('files', new Blob([VALID_PNG], { type: 'image/png' }), 'good.png');
      mixedForm.append('files', new Blob(['<html>bad</html>'], { type: 'image/jpeg' }), 'bad.jpg');
      const mixedRes = await fetch(`${baseUrl}/api/v1/uploads`, {
        method: 'POST',
        headers: { Authorization: 'Bearer cust_a' },
        body: mixedForm,
      });
      assert.equal(mixedRes.status, 400);
      assert.equal(fs.existsSync(path.join(uploadsDir, 'custA', 'proj_atomic')), false);

      // 4. Valid PDF upload succeeds
      const okForm = new FormData();
      okForm.append('scope', 'proj_a1');
      okForm.append('files', new Blob([VALID_PDF], { type: 'application/pdf' }), 'brief.pdf');
      const okRes = await fetch(`${baseUrl}/api/v1/uploads`, {
        method: 'POST',
        headers: { Authorization: 'Bearer cust_a' },
        body: okForm,
      });
      assert.equal(okRes.status, 201);
      const okBody = (await okRes.json()) as { files: Array<{ url: string }> };
      const uploadedUrl = okBody.files[0].url;
      assert.match(uploadedUrl, /^\/api\/v1\/uploads\/custA\/proj_a1\/\d+_[a-f0-9]+\.pdf$/);

      // 5. Storage quota enforcement (PDF was ~49 bytes, 2x PNG = 66 bytes -> exceed 120 bytes)
      const overForm = new FormData();
      overForm.append('scope', 'proj_a1');
      overForm.append('files', new Blob([Buffer.alloc(90, 0)], { type: 'application/pdf' }));
      // Make valid PDF > 80 bytes
      const bigPdf = Buffer.concat([VALID_PDF, Buffer.alloc(60, 0x20)]);
      const quotaForm = new FormData();
      quotaForm.append('scope', 'proj_a1');
      quotaForm.append('files', new Blob([bigPdf], { type: 'application/pdf' }), 'big.pdf');
      const quotaRes = await fetch(`${baseUrl}/api/v1/uploads`, {
        method: 'POST',
        headers: { Authorization: 'Bearer cust_a' },
        body: quotaForm,
      });
      assert.equal(quotaRes.status, 413);

      // 6. Unauthenticated GET rejected
      const anonMedia = await fetch(`${baseUrl}${uploadedUrl}`);
      assert.equal(anonMedia.status, 401);

      // 7. Customer B cannot sign or view Customer A's private file
      const signB = await fetch(`${baseUrl}/api/v1/media/sign`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer cust_b',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: uploadedUrl }),
      });
      assert.equal(signB.status, 403);

      const getB = await fetch(`${baseUrl}${uploadedUrl}`, {
        headers: { Authorization: 'Bearer cust_b' },
      });
      assert.equal(getB.status, 403);

      // 8. Owner signs URL -> no JWT token in query string -> retrieves PDF with sandbox CSP & attachment header
      const signA = await fetch(`${baseUrl}/api/v1/media/sign`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer cust_a',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: uploadedUrl }),
      });
      assert.equal(signA.status, 200);
      const { signedUrl } = (await signA.json()) as { signedUrl: string };
      assert.equal(signedUrl.includes('token='), false);
      assert.equal(signedUrl.includes('sig='), true);

      const getSigned = await fetch(`${baseUrl}${signedUrl}`);
      assert.equal(getSigned.status, 200);
      assert.equal(getSigned.headers.get('content-security-policy'), 'sandbox');
      assert.match(getSigned.headers.get('content-disposition') || '', /^attachment;/);

      // 9. Tampered signature rejected
      const tampered = signedUrl.slice(0, -4) + '0000';
      const getTampered = await fetch(`${baseUrl}${tampered}`);
      assert.equal(getTampered.status, 403);

      // 10. Admin can read private file
      const getAdmin = await fetch(`${baseUrl}${uploadedUrl}`, {
        headers: { Authorization: 'Bearer admin' },
      });
      assert.equal(getAdmin.status, 200);

      // 11. Customer B cannot delete Customer A's file, Owner A can delete
      const delB = await fetch(`${baseUrl}${uploadedUrl}`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer cust_b' },
      });
      assert.equal(delB.status, 403);

      const delA = await fetch(`${baseUrl}${uploadedUrl}`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer cust_a' },
      });
      assert.equal(delA.status, 200);

      const afterDel = await fetch(`${baseUrl}${uploadedUrl}`, {
        headers: { Authorization: 'Bearer cust_a' },
      });
      assert.equal(afterDel.status, 404);
    }
  );
});

test('Turnstile route enforces replay protection and AI route validates untrusted outputs', async () => {
  const prevSecret = process.env.TURNSTILE_SECRET_KEY;
  process.env.TURNSTILE_SECRET_KEY = 'secret-test-key';

  const tokens: Record<string, DecodedIdToken> = {
    cust: makeToken({ uid: 'cust1', email: 'c@example.com', email_verified: true }),
    unv: makeToken({ uid: 'unv1', email: 'u@example.com', email_verified: false }),
  };

  try {
    await withServer(
      {
        verifyIdToken: async (t) => {
          if (!tokens[t]) throw new Error('bad');
          return tokens[t];
        },
        verifyTurnstileRemote: async (token) => ({ success: token === 'valid-cf-token' }),
        aiGenerateContent: async () => ({
          recommendedService: 'Nonexistent Malicious Service',
          suggestedStyle: 'Warm cinematic gold tones',
          checklist: ['Tip 1', 'Tip 2', 'Tip 3', 'Extra Tip 4'],
        }),
      },
      async (baseUrl) => {
        const missingTok = await fetch(`${baseUrl}/api/v1/verify-turnstile`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.equal(missingTok.status, 400);

        const okCf = await fetch(`${baseUrl}/api/v1/verify-turnstile`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: 'valid-cf-token' }),
        });
        assert.equal(okCf.status, 200);

        // Replay of same token blocked
        const replayCf = await fetch(`${baseUrl}/api/v1/verify-turnstile`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: 'valid-cf-token' }),
        });
        assert.equal(replayCf.status, 403);

        // AI route rejects unverified user
        const unvAi = await fetch(`${baseUrl}/api/v1/ai/suggest`, {
          method: 'POST',
          headers: {
            Authorization: 'Bearer unv',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ brief: 'Please color grade my wedding reel' }),
        });
        assert.equal(unvAi.status, 403);

        // AI route validates catalog allowlist & truncates checklist to 3 items
        const okAi = await fetch(`${baseUrl}/api/v1/ai/suggest`, {
          method: 'POST',
          headers: {
            Authorization: 'Bearer cust',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ brief: 'Please color grade my wedding reel' }),
        });
        assert.equal(okAi.status, 200);
        const aiData = (await okAi.json()) as {
          recommendedService: string;
          checklist: string[];
        };
        assert.equal(aiData.recommendedService, 'Mobile Photo Editing');
        assert.equal(aiData.checklist.length, 3);
      }
    );
  } finally {
    if (prevSecret === undefined) {
      delete process.env.TURNSTILE_SECRET_KEY;
    } else {
      process.env.TURNSTILE_SECRET_KEY = prevSecret;
    }
  }
});
