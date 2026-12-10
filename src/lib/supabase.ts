import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

const url = (supabaseUrl || 'https://placeholder.supabase.co').replace(/\/+$/, '')
const key = supabaseAnonKey || 'placeholder-key'

export const isMisconfigured = !supabaseUrl || !supabaseAnonKey

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

// ── Direct Auth REST calls ────────────────────────────────────────
// supabase-js's own fetch wrapper throws "Unexpected end of JSON
// input" whenever GoTrue returns a response it can't cleanly parse —
// and it throws BEFORE we ever see the actual status code or body,
// so every failure looks identical no matter the real cause (rate
// limit, SMTP failure, bad request, etc). This bypasses that: reads
// the response as text first, only attempts JSON.parse on top of
// that, and always returns something inspectable — status, raw body,
// and a best-effort parsed error message — instead of throwing blind.
async function authRequest(path: string, body: unknown, redirectTo?: string) {
  const qs = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : ''
  const fullUrl = `${url}/auth/v1${path}${qs}`
  let res: Response
  try {
    res = await fetch(fullUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify(body),
    })
  } catch (e) {
    console.error('[auth-rest] network error calling', fullUrl, e)
    return { ok: false, status: 0, raw: '', message: 'Network error. Check your connection and try again.' }
  }

  const raw = await res.text()

  if (res.ok) return { ok: true, status: res.status, raw, message: null as string | null }

  let message = `Request failed (${res.status}).`
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      message = parsed.msg || parsed.message || parsed.error_description || parsed.error || message
    } catch {
      // Body wasn't JSON — fall back to raw text if it's short and
      // plausibly human-readable, otherwise keep the generic message.
      if (raw.length < 200) message = raw
    }
  } else if (res.status === 429) {
    message = 'Too many attempts. Please wait a bit and try again.'
  }
  return { ok: false, status: res.status, raw, message }
}

export async function signUpDirect(
  email: string, password: string, fullName: string, redirectTo: string,
  extraMetadata: Record<string, string> = {},
) {
  return authRequest('/signup', {
    email, password,
    data: { full_name: fullName, ...extraMetadata },
  }, redirectTo)
}

export async function recoverDirect(email: string, redirectTo: string) {
  return authRequest('/recover', { email }, redirectTo)
}

// ── Types ──────────────────────────────────────────────────────────
export type UserType      = 'student' | 'professional'
export type AccountStatus = 'pending_onboarding' | 'active' | 'suspended'
export type SubscriptionPlan = 'free' | 'basic' | 'pro' | 'maxpro'
export type SubStatus = 'pending' | 'active' | 'expired' | 'cancelled' | 'failed' | 'refunded' | 'refund_processing'
export type AppStatus = 'applied' | 'shortlisted' | 'assessment' | 'interview' | 'hr_round' | 'rejected' | 'offer' | 'joined'
  | 'shortlisted' | 'hired' // legacy values, still readable
export type EmploymentType = 'full-time' | 'internship' | 'contract' | 'part-time'
export type WorkPreference = 'remote' | 'hybrid' | 'onsite'

export interface Profile {
  id: string
  full_name: string
  first_name: string | null
  last_name: string | null
  email: string
  mobile_number: string | null
  linkedin_url: string | null
  github_url: string | null
  avatar_url: string | null
  photo_url: string | null
  country: string | null
  pricing_country: string | null
  referral_source: string | null
  address: string | null
  role_interests: string[]
  portfolio_url: string | null
  preferred_locations: string[]
  salary_expectation: number | null
  employment_type: EmploymentType | null
  work_preference: WorkPreference | null
  user_type: UserType | null
  is_admin: boolean
  account_status: AccountStatus
  created_at: string
  last_login: string | null
}

export interface StudentDetails {
  id: string
  college_name: string | null
  degree: string | null
  branch: string | null
  current_year: string | null
  passout_year: number | null
  cgpa: number | null
  internship_done: boolean
  internship_details: string | null
  technical_skills: string[]
  projects: string | null
  resume_url: string | null
  updated_at: string
}

export interface ProfessionalDetails {
  id: string
  years_experience: number | null
  previous_job_title: string | null
  previous_company: string | null
  previous_salary: number | null
  notice_period: boolean
  notice_period_days: number | null
  technical_skills: string[]
  resume_url: string | null
  updated_at: string
}

export interface Subscription {
  id: string
  user_id: string
  plan: SubscriptionPlan
  amount_paise: number // minor units of `currency`
  currency?: string
  status: SubStatus
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  starts_at: string | null
  ends_at: string | null
  created_at: string
}

export type JobStatus = 'draft' | 'published' | 'inactive'
export type WorkMode = 'remote' | 'hybrid' | 'onsite'

export interface Job {
  id: string
  title: string
  company: string
  description: string | null
  required_skills: string[]
  required_experience_min: number
  required_experience_max: number | null
  graduation_years: number[]
  job_type: string | null
  work_mode: WorkMode | null
  role_category: string | null
  location: string | null
  country: string | null
  salary_min: number | null
  salary_max: number | null
  apply_url: string | null
  last_date: string | null
  plan_visibility: SubscriptionPlan[]
  recruiter_id?: string | null     // set by the database for recruiter-posted jobs
    recruiter_name?: string | null
  review_status?: 'pending' | 'approved' | 'rejected'
  review_note?: string | null
  publish_requested?: boolean

  status: JobStatus
  is_active: boolean
  posted_at: string
  updated_at: string
}

export interface SavedJob {
  id: string
  user_id: string
  job_id: string
  created_at: string
}

export interface JobApplication {
  id: string
  user_id: string
  job_id: string | null
  job_title: string | null
  company: string | null
  job_url: string | null
  admin_id: string | null
  status: AppStatus
  matched_skills: string[]
  applied_at: string
  notes: string | null
  reached_assessment: boolean
}

export type HackathonStatus = 'draft' | 'published' | 'inactive'
export type HackathonMode = 'online' | 'offline' | 'hybrid'

export interface Hackathon {
  id: string
  title: string
  organizer: string
  description: string | null
  mode: HackathonMode | null
  location: string | null
  tags: string[]
  prize_pool: string | null
  team_size_min: number | null
  team_size_max: number | null
  register_url: string | null
  start_date: string | null
  end_date: string | null
  last_date: string | null
  status: HackathonStatus
  is_active: boolean
  posted_at: string
  updated_at: string
}

export interface SavedHackathon {
  id: string
  user_id: string
  hackathon_id: string
  created_at: string
}

export interface ActivityLogEntry {
  id: string
  admin_id: string | null
  action: string
  target_user_id: string | null
  details: string | null
  created_at: string
  admin_name: string | null
  target_name: string | null
}

export interface Notification {
  id: string
  user_id: string
  title: string
  message: string | null
  type: string
  is_read: boolean
  created_at: string
}

export type ComponentStatus = 'operational' | 'degraded' | 'down'
export type IncidentStatus = 'investigating' | 'monitoring' | 'resolved'

export interface StatusComponent {
  id: string
  name: string
  status: ComponentStatus
  sort_order: number
  updated_at: string
}

export interface StatusIncident {
  id: string
  title: string
  message: string
  component_id: string | null
  status: IncidentStatus
  created_at: string
  updated_at: string
  resolved_at: string | null
}

export interface AdminDashboardStats {
  total_users: number
  active_subscribers: number
  apps_today: number
  apps_week: number
  apps_month: number
  total_interviews: number
  total_offers: number
  expiring_subscriptions: number
}

export interface UserAppStats {
  total_applications: number
  assessments: number
  interviews: number
  rejections: number
  offers: number
}

export interface AppStats {
  last_7_days:   number
  last_30_days:  number
  last_90_days:  number
  last_365_days: number
  all_time:      number
  shortlisted:   number
  hired:         number
}

// Subscription plan metadata — all 1 month, differ by service level
export const PLANS: Record<SubscriptionPlan, {
  label: string; amount: number; tagline: string; whoApplies: 'self' | 'admin'
  features: string[]
}> = {
  free: {
    label: 'Free', amount: 0, tagline: 'Get discovered. Apply yourself.',
    whoApplies: 'self',
    features: ['Daily job feed matched to your skills', 'Save & track jobs yourself', 'Up to 30 applications / month'],
  },
  basic: {
    label: 'Basic', amount: 399, tagline: 'You apply. We surface the jobs.',
    whoApplies: 'self',
    features: ['Daily job feed matched to your skills', 'Save & track jobs yourself'],
  },
  pro: {
    label: 'Pro', amount: 1999, tagline: 'We apply for you.',
    whoApplies: 'admin',
    features: ['Everything in Basic', 'Admin applies on your behalf', 'Application tracker with live status', 'Priority job matching'],
  },
  maxpro: {
    label: 'Max Pro', amount: 2999, tagline: 'We apply + get you interview-ready.',
    whoApplies: 'admin',
    features: ['Everything in Pro', 'Interview scheduling support', 'Career strategy call'],
  },
}

// ── Recruiter types ────────────────────────────────────────────────
export type RecruiterStatus = 'pending' | 'approved' | 'rejected' | 'suspended'

export interface Recruiter {
  id: string
  company_name: string
  company_website: string
  designation: string
  linkedin_url: string
  gstin: string | null
  cin: string | null
  work_email: string
  status: RecruiterStatus
  review_note: string | null
  reviewed_at: string | null
  created_at: string
}

export interface CandidateCard {
  candidate_id: string
  first_name: string | null
  user_type: UserType
  country: string | null
  technical_skills: string[] | null
  years_experience: number | null
  previous_job_title: string | null
  college_name: string | null
  branch: string | null
  passout_year: number | null
  cgpa: number | null
}

export interface CandidateFull {
  ok: boolean
  error?: string
  candidate: {
    id: string; full_name: string; user_type: UserType; country: string | null
    photo_url: string | null; linkedin_url: string | null; github_url: string | null
    email: string; mobile_number: string | null
  }
    student: Omit<StudentDetails, 'id' | 'updated_at'> | null
  professional: Omit<ProfessionalDetails, 'id' | 'previous_salary' | 'updated_at'> | null
}

export interface AppNotification {
  id: string
  title: string
  message: string | null
  type: string
  is_read: boolean
  created_at: string
}
