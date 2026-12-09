import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeUrl, isInternalRoute } from '../src/utils/url';
import {
  ALLOWED_ADMIN_TRANSITIONS,
  DEFAULT_ADMIN_STATUS_NOTES,
  DEFAULT_SITE_SETTINGS,
  INITIAL_SERVICES,
  STATUS_CUSTOMER_DETAILS,
} from '../src/data/defaultCatalog';
import { ProjectStatus } from '../src/types/studio';

test('sanitizeUrl rejects javascript:, data:, vbscript:, protocol-relative, and control chars', () => {
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('  JaVaScRiPt:alert(document.cookie)'), '');
  assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeUrl('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeUrl('//evil.example/payload'), '');
  assert.equal(sanitizeUrl('/javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('https://evil.com\njavascript:alert(1)'), '');

  assert.equal(sanitizeUrl('https://www.instagram.com/_srxxeee_editz'), 'https://www.instagram.com/_srxxeee_editz');
  assert.equal(sanitizeUrl('/request-edit?service=svc_reels'), '/request-edit?service=svc_reels');
  assert.equal(sanitizeUrl('https://drive.google.com/file/d/123', { allowRelative: false }), 'https://drive.google.com/file/d/123');
  assert.equal(sanitizeUrl('/request-edit', { allowRelative: false }), '');
  assert.equal(sanitizeUrl('mailto:g03608160@gmail.com', { allowMailto: true }), 'mailto:g03608160@gmail.com');
  assert.equal(sanitizeUrl('mailto:g03608160@gmail.com'), '');
});

test('isInternalRoute strictly accepts clean single-slash app routes', () => {
  assert.equal(isInternalRoute('/admin'), true);
  assert.equal(isInternalRoute('/request-edit?upload=1'), true);
  assert.equal(isInternalRoute('//evil.com'), false);
  assert.equal(isInternalRoute('https://example.com'), false);
  assert.equal(isInternalRoute('/javascript:alert(1)'), false);
});

test('all 10 ProjectStatus states have customer details and admin default notes', () => {
  const allStatuses: ProjectStatus[] = [
    'Request Submitted',
    'Reviewing',
    'Accepted',
    'Editing in Progress',
    'Ready for Review',
    'Waiting for Customer Information',
    'Revision Requested',
    'Completed',
    'Rejected',
    'Cancelled',
  ];

  for (const status of allStatuses) {
    assert.ok(STATUS_CUSTOMER_DETAILS[status]?.headline, `Missing headline for ${status}`);
    assert.ok(STATUS_CUSTOMER_DETAILS[status]?.description, `Missing description for ${status}`);
    assert.ok(DEFAULT_ADMIN_STATUS_NOTES[status], `Missing default admin note for ${status}`);
    assert.ok(Array.isArray(ALLOWED_ADMIN_TRANSITIONS[status]), `Missing transitions array for ${status}`);
  }

  // Terminal states cannot be transitioned further
  assert.deepEqual(ALLOWED_ADMIN_TRANSITIONS['Completed'], []);
  assert.deepEqual(ALLOWED_ADMIN_TRANSITIONS['Rejected'], []);
  assert.deepEqual(ALLOWED_ADMIN_TRANSITIONS['Cancelled'], []);
});

test('default studio contact settings preserve verified owner email and Instagram link', () => {
  assert.equal(DEFAULT_SITE_SETTINGS.contactEmail, 'g03608160@gmail.com');
  assert.match(DEFAULT_SITE_SETTINGS.instagramLink, /^https:\/\/www\.instagram\.com\/_srxxeee_editz/);
  assert.ok(INITIAL_SERVICES.length >= 11);
});
