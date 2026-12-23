/*!
 * Vince AI Ltd — Central Commercial Package Configuration
 * Single maintainable source for package names, pricing, timelines, and scope.
 * Note: Packages marked `proposed_pending_ceo_approval` are displayed for
 * enquiry scoping only; no live payment collection is active.
 */
(function (root) {
  'use strict';

  var PACKAGES = [
    {
      id: 'discovery-consultation',
      tier: 1,
      name: 'Free Discovery Consultation',
      price: '£0',
      billing: '15 minutes',
      timeline: 'Reply within 1 working day',
      approvalStatus: 'approved',
      ctaLabel: 'Request a Free Consultation',
      ctaHref: 'book-consultation.html?package=discovery-consultation'
    },
    {
      id: 'workflow-review',
      tier: 2,
      name: 'Workflow & Booking Review',
      price: '£295',
      billing: 'fixed fee',
      timeline: '2 working days after walkthrough & payment',
      approvalStatus: 'proposed_pending_ceo_approval',
      featured: true,
      ctaLabel: 'Request My Workflow Review',
      ctaHref: 'book-consultation.html?package=workflow-review'
    },
    {
      id: 'digital-process-assessment',
      tier: 3,
      name: 'Digital Process Assessment',
      price: 'From £750',
      billing: 'fixed scope',
      timeline: '3 to 4 working days',
      approvalStatus: 'proposed_pending_ceo_approval',
      ctaLabel: 'Request Process Assessment',
      ctaHref: 'book-consultation.html?package=digital-process-assessment'
    },
    {
      id: 'small-business-automation',
      tier: 4,
      name: 'Small Business Automation',
      price: 'From £1,500',
      billing: 'fixed scope',
      timeline: '5 to 10 working days',
      approvalStatus: 'proposed_pending_ceo_approval',
      ctaLabel: 'Scope Small Business Automation',
      ctaHref: 'book-consultation.html?package=small-business-automation'
    },
    {
      id: 'ai-readiness-audit',
      tier: 5,
      name: 'AI Readiness Audit',
      price: 'From £3,500',
      billing: 'fixed scope',
      timeline: '5 working days',
      approvalStatus: 'verified',
      ctaLabel: 'Request AI Readiness Audit',
      ctaHref: 'book-consultation.html?package=ai-readiness-audit'
    },
    {
      id: 'automation-sprint',
      tier: 6,
      name: 'Automation Sprint',
      price: 'From £9,000',
      billing: 'fixed scope',
      timeline: '2 weeks',
      approvalStatus: 'verified',
      ctaLabel: 'Request an Automation Sprint',
      ctaHref: 'book-consultation.html?package=automation-sprint'
    },
    {
      id: 'managed-technology-support',
      tier: 7,
      name: 'Managed Technology Support',
      price: 'From £1,850',
      billing: 'per month',
      timeline: 'Monthly rolling or quarterly',
      approvalStatus: 'proposed_pending_ceo_approval',
      ctaLabel: 'Discuss Managed Support',
      ctaHref: 'book-consultation.html?package=managed-technology-support'
    }
  ];

  root.VINCE_PACKAGES = {
    currency: 'GBP',
    vatNote: 'All fees shown exclude UK VAT where applicable, subject to VAT registration verification prior to invoicing.',
    packages: PACKAGES,
    byId: function (id) {
      return PACKAGES.find(function (p) { return p.id === id; }) || null;
    }
  };
})(window);
