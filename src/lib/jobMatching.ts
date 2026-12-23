// Mirrors the experience-matching predicate inside the
// get_eligible_jobs() Postgres function (see
// supabase/migrations/20261223000000_fix_experience_matching.sql).
// The DB is the real source of truth; this copy exists only so the
// matching rule has a fast, pure unit test instead of needing a live
// Supabase connection for every check.

export type ExperienceJob = {
  job_type: string | null
  required_experience_min: number | null
  required_experience_max: number | null
}

export function isJobEligibleByExperience(job: ExperienceJob, yearsExperience: number | null): boolean {
  const years = yearsExperience ?? 0
  const min = job.required_experience_min ?? 0
  const max = job.required_experience_max

  if (years < min) return false
  if (max !== null && years > max) return false
  if (job.job_type === 'internship' && years > 1) return false

  return true
}
