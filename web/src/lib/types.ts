// Response shapes of the FastAPI backend (see modules/*/schema.py). Only the fields the UI uses are typed.

export interface GovBadge {
  module: string
  latency_ms: number
  schema_valid: boolean
  confidence_score: number | null
  drift_flag: boolean
  bias_flag: boolean
  hallucination_flag: boolean
  llm_mode: string
  audit_id: string
  timestamp: string
}

export interface Station {
  code: string
  name: string
  state?: string | null
  zone?: string | null
  lat?: number | null
  lon?: number | null
  trains_halting?: number
}

export interface TrainLite {
  number: string
  name: string
  source: string
  destination: string
  departure: string
  arrival: string
  type?: string
  classes: string[]
  punctuality_pct?: number | null
}

export interface RouteHalt extends Station {
  seq: number
  arrival: string | null
  departure: string | null
  day: number
  km: number
}

export interface TrainRoute {
  number: string
  name: string
  source: string
  destination: string
  classes: string[]
  halts: RouteHalt[]
}

// ── M1 Ticket ────────────────────────────────────────────────────────────────
export interface ShapItem {
  feature: string
  feature_name: string
  value: unknown
  contribution: number
  impact: string
}

export interface TicketResponse {
  pnr_status_prediction: string
  confirmation_probability: number
  estimated_berth_type: string
  berth_probability_breakdown: Record<string, number>
  shap_explanation: ShapItem[]
  booking_advisory: string
  confidence_score: number
  status_probabilities: Record<string, number>
  historical_insights: Record<string, unknown> & {
    comparable_bookings?: number
    scope?: string
    historical_confirmed_pct?: number
    historical_rac_pct?: number
    historical_wl_pct?: number
    cancellation_rate_pct?: number
    this_train_confirmed_pct?: number
    confirmed_pct_by_month?: Record<string, number>
  }
  berth_estimate_basis: string
  model_version: string
  governance_telemetry?: GovBadge
}

// ── M2 Recommender ──────────────────────────────────────────────────────────
export interface Recommendation {
  rank: number
  train_number: string
  train_name: string
  departure_time: string
  arrival_time: string
  duration_hours: number
  available_classes: string[]
  fare_estimate_inr: number
  fare_class: string
  punctuality_score: number
  comfort_score: number
  composite_score: number
  recommendation_reason: string
  source: string
  destination: string
  tags: string[]
  factor_scores: Record<string, number>
  factor_contributions: Record<string, number>
  confirmation_odds: number | null
  meets_constraints: boolean
}

export interface ConnectionLeg {
  train_number: string
  train_name: string
  source: string
  destination: string
  departure_time: string
  arrival_time: string
  duration_hours: number
  fare_inr: number
}

export interface ConnectionOption {
  via: string
  legs: ConnectionLeg[]
  layover_minutes: number
  total_hours: number
  total_fare_inr: number
  within_budget: boolean
}

export interface RecommendResponse {
  recommendations: Recommendation[]
  persona_applied: string
  weights_used: Record<string, number>
  disparate_impact_ratio: number
  bias_flag: boolean
  personalisation: Record<string, unknown>
  message: string | null
  connections: ConnectionOption[]
  governance_telemetry?: GovBadge
}

// ── M3 Delay ────────────────────────────────────────────────────────────────
export interface DelayAlert {
  severity: 'INFO' | 'WARNING' | 'CRITICAL'
  title: string
  message: string
  action: string
}

export interface DelayDriver {
  factor: string
  feature: string
  value: number
  display: string
  impact_minutes: number
  severity: string
  direction: string
}

export interface DelayResponse {
  train_number: string
  station_code: string
  predicted_delay_minutes: number
  departure_delay_minutes: number | null
  confidence_interval: { lower_bound?: number; upper_bound?: number; coverage?: number }
  congestion_level: string
  station_congestion_index: number | null
  congestion_source: string
  weather_source: string
  weather_index_used: number | null
  weather_conditions: Record<string, unknown>
  distance_from_origin_km: number | null
  scheduled_time: string | null
  disruption_probability: number | null
  proactive_alert: string
  alerts: DelayAlert[]
  alternative_options: {
    train_number: string
    train_name: string
    departure_time: string
    arrival_time: string
    delay_advantage_minutes: number
    reason: string
  }[]
  delay_drivers: DelayDriver[]
  governance_telemetry?: GovBadge
}

// ── M4 Planner ──────────────────────────────────────────────────────────────
export interface JourneyLeg {
  train_number: string
  train_name: string
  source: string
  destination: string
  departure: string
  arrival: string
  duration_hours: number
  fare_inr: number
  confirmation_probability: number
  predicted_delay_minutes: number
}

export interface ItineraryOption {
  option_id: string
  train_number: string
  train_name: string
  source: string
  destination: string
  departure_time: string
  arrival_time: string
  duration_hours: number
  travel_class: string
  estimated_fare_inr: number
  confirmation_probability: number
  predicted_delay_minutes: number
  confidence_score: number
  pros: string[]
  cons: string[]
  legs: JourneyLeg[]
  changes: number
  layover_minutes: number | null
  departure_datetime: string | null
  arrival_datetime: string | null
  expected_arrival_with_delay: string | null
  constraint_checks: Record<string, boolean>
  meets_all_constraints: boolean
}

export interface TraceStep {
  agent: string
  step: string
  status: string
  t_ms?: number
  [k: string]: unknown
}

export interface PlanResponse {
  request_id: string
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'REPLANNING' | 'NEEDS_CLARIFICATION' | 'BLOCKED'
  recommended_itinerary: ItineraryOption | null
  alternative_itineraries: ItineraryOption[]
  total_estimated_cost_inr: number
  agent_reasoning_summary: string
  execution_trace: TraceStep[]
  constraints: Record<string, unknown>
  validation: { valid?: boolean; violations?: string[]; checks?: Record<string, boolean>; all_constraints_met?: boolean }
  clarification_question: string | null
  agent_metrics: Record<string, unknown>
  expires_at: string | null
  governance_telemetry?: GovBadge
}

export interface BookingPayload {
  booking_id: string
  request_id: string
  status: string
  train_number: string
  train_name: string
  travel_class: string
  fare_inr: number
  passenger_name: string
  allocated_berth: string
  pnr_number: string
  message: string
}

// ── M5 Fare ─────────────────────────────────────────────────────────────────
export interface FareResponse {
  train_number: string
  journey_class: string
  current_predicted_fare_inr: number
  base_fare_inr: number
  surge_multiplier: number
  demand_level: string
  optimal_booking_window: string
  optimal_booking_days_before: number
  optimal_booking_date: string
  forecast_curve: { days_to_departure: number; forecast_date: string; predicted_fare_inr: number; demand_level: string }[]
  cost_saving_alternatives: {
    alternative_type: string
    description: string
    potential_savings_inr: number
    recommended_fare_inr: number
  }[]
  fare_drivers: { driver: string; feature: string; value: unknown; contribution_inr: number; type: string }[]
  demand_surge_from_days: number | null
  pricing_anomaly: string | null
  policy_note: string | null
  fare_breakdown: Record<string, number | string>
  pricing_rule: string
  source_station: string | null
  destination_station: string | null
  governance_telemetry?: GovBadge
}

// ── M6 Support ──────────────────────────────────────────────────────────────
export interface SupportResponse {
  query: string
  response: string
  faithfulness_score: number
  hallucination_flag: boolean
  retrieved_contexts: { chunk_id: string; source_file: string; text: string; similarity_score: number; sources: string[] }[]
  sentiment: string
  escalation_recommended: boolean
  confidence_score: number
  answered_by: string
  route: string
  governance_telemetry?: GovBadge
}

// ── M7 Fraud ────────────────────────────────────────────────────────────────
export interface FraudResponse {
  session_id: string
  fraud_risk_score: number
  risk_category: 'Safe' | 'Suspicious' | 'High Risk' | 'Bot Detected'
  recommended_action: 'ALLOW' | 'STEP_UP_CHALLENGE' | 'RATE_LIMIT' | 'BLOCK_AND_REPORT'
  investigation_features: { feature: string; value: unknown; severity: string; description: string }[]
  incident_dossier: Record<string, unknown>
  shap_risk_drivers: { feature: string; raw_feature: string; value: number; impact: number; direction: string }[]
  confidence_score: number
  governance_telemetry?: GovBadge
}

// ── Governance ──────────────────────────────────────────────────────────────
export interface ModuleHealth {
  module_id: string
  total_requests: number
  total_errors: number
  error_rate_pct: number
  avg_latency_ms: number
  p50_ms: number
  p95_ms: number
  p99_ms: number
  uptime_pct: number
  circuit_state: string
  sla_breaches_total: number
  last_request_at?: string
}

export interface PerformanceReport {
  module_id: string
  outcome: string
  primary_metric: string
  higher_is_better: boolean
  baseline: number | null
  n_outcomes: number
  awaiting_outcome: number
  metrics: Record<string, number>
  degraded: boolean
  status_reason: string
}

export interface Dashboard {
  timestamp: string
  governance_score: number
  supervisor_running: boolean
  platform_health: {
    platform_status: string
    total_requests: number
    total_errors: number
    overall_error_rate_pct: number
    open_circuits: string[]
    modules: Record<string, ModuleHealth>
    resources?: Record<string, number | string>
  }
  drift_summary: { recent_drift_events: number; models_registered: string[] }
  bias_summary: { modules_monitored: number; adverse_impact_count: number; is_fair: boolean }
  rca_summary: { total_incidents: number; open_incidents: number; critical_incidents: number; high_incidents: number }
  lifecycle: {
    production_versions: Record<string, string>
    challenger_versions: Record<string, string>
    retraining_queue: string[]
    retraining_in_progress: string[]
    canary: Record<string, { version: string; traffic_pct: number }>
  }
  hallucination_stats: { total_evaluations: number; total_quarantined: number }
  hitl_pending_count: number
  hitl_pending: HitlRequest[]
  performance: PerformanceReport[]
  cycles_completed: number
  last_cycle_at: string | null
  action_log_recent: Record<string, unknown>[]
  recent_telemetry: {
    event_id: string
    module: string
    endpoint?: string
    latency_ms: number
    event_type: string
    severity: string
    drift_flag: boolean
    bias_flag: boolean
    hallucination_flag: boolean
    llm_mode: string
    timestamp: string
  }[]
}

export interface HitlRequest {
  request_id: string
  action_type: string
  payload: { model_id?: string; version?: string; [k: string]: unknown }
  requested_by: string
  requested_at: string
}

export interface Incident {
  incident_id: string
  timestamp: string
  module_id: string
  primary_event_type: string
  priority: string
  resolved: boolean
  inferred_causes: string[]
  five_whys: string[]
  remediation_playbook: string
  occurrences: number
  last_seen: string
  evidence: string[]
  upstream_suspects: string[]
  downstream_impact: string[]
}

export interface DriftReport {
  model_id: string
  overall_drift_detected: boolean
  status: string
  feature_drift: {
    feature: string
    status: string
    n_samples?: number
    drift_detected: boolean
    ks_statistic?: number
    ks_pvalue?: number
    psi?: number
    psi_severity?: string
    mean_shift_pct?: number
  }[]
}

export interface ComplianceReport {
  summary: { PASS: number; WARN: number; FAIL: number }
  overall: string
  checks: { id: string; principle: string; check: string; status: 'PASS' | 'WARN' | 'FAIL'; evidence: string }[]
}
