// Illustrative demo data for the hackathon walkthrough. Not real organizational decisions.
const D = (o) => ({
  summary: o.decision, source_type: 'Demo', source_url: '', confidence: 0.9, evidence_verified: true,
  history: [], superseded_by: null, ...o,
});

export const SEED = [
  D({
    key: 'redis-payments', title: 'Avoid Redis for payment session state', category: 'Architecture', status: 'active',
    decision: 'Do not use Redis to cache or store payment session state. Keep it in PostgreSQL with short-lived rows.',
    reasoning: ['Cache invalidation is error-prone for in-flight transactions', 'Stale reads risk double charges', 'Redis persistence guarantees did not meet audit requirements'],
    alternatives_rejected: ['Redis caching', 'Memcached'], technology: ['Redis', 'Payments', 'PostgreSQL'],
    owner: 'Architecture Guild', created_at: '2026-03-12', source_id: 'DEMO-ADR-12',
    evidence_quote: 'We evaluated Redis for payment sessions and rejected it because stale reads could cause double charges.',
  }),
  D({
    key: 'postgres-primary', title: 'PostgreSQL is the primary datastore', category: 'Data', status: 'active',
    decision: 'Use PostgreSQL for all transactional services. New services need an exception review to use another database.',
    reasoning: ['Team expertise and operational maturity', 'JSONB covers most document-style needs', 'One backup and recovery process'],
    alternatives_rejected: ['MongoDB', 'DynamoDB'], technology: ['PostgreSQL', 'MongoDB'],
    owner: 'Platform Team', created_at: '2026-01-20', source_id: 'DEMO-ADR-03',
    evidence_quote: 'Decision: PostgreSQL is our default transactional store; other databases require an exception review.',
  }),
  D({
    key: 'jwt-short', title: 'Short-lived JWTs with refresh rotation', category: 'Security', status: 'active',
    decision: 'Access tokens expire in 15 minutes. Refresh tokens rotate on every use and are stored in httpOnly cookies, never in localStorage.',
    reasoning: ['Limits blast radius of token theft', 'localStorage is readable by any injected script'],
    alternatives_rejected: ['Long-lived API tokens', 'Tokens in localStorage'], technology: ['JWT', 'Authentication', 'localStorage'],
    owner: 'Security Team', created_at: '2026-05-02', source_id: 'DEMO-SEC-07',
    evidence_quote: 'Refresh tokens must rotate on every use and must never be stored in localStorage.',
  }),
  D({
    key: 'kafka-events', title: 'Kafka for cross-service events', category: 'Infrastructure', status: 'active',
    decision: 'Use Kafka for cross-service domain events. RabbitMQ is not approved for new services.',
    reasoning: ['Replayable event log for audits', 'Existing managed Kafka offering'],
    alternatives_rejected: ['RabbitMQ', 'SNS/SQS fan-out'], technology: ['Kafka', 'RabbitMQ', 'Messaging'],
    owner: 'Platform Team', created_at: '2026-04-09', source_id: 'DEMO-ADR-19',
    evidence_quote: 'RabbitMQ is not approved for new services; use Kafka topics for domain events.',
  }),
  D({
    key: 'no-direct-db', title: 'Frontend services never access databases directly', category: 'Architecture', status: 'active',
    decision: 'Only backend services may connect to databases. Frontends and BFFs call internal APIs.',
    reasoning: ['Centralised authorization', 'Schema changes stay behind API contracts'],
    alternatives_rejected: ['Direct database access from BFF', 'Client-side database SDKs'], technology: ['API', 'BFF', 'Database'],
    owner: 'Architecture Guild', created_at: '2026-02-17', source_id: 'DEMO-ADR-05',
    evidence_quote: 'BFF layers must not hold database credentials. All data access goes through service APIs.',
  }),
  D({
    key: 'otel', title: 'OpenTelemetry for tracing', category: 'Infrastructure', status: 'active',
    decision: 'Instrument services with OpenTelemetry. Vendor-specific tracing agents are not allowed in application code.',
    reasoning: ['Avoids vendor lock-in', 'One instrumentation standard'],
    alternatives_rejected: ['Vendor-specific tracing SDKs'], technology: ['OpenTelemetry', 'Observability'],
    owner: 'SRE', created_at: '2026-06-14', source_id: 'DEMO-ADR-24',
    evidence_quote: 'All services use OpenTelemetry; vendor agents must not appear in application code.',
  }),
  D({
    key: 'mongo-catalog', title: 'MongoDB for the product catalog', category: 'Data', status: 'superseded',
    decision: 'Store the product catalog in MongoDB.',
    reasoning: ['Flexible schema for early product exploration'],
    alternatives_rejected: [], technology: ['MongoDB', 'Catalog'],
    owner: 'Catalog Team', created_at: '2025-08-30', source_id: 'DEMO-ADR-01', superseded_by: 'postgres-primary',
    evidence_quote: 'Catalog data will live in MongoDB while the schema is still changing.',
    history: [{ at: '2026-01-20', note: 'Superseded by the PostgreSQL primary datastore decision' }],
  }),
  D({
    key: 'cand-feature-flags', title: 'Adopt server-side feature flags', category: 'Process', status: 'candidate',
    decision: 'Release risky changes behind server-side feature flags instead of long-lived branches.',
    reasoning: ['Shorter merge cycles'], alternatives_rejected: ['Long-lived release branches'], technology: ['Feature flags', 'Release'],
    owner: '', created_at: '2026-11-20', source_id: 'DEMO-RETRO-31', confidence: 0.62,
    evidence_quote: 'We agreed to try feature flags instead of long-lived release branches.',
  }),
  D({
    key: 'cand-rate-limit', title: 'Rate limit public APIs at the gateway', category: 'Security', status: 'candidate',
    decision: 'Enforce rate limits at the API gateway, not inside individual services.',
    reasoning: [], alternatives_rejected: ['Per-service rate limiting'], technology: ['API gateway', 'Rate limiting'],
    owner: '', created_at: '2026-11-22', source_id: 'DEMO-SEC-12', confidence: 0.48, evidence_verified: false, evidence_quote: '',
  }),
];
