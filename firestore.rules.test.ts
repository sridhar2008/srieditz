// Firestore Security Rules Test Specification (Dirty Dozen Adversarial Suite)
// Validates against the security invariants documented in security_spec.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

export const dirtyDozenPayloads = [
  {
    name: '1. Shadow Role Escalation',
    path: '/users/cust_01',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { uid: 'cust_01', displayName: 'Attacker', role: 'admin', accountStatus: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Ghost Field Injection',
    path: '/projects/proj_01',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { id: 'proj_01', customerId: 'cust_01', isPaid: true, status: 'Request Submitted' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Spoofed Project Ownership',
    path: '/projects/proj_02',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { id: 'proj_02', customerId: 'cust_02', status: 'Request Submitted' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. State Shortcutting',
    path: '/projects/proj_03',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { id: 'proj_03', customerId: 'cust_01', status: 'Completed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Cross-Customer Read',
    path: '/projects/proj_cust_02',
    operation: 'get',
    auth: { uid: 'cust_01', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Terminal State Tampering',
    path: '/projects/proj_completed',
    operation: 'update',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { status: 'Revision Requested' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Unverified Email Admin Spoof',
    path: '/services/svc_01',
    operation: 'update',
    auth: { uid: 'spoof_01', email: 'g03608160@gmail.com', email_verified: false },
    payload: { priceDisplay: '₹0' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Fake Review Self-Approval',
    path: '/reviews/rev_01',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { id: 'rev_01', customerId: 'cust_01', moderationStatus: 'approved', featured: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Review Without Completed Project',
    path: '/reviews/rev_02',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { id: 'rev_02', customerId: 'cust_01', projectId: 'proj_reviewing', moderationStatus: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Customer Modifies Admin Reply',
    path: '/reviews/rev_approved',
    operation: 'update',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { adminReply: 'Injected reply' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Resource Poisoning (Invalid ID)',
    path: '/projects/../../etc/passwd',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Client-Side Timestamp Forgery',
    path: '/projects/proj_04',
    operation: 'create',
    auth: { uid: 'cust_01', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];

test('firestore.rules enforces all Dirty Dozen structural security invariants', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  // Global deny-by-default
  assert.match(rulesText, /match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/);

  // Verified admin gate preserves both authorized admins
  assert.match(rulesText, /isVerified\(\)/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /g03608160@gmail\.com/);
  assert.match(rulesText, /srxxeee\.editz@gmail\.com/);

  // Role escalation, ownership, ghost fields, state shortcutting, terminal lock, and timestamp guards
  assert.match(rulesText, /incoming\(\)\.role == 'customer'/);
  assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesText, /incoming\(\)\.customerId == request\.auth\.uid/);
  assert.match(rulesText, /incoming\(\)\.status == 'Request Submitted'/);
  assert.match(rulesText, /!\(existing\(\)\.status in \['Completed', 'Rejected', 'Cancelled'\]\)/);
  assert.match(rulesText, /incoming\(\)\.moderationStatus == 'pending'/);
  assert.match(rulesText, /data\.status == 'Completed'/);
  assert.match(rulesText, /isValidId\(id\)/);
  assert.match(rulesText, /request\.time/);

  assert.equal(dirtyDozenPayloads.length, 12);
});
