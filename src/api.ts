const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";
const KEY = "tri_token";

export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t: string) => localStorage.setItem(KEY, t);
export const clearToken = () => localStorage.removeItem(KEY);

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${getToken() ?? ""}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "API unreachable. Check that the backend is running and that VITE_API_URL is correct.");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const j = await res.json();
      detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
    } catch {
      /* non-JSON body */
    }
    throw new ApiError(res.status, detail);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export type Sport = "swim" | "bike" | "run" | "other";

export type WorkoutIntensity =
  | "recovery"
  | "easy"
  | "endurance"
  | "tempo"
  | "threshold"
  | "interval"
  | "race";

export type WorkoutPriority = "key" | "normal" | "optional";
export type WorkoutSource = "coach" | "club" | "personal";
export type WorkoutStatus = "planned" | "cancelled";

export interface Activity {
  id: number;
  start_time: string;
  sport: Sport;
  indoor: boolean;
  duration_s: number;
  distance_m: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  avg_power: number | null;
  norm_power: number | null;
  decoupling_pct: number | null;
  decoupling_basis: string | null;
  rpe: number | null;
  notes: string | null;
  load: number | null;
  load_method: "tss_power" | "hr" | "missing";
}

export interface WeekRow {
  week_start: string;
  sports: Partial<Record<Sport, { seconds: number; meters: number }>>;
  total_seconds: number;
}

export interface PmcPoint {
  day: string;
  load: number;
  ctl: number;
  atl: number;
  tsb: number;
  warmup: boolean;
}

export interface Pmc {
  series: PmcPoint[];
  skipped_activities: number;
  missing: { hr: string[]; power: string[] };
}

export interface Settings {
  hr_max: number | null;
  hr_rest: number | null;
  lthr: number | null;
  trimp_b: number | null;
  ftp_w: number | null;
  missing: { hr: string[]; power: string[] };
}

export interface Wellness {
  day: string;
  resting_hr: number | null;
  hrv_ms: number | null;
  sleep_hours: number | null;
  body_battery: number | null;
  motivation: number | null; // 1–5, 5 = very motivated
  soreness: number | null; // 1–5, 5 = very sore
  sleep_quality: number | null; // 1–5, 5 = excellent
  fatigue: number | null; // 1–5, 5 = very fatigued
  stress: number | null; // 1–5, 5 = very stressed
  notes: string | null;
}

export interface Race {
  id: number;
  name: string;
  race_date: string; // YYYY-MM-DD
  distance: string | null;
  notes: string | null;
  is_main: boolean;
}

export interface Phase {
  id: number;
  name: string;
  start_day: string; // YYYY-MM-DD
  end_day: string;
  notes: string | null;
}


export interface PlannedWorkout {
  id: number;
  day: string;
  sport: Sport;
  title: string;

  description: string | null;
  target_duration_min: number | null;
  target_distance_m: number | null;

  intensity: WorkoutIntensity | null;
  objective: string | null;

  priority: WorkoutPriority;
  source: WorkoutSource;
  status: WorkoutStatus;

  phase_id: number | null;
}


export interface Readiness {
  day: string;
  score: number | null;
  status: "ok" | "insufficient";
  zone: "key" | "maintain" | "easy" | null;
  components: Record<"hrv" | "rhr" | "sleep" | "subj" | "load", number | null>;
  flags: string[];
  hrv_baseline_days: number;
}
export interface ReadinessResponse { today: Readiness; series: Readiness[] }

export interface SyncLog {
  id: number;
  trigger: "manual" | "cron";
  status: "running" | "ok" | "partial" | "error";
  started_at: string;
  finished_at: string | null;
  activities_added: number;
  activities_linked: number;
  error: string | null;
  sleep_days: number;
  metric_days: number;
}

export interface GarminStatus {
  configured: boolean;
  running: boolean;
  last_sync: SyncLog | null;
  key_expires_on: string | null;
  key_days_left: number | null;
}

export interface MatchAuditWorkout {
  id: number;
  day: string;
  sport: Sport;
  title: string;
  status: WorkoutStatus;
  target_duration_min: number | null;
  target_distance_m: number | null;
  intensity: WorkoutIntensity | null;
  priority: WorkoutPriority;
  source: WorkoutSource;
}

export interface MatchAuditActivity {
  id: number;
  start_time: string;
  day: string;
  sport: Sport;
  duration_s: number;
  distance_m: number | null;
  indoor: boolean;
}

export interface WorkoutMatchAudit {
  period: {
    from_day: string;
    to_day: string;
  };
  summary: {
    unmatched_activities: number;
    past_workouts_without_activity: number;
    cancelled_workouts: number;
  };
  unmatched_activities: MatchAuditActivity[];
  past_workouts_without_activity: MatchAuditWorkout[];
  cancelled_workouts: MatchAuditWorkout[];
}

export interface WorkoutMatchComparison {
  match_id: number;
  method: "automatic" | "manual";
  confidence: number | null;
  planned_workout: MatchAuditWorkout;
  activity: MatchAuditActivity;
  comparison: {
    duration: {
      target_s: number | null;
      actual_s: number;
      delta_s: number | null;
      delta_pct: number | null;
    };
    distance: {
      target_m: number | null;
      actual_m: number | null;
      delta_m: number | null;
      delta_pct: number | null;
    };
    sport_matches: boolean;
    day_matches: boolean;
    intensity: WorkoutIntensity | null;
  };
}

export type PerformanceTestType =
  | "run_vma"
  | "run_lthr"
  | "bike_ftp"
  | "swim_css";

export type PerformanceTestSource = "coach" | "club" | "personal";

export interface PerformanceTest {
  id: number;
  sport: "run" | "bike" | "swim";
  test_type: PerformanceTestType;
  protocol: "6_min" | "30_min" | "20_min" | "400_200";
  test_date: string;
  source: PerformanceTestSource;
  raw_results: Record<string, number>;
  entry_mode: "direct" | "protocol";
  reference_value: number;
  reference_unit: string;
  notes: string | null;
  is_validated: boolean;
  validated_at: string | null;
  created_at: string | null;
}

export interface TrainingZone {
  id: number;
  code: string;
  name: string;
  sort_order: number;
  lower_bound: number | null;
  upper_bound: number | null;
  unit: string;
  calculated_lower_bound: number | null;
  calculated_upper_bound: number | null;
  origin: "calculated" | "manual";
  override_reason: string | null;
}

export interface TrainingZoneSet {
  id: number;
  test_id: number;
  test_type: PerformanceTestType;
  reference_value: number;
  reference_unit: string;
  calculation_method: string;
  calculation_version: string;
  is_active: boolean;
  created_at: string;
  activated_at: string | null;
  zones: TrainingZone[];
}

