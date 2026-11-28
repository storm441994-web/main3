import { Router } from 'express';

export function createDocsRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'engineers-syndicate-api',
      nonFinancialPlatform: true,
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/docs', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'Egyptian Engineers Syndicate Digital Platform API (Beheira Anchor)',
        version: '1.0.0',
        description:
          'Unified non-financial Backend API powering Member Web Portal, Mobile App, Vendor Onboarding Portal, and Admin & Support Quick-Lookup Dashboard.',
      },
      paths: {
        '/api/v1/health': { get: { summary: 'Health check' } },
        '/api/v1/auth/login': { post: { summary: 'Authenticate user / admin with MFA' } },
        '/api/v1/auth/register-member': { post: { summary: 'Register engineer & verify against registry' } },
        '/api/v1/me': { get: { summary: 'Current user profile & scope' } },
        '/api/v1/geography/governorates': { get: { summary: 'List 27 governorates (Beheira default)' } },
        '/api/v1/geography/localities': { get: { summary: 'List localities for a governorate' } },
        '/api/v1/family': { get: { summary: 'List member family records' } },
        '/api/v1/family/verification-requests': { post: { summary: 'Submit family member & kinship proof' } },
        '/api/v1/passes': { get: { summary: 'List active digital passes for member & approved family' } },
        '/api/v1/passes/activate': { post: { summary: 'Generate short-lived signed QR token' } },
        '/api/v1/vendors': { get: { summary: 'Public directory of LIVE published vendors only' } },
        '/api/v1/vendor/applications': { post: { summary: 'Create vendor onboarding application' } },
        '/api/v1/vendor/applications/{vendorId}/generate-contract': { post: { summary: 'Generate printable contract PDF' } },
        '/api/v1/vendor/applications/{vendorId}/submit': { post: { summary: 'Upload signed contract for review' } },
        '/api/v1/vendor/offers/{offerId}/change-request': { post: { summary: 'Request offer edit without changing live offer' } },
        '/api/v1/vendor/verify-pass': { post: { summary: 'Verify member/family QR token at branch' } },
        '/api/v1/admin/contracts/{contractId}/decisions': { post: { summary: 'Approve/Correction/Reject vendor contract' } },
        '/api/v1/admin/search': { get: { summary: 'Instant Arabic quick-lookup & WhatsApp reply preview' } },
        '/api/v1/committees': { get: { summary: 'List committees & members' } },
        '/api/v1/news': { get: { summary: 'List published news & board decisions' } },
        '/api/v1/events/{id}/book': { post: { summary: 'Non-financial atomic seat booking' } },
        '/api/v1/education': { get: { summary: 'Educational resources & honor roll' } },
        '/api/v1/library': { get: { summary: 'Engineering library & volunteer experts' } },
        '/api/v1/careers': { get: { summary: 'Jobs, grants, & privacy-controlled CVs' } },
        '/api/v1/tenders': { get: { summary: 'Non-financial B2B & tenders directory' } },
        '/api/v1/social': { get: { summary: 'Trips, clubs, & volunteer convoys' } },
        '/api/v1/complaints': { get: { summary: 'List complaints' }, post: { summary: 'Log complaint' } },
        '/api/v1/vendor-suggestions': { post: { summary: 'Suggest new vendor' } },
        '/api/v1/files/private/{id}': { get: { summary: 'Authorized private file stream' } },
      },
    });
  });

  return router;
}
